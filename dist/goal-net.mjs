// A scoring flight is already resolved by the game. Only after the entire ball
// crosses the goal line, derive its impact on the three-dimensional net.
// This has no effect on the scoring decision.
import{clamp,W,H,R,pointAt}from'./physics.mjs';
const BACK=1.54,ROOF=H*.11/BACK,EDGE=W/2-R;
const netCache=new WeakMap();
export function netHit(shot){
 if(netCache.has(shot))return netCache.get(shot);
 const p=shot.end,tm=Math.min(p.t,.06),prev=pointAt(shot,p.t-tm),vel=['x','y','z'].map(k=>(p[k]-prev[k])/Math.max(.001,tm));
 const [vx,vy,vz]=vel,tz=(BACK-R-p.z)/Math.max(1,vz),tx=Math.abs(vx)<.0001?Infinity:((vx>0?EDGE:-EDGE)-p.x)/vx;
 const roofStart=H-R-ROOF*Math.max(0,p.z-R)-p.y,roofSpeed=vy+ROOF*vz,ty=roofSpeed>.00001?roofStart/roofSpeed:Infinity;
 const d=Math.max(0,Math.min(tz,tx,ty)),face=ty<=tx&&ty<=tz?'top':tx<=tz?'side':'back';
 const pos=[clamp(p.x+vx*d,-EDGE,EDGE),clamp(p.y+vy*d,R,H-R-ROOF*Math.max(0,p.z+vz*d-R)),clamp(p.z+vz*d,R,BACK-R)];
 const hit={time:p.t+d,d,face,pos,normal:face==='top'?[0,1,0]:face==='side'?[Math.sign(vx),0,0]:[0,0,1],velocity:vel};netCache.set(shot,hit);return hit;
}
export function netBall(shot,t){
 const hit=netHit(shot),e=shot.end,d=clamp(t-e.t,0,hit.d),u=Math.max(0,t-hit.time),[vx,vy,vz]=hit.velocity;
 if(!u)return{x:clamp(e.x+vx*d,-EDGE,EDGE),y:clamp(e.y+vy*d,R,H-R-ROOF*Math.max(0,e.z+vz*d-R)),z:Math.min(BACK-R,e.z+vz*d)};
 const sink=Math.max(0,Math.min(.24,u*2.8))*Math.exp(-u*4);
 return{x:clamp(hit.pos[0]+hit.normal[0]*sink-vx*.05*(1-Math.exp(-u*4)),-EDGE-sink,EDGE+sink),y:Math.max(R,hit.pos[1]+hit.normal[1]*sink-Math.max(0,u-.08)**2*5.2-vy*.035*(1-Math.exp(-u*4))),z:clamp(hit.pos[2]+hit.normal[2]*sink-vz*.017*(1-Math.exp(-u*6)),R,BACK-R+sink)};
}
export function netDeflect(shot,t){
 if(!shot?.goal)return p=>p;
 const hit=netHit(shot),u=t-hit.time;if(u<0||u>1.0)return p=>p;
 const magnitude=.34*Math.exp(-u*4.6)*Math.sin(u*27)*(1-Math.exp(-u*44)),at=hit.pos,n=hit.normal;
 return p=>{const r=(p[0]-at[0])**2+(p[1]-at[1])**2+(p[2]-at[2])**2,k=magnitude*Math.exp(-r*2.35)*Math.min(1,p[2]*3.4)*Math.min(1,p[1]*4.5);return[p[0]+n[0]*k,p[1]+n[1]*k,p[2]+n[2]*k]};
}
