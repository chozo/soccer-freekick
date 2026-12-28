// World axes: +X to the keeper's left (screen right), +Y up, +Z towards goal.
// All dimensions and outputs in metres, radians, seconds.
import {R,clamp,lerp,wallRise,LOW_BALL} from './kinematics.mjs';
import {firstKeeperContact} from './save.mjs';
export {R,clamp,lerp,wallRise,LOW_BALL};
export const W=7.32, H=2.44, DT=1/180, TAU=2*Math.PI;
export function rng(seed){let n=seed>>>0;return ()=>{let t=n+=0x6d2b79f5;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
// Build the shared layout from a ball spot and a wall. The wall stands on one line,
// 9.15 m from the ball; `off` slides it sideways and `people` runs from screen-left to right.
export function arrange({seed,bx,bz,side,off,people,keeperX}){
 const distance=Math.hypot(bx,bz),nx=-bx/distance,nz=-bz/distance,rx=nz,rz=-nx,n=people.length;
 const midX=bx+nx*9.15+rx*off,midZ=bz+nz*9.15+rz*off;
 const wall=people.map((person,i)=>{const k=(i-(n-1)/2)*.55;return{x:midX+k*rx,z:midZ+k*rz,...person,id:i}});
 return {seed:seed>>>0,bx,bz,distance,nx,nz,rx,rz,side,wall,yaw:Math.atan2(nx,nz),keeperX,keeperZ:-.39};
}
export function scenario(seed){
 const random=rng(seed),range=(a,b)=>lerp(a,b,random()), bx=range(-9.5,9.5), bz=-range(18,26.5);
 const side=Math.abs(bx)<1.5?(random()<.5?-1:1):Math.sign(bx);
 const n=3+Math.floor(random()*3), off=side*range(.35,1.05);
 const people=Array.from({length:n},()=>({h:range(1.70,1.88),jump:range(.23,.39),skin:Math.floor(random()*4)}));
 return arrange({seed,bx,bz,side,off,people,keeperX:-side*range(.82,1.35)});
}
export function contact(x,y){x=clamp(x,-1,1);y=clamp(y,-1,1);const l=Math.max(1,Math.hypot(x,y));return{x:x/l,y:y/l}}
export function powerAt(seconds){const a=((seconds%2.15)+2.15)%2.15/2.15;return 0.5-0.5*Math.cos(a*TAU)}
export function direction(s,aim){let yaw=s.yaw+clamp(aim,-29,29)*Math.PI/180;return {x:Math.sin(yaw),z:Math.cos(yaw)}}
export const MIN_ELEVATION=3, MAX_ELEVATION=37, START_ELEVATION=13;
export function initialVelocity(s,k){
 let p=clamp(k.power,0,1),c=contact(k.cx,k.cy),d=direction(s,k.aim),modern=Number.isFinite(k.elevation),angle=(modern?clamp(k.elevation,MIN_ELEVATION,MAX_ELEVATION):10.5-c.y*20.5)*Math.PI/180;
 // Historical v1–v6 fixture/replay inputs have no elevation; preserve their original launch.
 // Current controls always supply elevation. Moving the contact point changes only spin.
 let speed=(8.4+26.2*p)*(modern?1:1-.078*c.x*c.x-.038*Math.abs(c.y));
 return {vx:d.x*speed*Math.cos(angle),vy:speed*Math.sin(angle),vz:d.z*speed*Math.cos(angle),spin:-c.x*(6.2+7.0*p),dip:modern?c.y*(c.y>=0?13:9)*(0.72+0.28*p):0,d};
}
const interp=(a,b,k)=>({...b,x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k),z:lerp(a.z,b.z,k),t:lerp(a.t,b.t,k)});
function uninterrupted(s,k){
 let {vx,vy,vz,spin,dip,d}=initialVelocity(s,k);
 const rotation=[d.z*dip*3.6,spin*3.6,-d.x*dip*3.6];
 let p={x:s.bx,y:R+.003,z:s.bz,t:0},points=[p],cross=null;
 // 壁まで届かない球でも跳ばない。
 let wallPassed=false,wallStays=true,bounced=false;
 function finish(kind,e,extra={}){
  points.push(e);return {kind,rotation,points,end:e,wallPassed,wallStays,bounced,goal:kind==='goal',...extra};
 }
 for(let i=1;i<=1000;i++){
  // Lateral aerodynamic acceleration perpendicular to horizontal velocity. Drag reduces speed and curl.
  let speed=Math.hypot(vx,vy,vz),drag=.0078*speed, curl=spin*(Math.hypot(vx,vz)/27)**1.38;
  // A horizontal spin axis adds downward/upward lift normal to the velocity;
  // it acts continuously from impact, never at a scripted distance or wall trigger.
  const horizontal=Math.hypot(vx,vz)||1, verticalCurve=dip*(horizontal/27)**1.38, axial=verticalCurve*vy/horizontal;
  vx+=(d.z*curl+axial*vx/horizontal-vx*drag)*DT;vz+=(-d.x*curl+axial*vz/horizontal-vz*drag)*DT;vy+=(-9.81-verticalCurve-vy*drag)*DT;
  const b={x:p.x+vx*DT,y:p.y+vy*DT,z:p.z+vz*DT,t:i*DT};

  const plane=q=>(q.x-s.bx)*s.nx+(q.z-s.bz)*s.nz;
  if(!wallPassed&&plane(b)>=9.15-R*.6){
   const e=interp(p,b,clamp((9.15-R*.6-plane(p))/(plane(b)-plane(p)),0,1));
   wallPassed=true;wallStays=e.y<LOW_BALL;
   for(const w of s.wall){const horizontal=Math.abs((e.x-w.x)*s.rx+(e.z-w.z)*s.rz),rise=wallRise(w,e.t,{wallStays}),relative=e.y-rise;
    const width=relative>w.h-.23?.135:relative>w.h*.48?.255:.216;
    if(relative<=w.h+R&&relative>=-R&&horizontal<=width+R*.84)return finish('wall',e,{wallId:w.id});
   }
  }
  if(!cross&&b.z>=-.075){const e=interp(p,b,(-.075-p.z)/(b.z-p.z));cross=e;
   if(Math.abs(Math.abs(e.x)-W/2)<R+.06&&e.y<=H+R+.06)return finish('post',e);
   if(Math.abs(e.y-H)<R+.06&&Math.abs(e.x)<=W/2+R+.06)return finish('bar',e);
  }
  if(b.z>=R){const e=interp(p,b,(R-p.z)/(b.z-p.z));
   if(Math.abs(e.x)+R<=W/2&&e.y+R<=H)return finish('goal',e);
   return finish(e.y+R>H?'high':'wide',e);
  }
  if(b.y<R){b.y=R;if(vy<-.7){vy*=-.35;vx*=.82;vz*=.82;bounced=true}else{vy=0;vx*=.9908;vz*=.9908}}
  if((Math.hypot(vx,vz)<2&&b.y<=R+.02)||b.t>=5.3)return finish('short',b);
  if(i%3===0||b.z>s.keeperZ-1.65)points.push(b);p=b;
 }
 return finish('short',p);
}
// Resolve actual swept contact against the same moving rig shown on screen. A post,
// crossbar or fully crossed goal line terminates the candidate path first.
export function simulate(s,k){
 const shot=uninterrupted(s,k);const hit=firstKeeperContact(s,shot);if(!hit)return shot;
 const {end,contact}=hit;return {...shot,kind:'save',goal:false,end,contact,points:[...shot.points.filter(p=>p.t<end.t),end]};
}
export function pointAt(shot,t){const pts=shot.points;if(t<=0)return pts[0];if(t>=shot.end.t)return shot.end;
 let l=0,h=pts.length-1;while(h-l>1){let m=(l+h)>>1;if(pts[m].t<=t)l=m;else h=m}
 return interp(pts[l],pts[h],clamp((t-pts[l].t)/(pts[h].t-pts[l].t||1),0,1));
}
export const RESULT={
 goal:['GOAL!','ゴール！','ネットを揺らした。次は違う角度から狙おう。'],
 wall:['BLOCKED','壁に当たった','打ち出し角を上げて壁を越そう。上側の打点なら、その先で落とせる。'],
 save:['SAVED','キーパーがセーブ','キーパーの逆を狙うか、ゴールの隅へ曲げよう。'],
 post:['OFF THE POST','ポスト直撃','あと少し。狙いをほんの少し内側へ。'],
 bar:['CROSSBAR','クロスバー直撃','打ち出し角を少し下げるか、上側の打点でドライブを強めよう。'],
 high:['OVER','ゴールの上へ','上側の打点でもっと落とすか、打ち出し角を少し下げよう。'],
 wide:['JUST WIDE','ゴールの横へ','前の軌道を見て、狙う角度か曲がり幅を調整しよう。'],
 short:['SHORT','ゴールに届かず','パワーを上げよう。落ちすぎるときは打点を中央へ。']};
