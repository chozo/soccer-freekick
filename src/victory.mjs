// 全ステージクリア後の表彰シーン: トロフィーを掲げる選手、周回カメラの基準、紙吹雪。
// WebGL と Canvas の両方の描画が、ここで作る同じ形と動きを使う。時刻だけで決まるので毎回同じ動きになる。
import {add,sub,mul,norm,cross,len,mix,solve,KICKER_BUILD} from './motion.mjs';
import {clamp,lerp,rng,TAU} from './physics.mjs';
// ゴールを背に、ペナルティエリアの中央あたりで立つ。
const SPOT=[0,0,-12.5],YAW=Math.PI,SCALE=1.025;
const smooth=(t,a,b)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)};
const turn=([x,y,z],yaw,pitch=0,roll=0)=>{
 const x1=x*Math.cos(roll)-y*Math.sin(roll),y1=x*Math.sin(roll)+y*Math.cos(roll);
 const y2=y1*Math.cos(pitch)-z*Math.sin(pitch),z2=y1*Math.sin(pitch)+z*Math.cos(pitch);
 return[x1*Math.cos(yaw)+z2*Math.sin(yaw),y2,-x1*Math.sin(yaw)+z2*Math.cos(yaw)];
};
export function championRig(seconds=0){
 const t=Math.max(0,seconds),raise=smooth(t,.45,1.45),sway=Math.sin(t*1.7),pump=raise*Math.sin(t*3.4);
 const world=p=>add(SPOT,mul(turn(p,YAW),SCALE));
 const pelvisLocal=[.012*sway,.905+.006*Math.sin(t*3.4),0],pitch=lerp(.05,-.07,raise),roll=.014*sway;
 const spine=p=>world(add(pelvisLocal,turn(p,0,pitch,roll))),hip=p=>add(pelvisLocal,turn(p,0,0,roll*.3));
 const legs=[-1,1].map(side=>{
  const h=hip([side*.10,0,0]),ankle=[side*.165,.084,side*.03],knee=solve(h,ankle,.424,.427,[side*.14,.03,1]);
  return{hip:world(h),knee:world(knee),ankle:world(ankle),shoe:p=>world(add(ankle,turn(p,side*.20)))};
 });
 // 胸の前から、顔に当たらないよう少し前を通して頭の上へ掲げる。
 const grip=[0,lerp(.24,.985,raise)+.018*pump,lerp(.31,.085,raise)+.13*Math.sin(Math.PI*raise)];
 const arms=[-1,1].map(side=>{
  const shoulder=spine([side*KICKER_BUILD.shoulder,.491,.009]),want=spine(add(grip,[side*.135,0,0])),d=sub(want,shoulder);
  const wrist=add(shoulder,mul(d,Math.min(1,.585*SCALE/(len(d)||1))));
  const elbow=solve(shoulder,wrist,.307*SCALE,.283*SCALE,turn([side*.85,-.25,lerp(-.35,.25,raise)],YAW));
  return{shoulder,elbow,wrist};
 });
 const headBase=spine([0,.587,.020]),head=p=>add(headBase,mul(turn(p,YAW+.10*Math.sin(t*.9),lerp(.10,-.16,raise),roll*.5),SCALE));
 const base=add(mix(arms[0].wrist,arms[1].wrist,.5),mul(sub(spine([0,1,0]),spine([0,0,0])),.015));
 const up=norm(sub(spine([0,1,0]),spine([0,0,0]))),right=norm(sub(spine([1,0,0]),spine([0,0,0])));
 return{role:'kicker',id:0,scale:SCALE,body:spine,head,legs,arms,pelvis:world(pelvisLocal),yaw:YAW,champion:true,celebratingRun:true,
  celebration:1,regret:0,trophy:{base,up,right,forward:cross(right,up)}};
}
// 高さ, 半径, 色。下から台座・脚・カップ。
const GOLD='#e9b52f',LIGHT='#ffdc6b',WOOD='#3a2419';
const PROFILE=[[0,.088,WOOD],[.052,.082,WOOD],[.054,.066,GOLD],[.072,.050,GOLD],[.095,.024,GOLD],[.140,.020,LIGHT],[.155,.034,GOLD],[.175,.026,GOLD],
 [.205,.070,GOLD],[.250,.103,GOLD],[.320,.120,GOLD],[.385,.126,LIGHT],[.400,.134,LIGHT],[.408,.126,LIGHT]];
const HANDLE=[[.112,.365],[.165,.372],[.196,.335],[.188,.280],[.145,.238],[.080,.222]];
const at=(f,x,y,z)=>add(f.base,add(mul(f.right,x),add(mul(f.up,y),mul(f.forward,z))));
export const TROPHY_HEIGHT=.408;
export const trophyPoints=f=>[at(f,0,0,0),at(f,-.2,.33,0),at(f,.2,.33,0),at(f,0,TROPHY_HEIGHT,.13),at(f,0,TROPHY_HEIGHT,-.13)];
export function trophyMesh(mesh,f,metal){
 for(let i=1;i<PROFILE.length;i++){const a=PROFILE[i-1],b=PROFILE[i];mesh.tube(at(f,0,a[0],0),at(f,0,b[0],0),a[1],a[2],a[2]===WOOD?0:metal,20,b[1])}
 const disc=(y,r,paint)=>mesh.patch(Array.from({length:20},(_,i)=>at(f,r*Math.cos(i*TAU/20),y,r*Math.sin(i*TAU/20))),paint,0,f.up);
 disc(.392,.124,'#8a6114');disc(.053,.082,'#53341f');disc(0,.088,WOOD);
 for(const side of [-1,1])for(let i=1;i<HANDLE.length;i++){const a=HANDLE[i-1],b=HANDLE[i];mesh.tube(at(f,side*a[0],a[1],0),at(f,side*b[0],b[1],0),.0125,LIGHT,metal,8)}
}
// Canvas 用: 面と明るさ（0〜1）を返す。
export function trophyFaces(f){
 const out=[],n=14,shade=(hex,k)=>'#'+[1,3,5].map(i=>Math.round(clamp(parseInt(hex.slice(i,i+2),16)*k,0,255)).toString(16).padStart(2,'0')).join('');
 for(let i=1;i<PROFILE.length;i++)for(let j=0;j<n;j++){
  const [ya,ra,c]=PROFILE[i-1],[yb,rb]=PROFILE[i],u=j*TAU/n,v=(j+1)*TAU/n,p=(r,y,w)=>at(f,r*Math.cos(w),y,r*Math.sin(w));
  out.push({points:[p(ra,ya,u),p(ra,ya,v),p(rb,yb,v),p(rb,yb,u)],paint:shade(c,.68+.42*Math.cos(u-1))});
 }
 for(const side of [-1,1])for(let i=1;i<HANDLE.length;i++){const a=HANDLE[i-1],b=HANDLE[i],d=norm([b[0]-a[0],b[1]-a[1],0]),o=[-d[1]*.013,d[0]*.013],q=(p,s)=>at(f,side*(p[0]+s*o[0]),p[1]+s*o[1],0);
  out.push({points:[q(a,1),q(b,1),q(b,-1),q(a,-1)],paint:LIGHT})}
 return out;
}
// 紙吹雪。左右からの打ち上げ（一度きり、落ちたら芝に残る）と、上から降り続ける分。
const COLORS=['#f4c93a','#ef5b52','#4fb4f0','#6fd06b','#f58fc0','#f7f4e6','#a779e8'],BURST=150,RAIN=230,TOP=5.6;
const pieces=(()=>{const r=rng(20261228);return Array.from({length:BURST+RAIN},(_,i)=>{
 const burst=i<BURST,a=r()*TAU,d=Math.sqrt(r())*5.2,side=i%2?1:-1;
 return{burst,side,x:Math.cos(a)*d,z:Math.sin(a)*d,launch:.35+r()*.5,apex:2.7+r()*2.6,fall:.75+r()*.55,start:r()*TOP,
  spin:2+r()*5,tilt:r()*TAU,drift:.10+r()*.22,phase:r()*TAU,w:.030+r()*.022,h:.045+r()*.035,paint:COLORS[Math.floor(r()*COLORS.length)]};
})})();
export function confetti(seconds){
 const t=Math.max(0,seconds),out=[];
 for(const p of pieces){
  let x=p.x,y,z=p.z,resting=false;
  if(p.burst){
   const age=t-p.launch;if(age<=0)continue;
   const rise=1-Math.exp(-age*3.2),drop=Math.max(0,age-.75);
   x=lerp(p.side*2.6,p.x,rise);z=lerp(0,p.z,rise);y=.25+(p.apex-.25)*rise-p.fall*drop;
  }else{const fallen=t*p.fall-p.start;if(fallen<=0)continue;y=TOP-fallen%TOP}
  if(y<=.02){y=.02;resting=true}
  const sway=resting?0:1,u=p.phase+(resting?0:t*p.spin),q=resting?0:Math.sin(u)*1.35;
  x+=sway*p.drift*Math.sin(t*1.9+p.phase);z+=sway*p.drift*Math.cos(t*1.5+p.phase);
  const a=turn([p.w,0,0],p.tilt,0,q),b=turn([0,0,p.h],p.tilt,resting?0:Math.cos(u*.8)*1.2,0),c=[SPOT[0]+x,y,SPOT[2]+z],n=norm(cross(b,a));
  out.push({center:c,points:[sub(sub(c,a),b),sub(add(c,a),b),add(add(c,a),b),add(sub(c,a),b)],normal:n,paint:p.paint,resting});
 }
 return out;
}
