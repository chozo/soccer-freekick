import{KICK_TIME}from'./kinematics.mjs';
import{Stadium3D}from'./stadium3d.mjs';
import{netBall,netHit,netDeflect}from'./goal-net.mjs';
import {keeperLabel} from './keeper-brain.mjs';
import {skeleton,celebrationRig,defeatRig} from './motion.mjs';
import {paintAthlete} from './athlete.mjs';
import {championRig,trophyPoints,trophyFaces,confetti} from './victory.mjs';
import {clamp,lerp,R,H,W,TAU,rng,wallRise,direction,pointAt} from './physics.mjs';
const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],norm=a=>mul(a,1/(Math.hypot(...a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
const smooth=t=>(t=clamp(t,0,1))*t*(3-2*t);
function camera(at,to,w,h,zoom,cy){const f=norm(sub(to,at)),right=norm(cross([0,1,0],f)),up=cross(f,right),focal=zoom;return{at,f,right,up,w,h,cy,focal,cam(p){let a=sub(p,at);return [dot(a,right),dot(a,up),dot(a,f)]},screen(c){return[w*.5+focal*c[0]/c[2],cy-focal*c[1]/c[2],c[2]]},p(p){let c=this.cam(p);return c[2]>.12?this.screen(c):null}}}
const crowd=[];{let rand=rng(9876),palette=['#4f7f86','#8198b0','#374a63','#b4a087','#cf9b88','#e0d7b5','#618e83','#e5977e','#687692'];for(let row=0;row<18;row++)for(let i=0;i<126;i++){if(rand()<.10)continue;crowd.push({x:(i-62)*.67+(row%2)*.29,y:1.65+row*.35,z:8.1+row*.64,c:palette[Math.floor(rand()*palette.length)],f:rand()})}}
const rings=Array.from({length:13},(_,i)=>[Math.cos(i*TAU/12),Math.sin(i*TAU/12)]);
function poly(ctx,cam,world,fill,stroke='',width=1){let pts=world.map(v=>cam.cam(v)),out=[];for(let i=0;i<pts.length;i++){let a=pts[i],b=pts[(i+1)%pts.length];if(a[2]>=.16)out.push(a);if((a[2]>.16)!=(b[2]>.16))out.push(mix(a,b,(.16-a[2])/(b[2]-a[2])))}if(out.length<3)return;
 let ps=out.map(p=>cam.screen(p));ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function line(ctx,cam,world,col,width=1,dash=[]){ctx.beginPath();let pen=false;for(let p of world){let q=cam.p(p);if(!q){pen=false;continue}if(pen)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);pen=true}ctx.strokeStyle=col;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();if(dash.length)ctx.setLineDash([])}
function oval(ctx,cam,x,z,rx,rz,fill,y=.012){poly(ctx,cam,rings.slice(0,12).map(([a,b])=>[x+a*rx,y,z+b*rz]),fill)}
function dot2(ctx,x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=c;ctx.fill()}
function billboard(ctx,cam,x,y,z,text,h,color,weight=800){const p=cam.p([x,y,z]);if(!p)return;let size=h*cam.focal/p[2];if(size<2)return;ctx.font=weight+' '+size+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,p[0],p[1]);}
let turfTile=null;
function turfTexture(ctx,cam,horizon){
 if(typeof ctx.createPattern!=='function'||typeof document==='undefined')return;
 if(!turfTile){
  const tile=document.createElement('canvas');tile.width=192;tile.height=192;const t=tile.getContext('2d');
  if(!t||typeof t.createImageData!=='function')return;
  const im=t.createImageData(192,192);if(!im?.data)return;const rd=rng(4962);
  for(let y=0;y<192;y++)for(let x=0;x<192;x++){let k=(y*192+x)*4,v=clamp(112+(rd()-.5)*91+23*Math.sin(x*1.73+y*.096)+12*Math.sin(y*.53+x*.28),20,225);im.data[k]=v;im.data[k+1]=v;im.data[k+2]=v;im.data[k+3]=255}t.putImageData(im,0,0);turfTile=tile;
 }
 const pattern=ctx.createPattern(turfTile,'repeat');if(!pattern)return;
 // Draw in narrow screen bands with the expected scale of turf at that depth.
 // Overlay keeps field markings and mowing pattern separate from fine grass detail.
 ctx.save();poly(ctx,cam,[[-37,.002,5.35],[37,.002,5.35],[37,.002,-72],[-37,.002,-72]],null);ctx.clip();ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.42;
 const {w,h}=cam;
 for(let py=Math.max(0,Math.floor(horizon-2));py<h;py+=Math.max(9,h/28)){
  let a=clamp((py-horizon)/Math.max(80,h-horizon),0,1),k=.27+a*1.60,step=Math.max(9,h/28);
  ctx.save();ctx.translate(0,py);ctx.scale(k,k*.71);ctx.fillStyle=pattern;ctx.fillRect(0,0,w/k,step/(k*.71)+1);ctx.restore()
 }ctx.restore()
}
function softShadow(ctx,cam,x,z,rx,rz,strength=.28,y=.013){for(let i=4;i>=1;i--){let k=.66+i*.19;oval(ctx,cam,x,z,rx*k,rz*k,'rgba(8,22,15,'+(strength*(i===1?.28:.145)).toFixed(3)+')',y)}}
function skyPitch(ctx,cam,reverse=false,side=0,allSides=false){
 const {w,h}=cam;let horizon=cam.cy+cam.focal*cam.f[1]/Math.max(.01,Math.hypot(cam.f[0],cam.f[2]));
 let sky=ctx.createLinearGradient(0,0,0,Math.max(80,horizon+h*.08));sky.addColorStop(0,'#080f24');sky.addColorStop(.51,'#172a51');sky.addColorStop(.86,'#3a4967');sky.addColorStop(1,'#7b6673');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 // Mirror the stadium behind the far goal in the reverse-angle replay. The pitch
 // linework below stays at its absolute football coordinates.
 const saved=cam;
 // The elevated side view sees the run-off area behind the end line and the corner stands.
 if(side)poly(ctx,saved,[[-92,0,48],[92,0,48],[92,0,-108],[-92,0,-108]],'#253d40');
 if(!allSides&&(reverse||side)){const flip=reverse?p=>[-p[0],p[1],-66-p[2]]:p=>[-side*(34+p[2]),p[1],-33+side*p[0]];cam={...saved,cam:p=>saved.cam(flip(p)),p:p=>saved.p(flip(p))}}
 // Distant skyline, roof trusses and lamps sit in the scene and follow the camera.
 function stand(cam){
 let rd=rng(551);for(let i=-16;i<=16;i++){let x=i*3.2,y=7+rd()*6;let a=cam.p([x,y,44]),b=cam.p([x+2.9,0,44]);if(a&&b){ctx.fillStyle='#28384c';ctx.fillRect(a[0],a[1],b[0]-a[0]+1,b[1]-a[1]);}}
 for(let i=0;i<18;i++){let z=7.8+.64*i,y=1.30+.35*i;poly(ctx,cam,[[-49,y,z],[49,y,z],[49,y+.35,z+.62],[-49,y+.35,z+.62]],i%3?'#26333f':'#46515a');line(ctx,cam,[[-49,y+.1,z],[49,y+.1,z]],'#72808c',.6)}
 for(const d of crowd){const p=cam.p([d.x,d.y,d.z]);if(!p||p[0]<-3||p[0]>w+3||p[1]>h+5)continue;let r=cam.focal/p[2];ctx.fillStyle='#202d35';ctx.fillRect(p[0]-.21*r,p[1]-.04*r,.41*r,.25*r);ctx.fillStyle=d.c;ctx.fillRect(p[0]-.16*r,p[1]-.12*r,.32*r,.22*r);ctx.fillStyle=d.f>.5?'#c2a98d':'#796550';dot2(ctx,p[0],p[1]-.16*r,Math.max(.6,.077*r),ctx.fillStyle)}
 for(let x=-43;x<=43;x+=11){line(ctx,cam,[[x,1.5,8],[x,7.8,19.2]],'#99abb5',1);line(ctx,cam,[[x,8,19.2],[x+2,12.7,12.5],[x+9,8,19.2]],'#253247',2);}
 poly(ctx,cam,[[-49,8.1,19.3],[49,8.1,19.3],[49,12.2,12.5],[-49,12.2,12.5]],'#1a263b');
 for(let x=-49;x<49;x+=4.5)line(ctx,cam,[[x,8.2,19],[x+1.3,12.1,12.5],[x+4.5,8.2,19]],'#47566b',1.3);
 line(ctx,cam,[[-49,12.23,12.4],[49,12.23,12.4]],'#93acb5',2.3);
 for(let x=-42;x<=42;x+=12){const p=cam.p([x,11.25,13.4]);if(!p)continue;let r=7.8*cam.focal/p[2],g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],r);g.addColorStop(0,'rgba(217,244,255,.45)');g.addColorStop(.45,'rgba(195,228,255,.12)');g.addColorStop(1,'rgba(150,210,255,0)');ctx.fillStyle=g;ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r);for(let i=-2;i<=2;i++)for(let j=0;j<2;j++){let u=cam.p([x+i*.43,11.25+j*.24,13.4]);if(u)dot2(ctx,u[0],u[1],Math.max(1,.10*cam.focal/u[2]),'#f4ffff')}}
 // Ring of LED boards, then pitch markings. Tall stand stays visible above the advertisement strip.
 for(let n=-12;n<12;n++){let x=n*4.7;poly(ctx,cam,[[x,0,5.4],[x+4.68,0,5.4],[x+4.68,1,5.4],[x,1,5.4]],n%3===0?'#d4e663':n%3===1?'#143d4b':'#49365e');billboard(ctx,cam,x+2.34,.52,5.39,n%3===0?'STRIKE  FC':n%3===1?'NIGHT  LEAGUE':'DIRECT  KICK',.35,n%3===0?'#21382d':'#f1f0e9')}
 }
 if(allSides){
  // A full stadium for the uninterrupted tracking shot: no stand swapping at a
  // camera-heading threshold. Each transformed stand is culled by projection.
  const stands=[p=>p,p=>[-p[0],p[1],-66-p[2]],p=>[-(34+p[2]),p[1],-33+p[0]],p=>[34+p[2],p[1],-33-p[0]]];
  for(const flip of stands)stand({...saved,cam:p=>saved.cam(flip(p)),p:p=>saved.p(flip(p))});
 }else{
  if(side)stand(saved); // the end stand is still visible beside the far touchline stand
  if(!side&&Math.abs(saved.f[0])>.27){
   const sg=Math.sign(saved.f[0]),flip=p=>[sg*(34+p[2]),p[1],-34-sg*p[0]],sideCam={...saved,cam:p=>saved.cam(flip(p)),p:p=>saved.p(flip(p))};stand(sideCam)
  }
  stand(cam);
 }
 cam=saved;
 for(let z=5.39,j=0;z>-72;z-=2.8,j++){const a=cam.p([0,0,z]);let v=clamp((5-z)/35,0,1);const c=j%2?[40,99,44]:[50,117,53];let col='rgb('+c.map((n,i)=>Math.round(n+v*[2,14,4][i])).join(',')+')';poly(ctx,cam,[[side?-34:-58,0,z],[side?34:58,0,z],[side?34:58,0,z-2.81],[side?-34:-58,0,z-2.81]],col)}
 turfTexture(ctx,cam,horizon);
 function chalk(x1,z1,x2,z2){const a=[x1,.008,z1],b=[x2,.008,z2],len=Math.hypot(x2-x1,z2-z1),dx=-(z2-z1)*.047/len,dz=(x2-x1)*.047/len;poly(ctx,cam,[[x1+dx,.008,z1+dz],[x2+dx,.008,z2+dz],[x2-dx,.008,z2-dz],[x1-dx,.008,z1-dz]],'#dce7d4')}
 chalk(-34,0,34,0);for(let [x,z] of [[20.16,-16.5],[9.16,-5.5]]){chalk(-x,0,-x,z);chalk(x,0,x,z);chalk(-x,z,x,z)}
 oval(ctx,cam,0,-11,.12,.12,'#e0e9db');const arc=Array.from({length:40},(_,i)=>{let a=-.916+1.832*i/39;return [9.15*Math.sin(a),.009,-11-9.15*Math.cos(a)]});line(ctx,cam,arc,'#bfd9c5',1.5);
 if(reverse||side||allSides){chalk(-34,-34,34,-34);chalk(-34,0,-34,-64);chalk(34,0,34,-64);
  line(ctx,cam,Array.from({length:49},(_,i)=>{let a=i*TAU/48;return[9.15*Math.sin(a),.009,-34+9.15*Math.cos(a)]}),'#c6dfce',1.2);
  chalk(-34,-64,34,-64);for(let [x,z]of [[20.16,-47.5],[9.16,-58.5]]){chalk(-x,-64,-x,z);chalk(x,-64,x,z);chalk(-x,z,x,z)}
  line(ctx,cam,[[-W/2,0,-64],[-W/2,H,-64],[W/2,H,-64],[W/2,0,-64]],'#dae9e9',1.4)}
 // Short deterministic grass blades near the ball; no per-frame random flicker.
 let rd=rng(911);for(let i=0;i<2200;i++){let x=cam.at[0]+(rd()-.5)*21,z=cam.at[2]+(reverse?-1:1)*rd()*15.0;let p=cam.p([x,0,z]);if(!p||p[1]<0||p[1]>h||p[0]<0||p[0]>w)continue;let s=Math.min(2.7,.019*cam.focal/p[2]);ctx.fillStyle=i%3?'rgba(178,216,124,.32)':'rgba(11,48,29,.38)';ctx.fillRect(p[0],p[1],s*1.1,Math.max(.55,s))}
}
function goalMesh(ctx,cam,shot=null,t=0,reverse=false){
 const back=1.54,post=W/2,roof=z=>H*(1-.11*z/back),deform=netDeflect(shot,t);
 const col=reverse?'rgba(210,236,235,.33)':'rgba(204,230,227,.46)',stripe=(p)=>line(ctx,cam,p.map(deform),col,.78);
 const flex=shot?.goal&&t>=netHit(shot).time&&t<netHit(shot).time+1;
 const sample=(fn,n)=>(n=flex?n:1,Array.from({length:n+1},(_,i)=>fn(i/n)));
 // True moving grid: all the connected strands distort around the hit location.
 if(!reverse)poly(ctx,cam,[[-post,0,back],[post,0,back],[post,roof(back),back],[-post,roof(back),back]],'rgba(201,227,230,.07)');
 for(let x=-post;x<=post+.0001;x+=W/34){
   stripe(sample(k=>[x,k*roof(back),back],12));stripe(sample(k=>[x,roof(k*back),k*back],8));
 }
 for(let j=0;j<=12;j++){const q=j/12;stripe(sample(k=>[lerp(-post,post,k),q*roof(back),back],34));
  for(let side of [-post,post])stripe(sample(k=>[side,q*roof(k*back),k*back],8))}
 for(let j=0;j<=8;j++){let z=back*j/8;stripe(sample(k=>[lerp(-post,post,k),roof(z),z],34));for(let side of [-post,post])stripe(sample(k=>[side,k*roof(z),z],12))}
 const thickness=Math.max(2.15,cam.focal/(cam.p([0,1,0])?.[2]||20)*.105);line(ctx,cam,[[-post,0,0],[-post,H,0],[post,H,0],[post,0,0]],'#9eaeae',thickness*1.12);line(ctx,cam,[[-post,0,0],[-post,H,0],[post,H,0],[post,0,0]],'#eef4ea',thickness*.77);
}
const ico=(()=>{const g=(1+Math.sqrt(5))/2;const v=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(norm);let neighbors=v.map(a=>v.map((b,i)=>({i,d:dot(a,b)})).filter(q=>q.d>.4&&q.d<.9).map(q=>q.i));return {v,patch:v.map((n,i)=>{let ax=norm(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])),ay=cross(n,ax);let vs=neighbors[i].map(j=>norm(mix(n,v[j],.30)));return vs.sort((a,b)=>Math.atan2(dot(a,ay),dot(a,ax))-Math.atan2(dot(b,ay),dot(b,ax)))})}})();
function ball(ctx,cam,b,t=0,omega=[0,0,0]){
 const center=[b.x,b.y,b.z],p=cam.p(center);if(!p)return;const r=b.z> -3?Math.max(.8,R*cam.focal/p[2]):Math.max(2.55,R*cam.focal/p[2]*1.10);
 const g=ctx.createRadialGradient(p[0]-.32*r,p[1]-.45*r,.04*r,p[0]+.13*r,p[1]+.3*r,1.25*r);g.addColorStop(0,'#fffef0');g.addColorStop(.58,'#eee9dc');g.addColorStop(1,'#8fa5a4');
 dot2(ctx,p[0],p[1],r,g);const cn=norm(sub(cam.at,center));
 const m=Math.hypot(...omega),k=m?omega.map(v=>v/m):[1,0,0],c=Math.cos(t*m),sn=Math.sin(t*m);
 const rot=a=>{const v=cross(k,a),q=dot(k,a)*(1-c);return a.map((x,i)=>x*c+v[i]*sn+k[i]*q)};
 ctx.save();ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);ctx.clip();for(let i=0;i<ico.v.length;i++){if(dot(rot(ico.v[i]),cn)<-.05)continue;ctx.beginPath();ico.patch[i].forEach((n,j)=>{let q=rot(n),px=p[0]+dot(q,cam.right)*r,py=p[1]-dot(q,cam.up)*r;j?ctx.lineTo(px,py):ctx.moveTo(px,py)});ctx.closePath();ctx.fillStyle='#173340';ctx.fill()}
 ctx.restore();ctx.strokeStyle='rgba(21,47,46,.5)';ctx.lineWidth=Math.max(.5,r*.04);ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);ctx.stroke()
}
export function keeperDisplayTime(shot,t){return shot?.kind==='save'&&t>shot.end.t?Math.max(shot.end.t,t-.075):t}
export function aftermath(shot,t){const e=shot.end,dt=Math.max(0,t-e.t),prev=pointAt(shot,e.t-.06),dx=(e.x-prev.x)/.06,dy=(e.y-prev.y)/.06,dz=(e.z-prev.z)/.06;
 if(shot.kind==='save'){
  // Brief impact stop, followed by a direction-aware parry back into play, never through the net.
  const u=Math.min(1.05,Math.max(0,dt-.075)),n=shot.contact.normal,lat=clamp(n[0]*4.6+dx*.19,-5.5,5.5),up=clamp(n[1]*2.7+1.05,.65,3.5);
  return{x:e.x+lat*u,y:Math.max(R,e.y+up*u-5.1*u*u),z:e.z-Math.min(4.7,Math.max(2.7,dz*.27))*u};
 }
 if(shot.kind==='goal')return netBall(shot,t);
 if(['short','high','wide'].includes(shot.kind))return{x:e.x+dx*Math.min(.35,dt),y:Math.max(R,e.y+dy*dt-5.9*dt*dt),z:e.z+dz*Math.min(.38,dt)};
 return {x:e.x+(shot.kind==='wall'?-1:1)*Math.min(1,dt)*1.3,y:Math.max(R,e.y+(.8-dy*.15)*dt-5.1*dt*dt),z:e.z-Math.min(1.18,dt)*Math.min(4,Math.abs(dz)*.19)};
}
// Fit the whole goal in the narrower camera, and never travel beyond a wall impact.
export function shotCamera(s,shot,phase,w,h,travel=0,view=null){
 const wide=clamp(w/h,.45,2.1),range=5.75+Math.max(0,.93-wide)*2.8,offset=phase==='title'?-.48:-.16,
    focal=Math.min(h*1.015,w*1.43);
 const at0=[s.bx-s.nx*range+s.rx*offset,1.72,s.bz-s.nz*range+s.rz*offset],to0=[s.bx+s.nx*10.2,1.08,s.bz+s.nz*10.2];
 // Truck left/right and boom up/down about a point between the ball and wall.
 // Near and far objects move by different amounts: the player can see around the wall.
 const vx=phase==='aim'?clamp(view?.x||0,-1,1):0,vy=phase==='aim'?clamp(view?.y||0,-1,1):0;
 const side=-vx*2.45,height=vy*(vy>0?2.08:.57),counter=1-(range+10.2)/(range+3.6);
 at0[0]+=s.rx*side;at0[2]+=s.rz*side;at0[1]+=height;
 to0[0]+=s.rx*side*counter;to0[2]+=s.rz*side*counter;to0[1]+=height*counter;
 const e=shot?.end||{x:0,z:0},early=e.z< -3;
 const centerX=early?e.x:clamp(e.x,-3.3,3.3)*.12,centerZ=early?e.z:0;
 const groupDistance=Math.max(9.8,1.1+focal/w*9.55);
 let at1=[centerX+(s.bx-centerX)*.12,2.65,centerZ-(early?6.25:groupDistance)];
 let to1=[centerX,early?1.08:1.16,centerZ];
 return camera(mix(at0,at1,travel),mix(to0,to1,travel),w,h,focal*(1-.14*Math.max(Math.abs(vx),Math.abs(vy))),h*(phase==='title'?.50:.49));
}
// Replay is a close-up of the actual event, not a wide shot of the entire pitch.
// All lenses share the recorded world-space trajectory and articulated poses.
// Camera position follows the ball continuously; no hard jump at the wall or goal.
function rigBounds(r){
 return [r.head([0,.28,0]),r.pelvis,...r.arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist,add(a.wrist,mul(norm(sub(a.wrist,a.elbow)),.16))]),
  ...r.legs.flatMap(l=>[l.hip,l.knee,l.shoe([0,-.08,-.09]),l.shoe([0,-.08,.19])])];
}
export function replayCamera(s,shot,w,h,index=0,age=0,aim=0){
 const t=Math.max(0,age-KICK_TIME),end=shot?.end||{t:1,x:0,y:1,z:R},live=shot?(t>end.t?aftermath(shot,t):pointAt(shot,t)):{x:s.bx,y:R,z:s.bz};
 const b=[live.x,live.y,live.z],u=shot?pointAt(shot,Math.min(t,end.t)):live;
 // A eased take-off moves the tracking dolly from the boot to the airborne ball.
 const takeoff=smooth(t/.20),lead=smooth((t-.035)/.22);
 const track=[lerp(s.bx,u.x,takeoff),lerp(R,u.y,takeoff),lerp(s.bz,u.z,takeoff)];
 const finish=smooth((u.z+6.4)/4.6),side=s.bx<0?-1:1;
 let at,to,focal=Math.min(h*1.48,w*1.38),cy=h*.52;
 if(index===0){
  // Behind the net: a low, close camera on the target side shows keeper and net.
  at=[clamp(end.x*.52,-1.45,1.45),1.91,4.55];to=[lerp(s.keeperX,end.x,.44),1.05,-1.5];
  focal=Math.min(h*1.32,w*1.20);
 }else if(index===1){
  // Low diagonal tracking from the kicker's rear, first showing his entire swing.
  const rear=lerp(4.45,4.65,finish),off=lerp(-2.65,-2.10,finish);
  at=[track[0]-s.nx*rear+s.rx*off,1.72+track[1]*.40,track[2]-s.nz*rear+s.rz*off];
  to=[track[0],lerp(1.02,Math.max(.75,track[1]),lead),track[2]-.30*(1-lead)];
 }else{
  // A pitch-level side dolly follows the ball over the wall and into the net.
  const off=lerp(4.85,5.55,finish);
  at=[track[0]+side*off,1.42+track[1]*.38,track[2]-.70];
  to=[track[0],lerp(1.04,Math.max(.78,track[1]),lead),track[2]-.34*(1-lead)];
 }
 // The ball must remain visible. Add the kicker at impact, nearby wall players
 // as it clears the wall, and the real keeper pose near the finish. Blend bounds
 // out gradually so the lens does not suddenly zoom at a change of subject.
 const ref=camera(at,to,w,h,1,cy),p0=ref.cam(b);
 const pts=[p0];const include=(points,weight)=>{
  if(weight<=0)return;
  for(const p of points){const v=ref.cam(p);if(v[2]>.30)pts.push([lerp(p0[0]/p0[2],v[0]/v[2],weight),lerp(p0[1]/p0[2],v[1]/v[2],weight),1])}
 };
 // Normalize the ball center and keep its radius in the frame.
 pts[0]=[p0[0]/p0[2],p0[1]/p0[2],1];
 const rad=R/Math.max(.3,p0[2]);
 pts.push([pts[0][0]-rad,pts[0][1]-rad,1],[pts[0][0]+rad,pts[0][1]+rad,1]);
 const rigArgs={s,shot,age,t,aim,active:true,idle:0};
 if(index!==0){
  include(rigBounds(skeleton({...rigArgs,role:'kicker'})),1-smooth((t-.035)/.22));
  if(index===2){const along=(u.x-s.bx)*s.nx+(u.z-s.bz)*s.nz,wallWeight=smooth((along-5)/2.5)*(1-smooth((along-10)/2.8));
   for(const d of s.wall)if(Math.abs(d.x-u.x)<1.65)include([[d.x,0,d.z],[d.x,d.h+wallRise(d,t,shot),d.z]],wallWeight*.85)}
 }
 const keeper=skeleton({...rigArgs,role:'keeper',id:2}),keeperWeight=index===0?1:smooth((u.z+7.7)/4.2);
 include(rigBounds(keeper),keeperWeight);
 // Aim at the angular center of the local action, not at the entire goal frame.
 // Reproject through a real perspective camera, then fit within safe margins.
 const xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]),cx=(Math.min(...xs)+Math.max(...xs))*.5,dy=(Math.min(...ys)+Math.max(...ys))*.5;
 const dir=norm(add(ref.f,add(mul(ref.right,cx),mul(ref.up,dy))));
 const probe=camera(at,add(at,dir),w,h,1,cy);
 let rx=0,ry=0;
 for(const v of pts){const ray=add(ref.f,add(mul(ref.right,v[0]),mul(ref.up,v[1]))),z=dot(ray,probe.f);if(z>.05){rx=Math.max(rx,Math.abs(dot(ray,probe.right)/z));ry=Math.max(ry,Math.abs(dot(ray,probe.up)/z))}}
 focal=Math.min(focal,w*.39/(rx+.032),h*.365/(ry+.038));
 return camera(at,add(at,dir),w,h,focal,cy);
}
// Front three-quarter tracking shot, fitted to the animated full-body pose.
// The orbit is relative to the runner, not the ball or goal.
export function celebrationCamera(r,w,h,t=0){
 const side=r.celebrationSide||1, f=[Math.sin(r.yaw),0,Math.cos(r.yaw)],rt=[f[2],0,-f[0]];
 const offset=1.66+.42*Math.sin(t*.72),distance=3.55+.32*Math.cos(t*.52),at=add(add([r.pelvis[0],1.68,r.pelvis[2]],mul(f,distance)),mul(rt,offset*side));
 const to=[r.pelvis[0],1.03,r.pelvis[2]],cy=h*.49,ref=camera(at,to,w,h,1,cy);
 const poses=rigBounds(r);let rx=.08,ry=.08;
 for(const p of poses){const q=ref.cam(p);if(q[2]>.30){rx=Math.max(rx,Math.abs(q[0]/q[2]));ry=Math.max(ry,Math.abs(q[1]/q[2]))}}
 return camera(at,to,w,h,Math.min(h*1.38,w*1.70,w*.41/(rx+.026),h*.41/(ry+.028)),cy);
}
// Orbit the grounded player, beginning from the front so the bowed head and
// both hands on their knees are legible. A full revolution is about 15 seconds.
export function defeatCamera(r,w,h,t=0){
 const theta=r.yaw+.76+t*TAU/15,rad=3.05,at=[r.pelvis[0]+Math.sin(theta)*rad,1.48,r.pelvis[2]+Math.cos(theta)*rad];
 const portrait=w/h<1.03,to=[r.pelvis[0],.81,r.pelvis[2]],cy=h*(portrait?.62:.55),ref=camera(at,to,w,h,1,cy),poses=rigBounds(r);
 let rx=.08,ry=.08;
 for(const p of poses){const q=ref.cam(p);if(q[2]>.30){rx=Math.max(rx,Math.abs(q[0]/q[2]));ry=Math.max(ry,Math.abs(q[1]/q[2]))}}
 return camera(at,to,w,h,Math.min(h*1.45,w*1.75,w*.40/(rx+.035),h*(portrait?.29:.37)/(ry+.04)),cy);
}
// Slow full orbit around the champion (about 14 seconds), starting from the front.
// The trophy is part of the fitted silhouette, so it is never cropped overhead.
export function championCamera(r,w,h,t=0){
 const theta=r.yaw+.55-t*TAU/14,rad=3.5,at=[r.pelvis[0]+Math.sin(theta)*rad,1.18+.22*Math.sin(t*.45),r.pelvis[2]+Math.cos(theta)*rad];
 const to=[r.pelvis[0],1.22,r.pelvis[2]],cy=h*.52,ref=camera(at,to,w,h,1,cy);let rx=.08,up=.08,down=.08;
 // Fit the raised trophy from the first frame: the lens must not zoom while it is lifted.
 const top=[r.pelvis[0],2.42,r.pelvis[2]];
 for(const p of [...rigBounds(r),...trophyPoints(r.trophy),top]){const q=ref.cam(p);if(q[2]>.30){rx=Math.max(rx,Math.abs(q[0]/q[2]));up=Math.max(up,q[1]/q[2]);down=Math.max(down,-q[1]/q[2])}}
 return camera(at,to,w,h,Math.min(h*1.45,w*1.75,w*.42/(rx+.03),h*.47/(up+.02),h*.43/(down+.02)),cy);
}
function lightBloom(ctx,cam){
 const lamps=[];for(let x=-33;x<=33;x+=11.4){lamps.push([x,10.55,9.97],[-x,10.55,-77.97],[40.97,10.55,x-34],[-40.97,10.55,-x-34])}
 ctx.save();ctx.globalCompositeOperation='screen';
 for(const loc of lamps){const p=cam.p(loc);if(!p||p[2]<7||p[0]<-100||p[0]>cam.w+100||p[1]<-100||p[1]>cam.h*.52)continue;
  const r=clamp(4.4*cam.focal/p[2],10,cam.h*.20),g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],r);
  g.addColorStop(0,'rgba(206,232,255,.23)');g.addColorStop(.33,'rgba(126,174,216,.10)');g.addColorStop(1,'rgba(100,151,218,0)');ctx.fillStyle=g;ctx.fillRect(p[0]-r,p[1]-r,2*r,2*r);
 }ctx.restore();
}
export class Scene{
 constructor(c){this.c=c;this.ctx=c.getContext('2d',{alpha:false});this.bg=document.createElement('canvas');this.cache='';this.cam=null;this.gpu=Stadium3D.create()}
 resize(){let b=this.c.getBoundingClientRect(),d=Math.min(1.65,window.devicePixelRatio||1),w=Math.max(1,Math.round(b.width*d)),h=Math.max(1,Math.round(b.height*d));if(w!==this.c.width||h!==this.c.height){this.c.width=w;this.c.height=h;this.bg.width=w;this.bg.height=h;this.cache=''}this.d=d;return [w,h]}
 render(state,now,view=null){const [w,h]=this.resize();if(w<5||h<5)return;const ctx=this.ctx,s=state.s,flight=state.shot,phase=state.phase==='summary'?'result':state.phase,isFlight=phase==='flight'||phase==='replay'||phase==='result',replay=phase==='replay',angle=replay?(state.replayIndex??0):-1,champion=!!state.champion,celebrating=!champion&&phase==='result'&&!!flight?.goal,celebrationTime=celebrating?(state.celebrationAge||0):0,age=isFlight?(state.displayAge??state.age):0,t=age-KICK_TIME,shotTime=isFlight?Math.max(0,t):0,phys=flight&&isFlight?(shotTime>flight.end.t?aftermath(flight,shotTime):pointAt(flight,shotTime)):{x:s.bx,y:R,z:s.bz};
 const travel=isFlight&&flight?smooth(shotTime/(flight.end.t+.08)):0;
 const runner=celebrating?celebrationRig(s,celebrationTime):null,defeat=state.defeated?defeatRig(s,state.defeatAge||0,state.aim):null,winner=champion?championRig(state.championAge||0):null,cinematic=runner||defeat||winner;
 this.cam=winner?championCamera(winner,w,h,state.championAge||0):runner?celebrationCamera(runner,w,h,celebrationTime):defeat?defeatCamera(defeat,w,h,state.defeatAge||0):replay?replayCamera(s,flight,w,h,angle,Math.round(age*60)/60,state.aim):shotCamera(s,flight,phase,w,h,travel,view);const cam=this.cam;
 const reverse=cinematic?cam.f[2]<-.62:angle===0,side=cinematic?(!reverse&&Math.abs(cam.f[0])>.55?-Math.sign(cam.f[0]):0):angle===2?(s.bx<0?-1:1):0;
 const shared={s,t:shotTime,age,active:isFlight,shot:flight,aim:state.aim,idle:isFlight?0:now},aactors=winner?[{r:winner,variation:0}]:s.wall.map(d=>({r:skeleton({...shared,role:'wall',id:d.id,def:d}),variation:d.skin}));if(!winner)aactors.push({r:skeleton({...shared,t:keeperDisplayTime(flight,shotTime),role:'keeper',id:2}),variation:2},{r:cinematic||skeleton({...shared,role:'kicker'}),variation:0});
 if(this.gpu){try{if(this.gpu.render(cam,state,aactors,phys,shotTime,isFlight)){ctx.drawImage(this.gpu.canvas,0,0);lightBloom(ctx,cam);this.c.dataset.renderer="webgl2";return}}catch(e){console.warn('3D rendering fallback',e);this.gpu=null}}
 this.c.dataset.renderer="canvas";
 const cache=[w,h,s.seed,phase==='title',angle,winner?'champion'+Math.round((state.championAge||0)*30):runner?'win'+Math.round(celebrationTime*30):defeat?'loss'+Math.round((state.defeatAge||0)*30):replay?Math.round(age*60):Math.round(travel*140),phase==='aim'?view?.x||0:0,phase==='aim'?view?.y||0:0].join(':');if(cache!==this.cache){skyPitch(this.bg.getContext('2d'),cam,reverse,side,!!cinematic);this.cache=cache}ctx.drawImage(this.bg,0,0);
 if(!reverse)goalMesh(ctx,cam,isFlight?flight:null,shotTime);
 const tar=point=>[point.x,point.y,point.z];
 if(state.prev&&['aim','contact','power'].includes(phase)&&state.trace!==false){const pts=state.prev.shot.points.filter((_,i)=>i%3===0).map(tar);line(ctx,cam,pts,'rgba(214,234,243,.56)',1.9*this.d,[3*this.d,5*this.d])}
 if(!isFlight&&phase!=='title'){
  const v=direction(s,state.aim),a=[s.bx,.022,s.bz],len=4.2,b=[a[0]+v.x*len,.026,a[2]+v.z*len],off=[v.z*.07,0,-v.x*.07];
  line(ctx,cam,[a,b],'rgba(224,250,173,.54)',1.2*this.d,[3*this.d,4*this.d]);
  const slope=Math.tan((state.elevation??13)*Math.PI/180);a[1]=R;b[1]=R+len*slope;
  poly(ctx,cam,[add(a,off),sub(a,off),sub(b,off),add(b,off)],'rgba(210,250,104,.90)');poly(ctx,cam,[[b[0]+v.z*.25,b[1],b[2]-v.x*.25],[b[0]-v.z*.25,b[1],b[2]+v.x*.25],[b[0]+v.x*.70,b[1]+.70*slope,b[2]+v.z*.70]],'#e5ff89');
 }
 for(const {r} of aactors){const [x,y,z]=r.pelvis;
  softShadow(ctx,cam,x+y*.31,z+y*.29,r.role==='keeper'?.55:.40,.27,.37);
  for(const leg of r.legs){const [fx,fy,fz]=leg.ankle;let alpha=Math.max(.055,.32-.61*Math.max(0,fy-.085));softShadow(ctx,cam,fx+fy*.31,fz+.045,.10+fy*.10,.14+fy*.04,alpha)}
 }
 softShadow(ctx,cam,phys.x+phys.y*.27,phys.z+phys.y*.19,.15+Math.min(.25,phys.y*.09),.10+Math.min(.18,phys.y*.05),Math.max(.08,.54-phys.y*.10));
 if(isFlight&&flight&&shotTime>.025){const tail=[];for(let i=0;i<=10;i++){let tm=lerp(Math.max(0,shotTime-.16),Math.min(shotTime,flight.end.t),i/10);if(tm<=shotTime&&tm>=0&&tm<=flight.end.t)tail.push(tar(pointAt(flight,tm)))}if(shotTime<flight.end.t+.08)line(ctx,cam,tail,'rgba(236,251,179,.80)',Math.max(2,2.2*this.d))}
 const ballDepth=cam.cam(tar(phys))[2];let drawn=false;
 aactors.sort((a,b)=>cam.cam(b.r.pelvis)[2]-cam.cam(a.r.pelvis)[2]);for(const {r,variation} of aactors){if(!drawn&&cam.cam(r.pelvis)[2]<ballDepth){ball(ctx,cam,phys,shotTime,flight?.rotation);drawn=true}
  const n=paintAthlete(cam,ctx,r,variation);if(n?.back&&r.role==='kicker'&&!r.defeated){billboard(ctx,cam,...n.pos,'10',.174,'#f4f2df',850);billboard(ctx,cam,...n.name,'STRIKE',.045,'#d9edda',750)}
 }
 if(!drawn)ball(ctx,cam,phys,shotTime,flight?.rotation);
 if(winner){
  const depth=o=>cam.cam(o.center||o.points[0])[2],body=cam.cam(winner.pelvis)[2],paper=confetti(state.championAge||0).filter(o=>depth(o)>.7).sort((a,b)=>depth(b)-depth(a));
  // The body is already painted, so only paper in front of it may be drawn over the player.
  const paint=o=>poly(ctx,cam,o.points,o.paint),head=cam.p(winner.pelvis),clear=o=>{const q=cam.p(o.center);return !q||Math.abs(q[0]-head[0])>cam.focal*.36/body};
  for(const o of paper)if(depth(o)>body&&clear(o))paint(o);
  for(const o of trophyFaces(winner.trophy).sort((a,b)=>depth(b)-depth(a)))paint(o);
  for(const o of paper)if(depth(o)<=body)paint(o);
 }
 if(flight?.kind==='save'&&isFlight&&shotTime>=flight.end.t&&shotTime<flight.end.t+.40){
  const dt=shotTime-flight.end.t,p=cam.p(flight.contact.point);
  if(p){const k=dt/.40;ctx.save();ctx.strokeStyle='rgba(240,255,182,'+(.82*(1-k))+')';ctx.lineWidth=1.55*this.d;ctx.beginPath();ctx.arc(p[0],p[1],(4+11*k)*this.d,0,TAU);ctx.stroke();ctx.restore()}
 }
 if(reverse)goalMesh(ctx,cam,flight,shotTime,true);
 }
}

export class KeeperMonitor{
 constructor(canvas,label){this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});this.bg=document.createElement('canvas');this.key='';this.label=label;this.gpu=Stadium3D.create()}
 draw(state){if(state.phase!=='flight')return;const r=this.canvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,1.45);
 const w=Math.round(r.width*d),h=Math.round(r.height*d);if(w<12||h<12)return;if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;this.bg.width=w;this.bg.height=h;this.key=''}
 const s=state.s,shot=state.shot,t=Math.max(0,state.age-KICK_TIME),rig=skeleton({s,role:'keeper',id:2,t:keeperDisplayTime(shot,t),age:state.age,idle:0,active:true,shot});
 const cx=s.keeperX*.73,cam=camera([cx,1.39,-5.9],[cx,1.07,0],w,h,Math.min(w*1.43,h*1.83),h*.42),key=[w,h,s.seed].join(':');
 if(this.gpu){try{const P=t>shot.end.t?aftermath(shot,t):pointAt(shot,t);if(this.gpu.render(cam,state,[{r:rig,variation:2}],P,t,true)){this.ctx.drawImage(this.gpu.canvas,0,0);this.label.textContent=state.age<KICK_TIME?'構え':t>=shot.end.t?(shot.goal?'届かず':shot.kind==='save'?'セーブ':'シュート結果'):keeperLabel[rig.decision.phase];return}}catch(e){this.gpu=null;console.warn('GK camera fallback',e)}}
 if(this.key!==key){skyPitch(this.bg.getContext('2d'),cam);this.key=key}const c=this.ctx;c.drawImage(this.bg,0,0);goalMesh(c,cam,shot,t);
 oval(c,cam,rig.pelvis[0]+.06,rig.pelvis[2]+.07,.33,.18,'rgba(15,45,35,.30)');paintAthlete(cam,c,rig,2);
 const P=t>shot.end.t?aftermath(shot,t):pointAt(shot,t);if(P.z> -4.8)ball(c,cam,P,t,shot.rotation);
 this.label.textContent=state.age<KICK_TIME?'構え':t>=shot.end.t?(shot.goal?'届かず':shot.kind==='save'?'セーブ':'見送る'):keeperLabel[rig.decision.phase];}
}
