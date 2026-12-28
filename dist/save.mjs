import{KICK_TIME}from'./kinematics.mjs';
// Goalkeeper contact is independent of the predicted outcome. The full 3D pose (including the
// glove tip beyond the wrist) is evaluated with the same skeleton function as the renderer.
// Broad-phase box -> moving capsule segments against a swept ball, ending exactly at the frame/goal event.
import {R,clamp} from './kinematics.mjs';
import {skeleton,add,sub,mul,norm,dot,len,mix,cross} from './motion.mjs';
export const gloveLength=.118;
export const gloveSize=arm=>1+.22*(arm.gloveOpen||0);
const handLength=arm=>gloveLength+.065*(arm.gloveOpen||0);
export const gloveTip=arm=>add(arm.wrist,mul(norm(sub(arm.wrist,arm.elbow)),handLength(arm)));
export function thumbSegment(arm,i){const f=norm(sub(arm.wrist,arm.elbow)),u=norm(cross(f,Math.abs(f[2])>.90?[0,1,0]:[0,0,1])),v=norm(cross(u,f)),side=i?1:-1;
 const q=(x,y,z)=>add(arm.wrist,add(mul(f,handLength(arm)*y),add(mul(u,x*gloveSize(arm)),mul(v,z*gloveSize(arm)))));
 return [q(side*.031,.2,.002),q(side*.052,.67,.019)];
}
export function keeperCapsules(s,shot,t){
 const r=skeleton({s,role:'keeper',id:2,active:true,t,age:KICK_TIME+t,idle:0,shot}),B=r.body,F=r.head,c=[];
 const put=(part,a,b,rad)=>c.push({part,a,b,r:rad});
 // Torso as stacked horizontal capsules, not a huge catch-all sphere or 2D silhouette.
 for(const [j,y,w,rad]of [[0,-.005,.04,.131],[1,.15,.052,.132],[2,.31,.068,.151],[3,.43,.108,.124],[4,.503,.112,.095]]){
  put('body'+j,B([-w,y,0]),B([w,y,0]),rad*r.scale)}
 put('head',F([0,.088,.020]),F([0,.187,.013]),.113*r.scale);
 for(let j=0;j<2;j++){const a=r.arms[j],l=r.legs[j],tip=gloveTip(a);
  put('glove'+j,a.wrist,tip,.046*gloveSize(a));put('thumb'+j,...thumbSegment(a,j),.018);put('forearm'+j,a.elbow,a.wrist,.060);put('sleeve'+j,a.shoulder,a.elbow,.085);
  put('thigh'+j,l.hip,l.knee,.104);put('shin'+j,l.knee,l.ankle,.068);
  put('boot'+j,l.shoe([0,-.031,-.061]),l.shoe([0,-.045,.165]),.058);
 }
 return c;
}
export function capsuleDistance(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],v=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy+(p[2]-a[2])*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
 const nearest=[a[0]+dx*v,a[1]+dy*v,a[2]+dz*v],delta=sub(p,nearest);return {d:len(delta),nearest,normal:norm(delta)};
}
// Conservative advancement with a Lipschitz bound on separation over one step; samples never
// jump past a collision even when the ball enters and leaves between rendered frames.
export function sweepBall(p,b,c,h,limit=1){
 const radius=R+c.r,speed=len(sub(p,b))+Math.max(len(sub(c.a,h.a)),len(sub(c.b,h.b))),tol=.00012;
 let u=0;for(let i=0;i<90;i++){
 const pos=mix(p,b,u),d=capsuleDistance(pos,mix(c.a,h.a,u),mix(c.b,h.b,u)),gap=d.d-radius;
 if(gap<=tol)return {u,point:add(d.nearest,mul(d.normal,c.r)),normal:d.normal,part:c.part};
 if(speed<=1e-10||u>=limit||gap>speed*(limit-u)+tol)return null;u=Math.min(limit,u+gap/speed);
 }
 // Very shallow tangencies converge slowly under conservative advancement. Subdivide only
 // its unresolved tail; reject an entire interval only if the motion bound proves separation.
 const visit=(lo,hi)=>{const m=(lo+hi)*.5,d=capsuleDistance(mix(p,b,m),mix(c.a,h.a,m),mix(c.b,h.b,m));
  if(d.d-radius>speed*(hi-lo)*.5+tol)return null;
  if(hi-lo<1e-8||speed*(hi-lo)<tol)return {u:m,point:add(d.nearest,mul(d.normal,c.r)),normal:d.normal,part:c.part};
  return visit(lo,m)||visit(m,hi)};
 return visit(u,limit);
}
export function firstKeeperContact(s,shot){
 if(!shot.points.length||shot.end.z<s.keeperZ-1.36)return null;
 let cached=null;
 for(let i=1;i<shot.points.length;i++){
  const a=shot.points[i-1],b=shot.points[i];if(b.z<s.keeperZ-1.35||b.t<=a.t)continue;
  if(Math.min(a.y,b.y)>3.52||Math.min(Math.abs(a.x),Math.abs(b.x))>5.6){cached=null;continue}
  const ca=cached||keeperCapsules(s,shot,a.t),cb=keeperCapsules(s,shot,b.t);cached=cb;let hit=null;
  const p=[a.x,a.y,a.z],q=[b.x,b.y,b.z];
  for(let k=0;k<ca.length;k++){
   const l=ca[k],h=cb[k];let skip=false;for(let dim=0;dim<3;dim++){const lo=Math.min(l.a[dim],l.b[dim],h.a[dim],h.b[dim])-R-l.r,hi=Math.max(l.a[dim],l.b[dim],h.a[dim],h.b[dim])+R+l.r;if(Math.min(p[dim],q[dim])>hi+.0002||Math.max(p[dim],q[dim])<lo-.0002){skip=true;break}}
   if(!skip){let candidate=sweepBall(p,q,l,h,hit?.u??1);if(candidate&&(!hit||candidate.u<hit.u))hit=candidate}
  }
  if(hit){let [x,y,z]=mix(p,q,hit.u);return {end:{x,y,z,t:a.t+(b.t-a.t)*hit.u},contact:{part:hit.part,point:hit.point,normal:hit.normal}}}
 }
 return null;
}
