// Perception -> decision -> push-off. Inputs are timestamped positions, NOT kick settings,
// a simulated terminal point, scoring labels, or future samples. World +X is screen-right.
import{clamp,lerp}from'./kinematics.mjs';
export const READ=.160,PUSH=.245,VISUAL_LAG=.026;
const sm=t=>(t=clamp(t,0,1))*t*(3-2*t),ramp=(v,a,b)=>sm((v-a)/(b-a));
export function seen(s,points,t){
 const initial={x:s.bx,y:.113,z:s.bz,t:0};
 if(!points?.length||t<=0)return initial;
 // Last actually observed sample. Do not interpolate using the next, still unseen frame.
 let lo=0,hi=points.length;while(lo<hi){let m=(lo+hi)>>1;if(points[m].t<=t+1e-10)lo=m+1;else hi=m}
 if(!lo)return initial;const q=points[lo-1],delayed=Math.max(0,t-.019);
 if(q.t<=delayed)return q;
 let l=0,h=lo-1;while(l+1<h){let m=(l+h)>>1;if(points[m].t<=delayed)l=m;else h=m}const a=points[l],b=points[h],u=clamp((delayed-a.t)/(b.t-a.t||1),0,1);return{x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u),z:lerp(a.z,b.z,u),t:lerp(a.t,b.t,u)};
}
function forecast(s,p,t,plane=s.keeperZ-.30){
 const a=seen(s,p,t-.102),b=seen(s,p,t-.051),c=seen(s,p,t),dt=c.t-b.t,dt0=b.t-a.t;
 if(dt<.014||dt0<.014)return{x:s.keeperX,y:1.1,vx:0,vy:0,arrival:t+.7};
 const vel=k=>(c[k]-b[k])/dt,v0=k=>(b[k]-a[k])/dt0,acc=k=>clamp(2*(vel(k)-v0(k))/(dt+dt0),-25,25);
 let vz=Math.max(3,vel('z')+.5*acc('z')*dt),remaining=plane-c.z;
 let flight=clamp(remaining/vz,0,1.8);flight=clamp(remaining/Math.max(3,vz+.5*acc('z')*flight),0,1.8);
 // Sidespin is intentionally underestimated at the first glance; the last observed
 // approach can correct the gloves, but cannot teleport or reverse a launched body.
 const curve=lerp(.40,.86,ramp(t,.13,.48)),x=c.x+(vel('x')+.5*acc('x')*dt)*flight+.5*acc('x')*flight*flight*curve;
 const y=c.y+(vel('y')+.5*acc('y')*dt)*flight+.5*clamp(acc('y'),-25,2)*flight*flight;
 return{x:clamp(x,-5,5),y:clamp(y,.12,2.92),vx:vel('x'),vy:vel('y'),arrival:c.t+flight};
}
export function keeperIntent(s,points,t){
 const obs=(t0,plane)=>forecast(s,points,t0-VISUAL_LAG,plane),gaze=seen(s,points,Math.max(0,t-VISUAL_LAG));
 const neutral={x:s.keeperX,y:1.1,arrival:.85},first=t>=READ?obs(READ):neutral,second=t>=PUSH?obs(PUSH):first;
 const delta=second.x-s.keeperX,sign=Math.sign(delta)||1,amp=Math.abs(delta),lift=clamp((second.y-1.48)/.70,0,1);
 const wide=clamp((amp-.26)/1.12,0,1),low=clamp((.90-second.y)/.67,0,1);
 const type=wide>.26?(lift>.45?'highDive':low>.55?'lowDive':'dive'):(lift>.38?'jump':low>.48?'scoop':'step');
 const takeAt=clamp(second.arrival-.42,PUSH,PUSH+.33),stepTime=Math.max(0,Math.min(t,takeAt)-PUSH),run=Math.max(0,t-takeAt),vt=clamp(3.65+amp*.25,3.65,4.55);
 // Limited outward momentum. Foot preload is a separate action before horizontal travel.
 const travel=stepTime*2.05+vt*(run-.060*(1-Math.exp(-run/.060)));
 const maxDx=Math.min(1.90+.12*(1-lift)-.24*wide*lift,Math.max(0,amp-(.18+.33*wide)));const dx=sign*Math.min(maxDx,travel),ext=ramp(run,0,.18);
 // Dive slightly back towards the line and sweep the wrists inward as the ball
 // approaches. Plan a deeper intercept from observed samples, not a future goal.
 // Time the recovery relative to the estimated crossing of the front glove plane.
 // Seen positions are delayed; we may extrapolate, but never use unseen samples.
 const front=obs(t),late=ramp(t-front.arrival,-.035,.050);
 const approaching=ramp(wide,.16,.75)*ramp(run,0,.18)*ramp(t-front.arrival,-.15,.025);
 const recoverDepth=.13*approaching;
 const handRetraction=(.24+.22*late)*approaching,coverRetraction=(.49+.12*late)*approaching;
 const plane=s.keeperZ-.30+recoverDepth+handRetraction;
 const coverPlane=s.keeperZ-.30+recoverDepth+coverRetraction;
 let target=second,coverTarget=second;
 if(t>PUSH){
  const last=obs(Math.max(PUSH,t-.050));
  const original={x:second.x+clamp(last.x-second.x,-.90,.90)*ext-last.vx*.052*wide,y:lerp(second.y,last.y,ext*.88)-clamp(last.vy*.038,-.08,.16),arrival:last.arrival};
  const aimAt=(at)=>{
   const q=obs(t,at),weight=approaching;
   return {x:lerp(original.x,second.x+clamp(q.x-second.x,-1.4,1.4)*ext,weight),y:lerp(original.y,lerp(second.y,q.y,ext*.99),weight),arrival:lerp(original.arrival,q.arrival,weight)};
  };
  target=aimAt(plane);coverTarget=aimAt(coverPlane);
 }
 const before=ramp(t,READ,PUSH),flight=ramp(run,0,.205),judge=t<READ?'observe':t<takeAt?'plant':type;
 return {gaze,first,second,target,phase:judge,type,takeAt,stepTime,sign,wide,lift,low,delta,dx,run,flight,ext,recoverDepth,handRetraction,coverRetraction,coverTarget,preload:before*(1-flight)};
}
export const keeperLabel={observe:'ボールを追視',plant:'コースを読んで踏み込む',highDive:'高いコースへ飛びつく',dive:'横へ飛びつく',lowDive:'低いコースへ飛び込む',jump:'上へジャンプ',scoop:'低く構えて捕球へ',step:'正面で手を出す'};
