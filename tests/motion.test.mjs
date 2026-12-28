import{KICK_TIME,RUNUP}from'../dist/kinematics.mjs';
import {keeperCapsules,capsuleDistance}from'../dist/save.mjs';import test from'node:test';import assert from'node:assert/strict';
import{skeleton,sub,len,KICKER_BUILD}from'../dist/motion.mjs';import{scenario,simulate,wallRise,R}from'../dist/physics.mjs';
const s=scenario(0),dist=(a,b)=>len(sub(a,b)),goal=simulate(s,{aim:-8,cx:0,cy:-.35,power:.58}),wall=simulate(s,{aim:0,cx:0,cy:-.20,power:.73});
const kicker=(a,aim=0,shot=goal)=>skeleton({s,role:'kicker',age:a+RUNUP,t:Math.max(0,a-.60),active:true,aim,shot});
test('right boot swings from behind, reaches the ball surface exactly as play releases it, then rises past it',()=>{
 for(let aim of [-29,-7,0,16,29]){const b=[s.bx,R,s.bz],toe=t=>kicker(t,aim).legs[1].shoe([0,-.042,.175]);assert.ok(dist(toe(.48),b)>.65);assert.ok(dist(toe(.53),b)>.45);assert.ok(dist(toe(.60),b)<=R+.005);assert.ok(dist(toe(.70),b)>.4);assert.ok(toe(.755)[1]>.30)}
});
test('left supporting foot does not skate while hips transfer over it from backswing to follow-through',()=>{let q=kicker(.445);for(let t=.445;t<.78;t+=1/120){let r=kicker(t);assert.ok(dist(q.legs[0].ankle,r.legs[0].ankle)<1e-8);assert.ok(r.legs[0].shoe([0,-.08,.045])[1]<.02)}assert.ok(dist(q.pelvis,kicker(.78).pelvis)>.25);assert.ok(dist(q.legs[1].ankle,kicker(.78).legs[1].ankle)>1)});
test('measured leg lengths stay fixed through the full approach and recovery, joints change continuously',()=>{let last=kicker(0),l0=dist(last.legs[1].hip,last.legs[1].knee);for(let i=1;i<=340;i++){let p=kicker(i/240);for(let j=0;j<2;j++){assert.ok(Math.abs(dist(p.legs[j].hip,p.legs[j].knee)-l0)<.002);assert.ok(Math.abs(dist(p.legs[j].knee,p.legs[j].ankle)-.4377)<.012);assert.ok(dist(last.legs[j].ankle,p.legs[j].ankle)<.035)}last=p}});
test('wall preloads, leaves pitch with the collision-model jump, and flexes into landing',()=>{let d=s.wall[0];let ps=(a,shot=goal)=>skeleton({s,def:d,id:d.id,role:'wall',age:a+RUNUP,t:Math.max(0,a-.6),active:true,shot});
 let idle=ps(.02),dip=ps(.64),apex=ps(1),land=ps(1.32),standing=ps(1.72);
 assert.ok(dip.pelvis[1]<idle.pelvis[1]-.07);assert.ok(Math.abs((apex.legs[0].ankle[1]-idle.legs[0].ankle[1])-wallRise(d,.40))<.002);
 assert.ok(land.pelvis[1]<standing.pelvis[1]-.08);assert.ok(Math.abs(land.legs[0].ankle[1]-idle.legs[0].ankle[1])<.002);
 let ti=KICK_TIME+wall.end.t+.09,got=skeleton({s,role:'wall',def:s.wall[wall.wallId],id:wall.wallId,active:true,age:ti,t:ti-KICK_TIME,shot:wall}),miss=skeleton({s,role:'wall',def:s.wall[wall.wallId],id:wall.wallId,active:true,age:ti,t:ti-KICK_TIME,shot:goal});assert.ok(dist(got.arms[0].wrist,miss.arms[0].wrist)>.16);
});
test('saved shots touch the visible goalkeeper surface, including high and low saves without extra reach',()=>{let count=0,high=0;for(let i=0;i<15;i++){let sc=scenario(i);for(let aim of [-8,-4,0,4,8])for(let cy of [-.5,-.27,-.05])for(let cx of [-.55,0,.55]){
 let shot=simulate(sc,{aim,cy,cx,power:.7});if(shot.kind!=='save')continue;count++;let e=shot.end,E=[e.x,e.y,e.z],r=skeleton({s:sc,role:'keeper',t:e.t,age:e.t+KICK_TIME,active:true,shot});
 let c=keeperCapsules(sc,shot,e.t).find(c=>c.part===shot.contact.part);assert.ok(c);assert.ok(Math.abs(capsuleDistance(E,c.a,c.b).d-c.r-R)<.002);if(c.part.startsWith('glove')){let a=r.arms[Number(c.part.slice(-1))];assert.ok(dist(a.shoulder,a.wrist)<.63)}
 if(e.y>2.0){high++;assert.ok(Math.max(...r.legs.map(l=>l.ankle[1]))>.14)}
 let landed=skeleton({s:sc,role:'keeper',t:e.t+1.13,age:e.t+1.73,active:true,shot});assert.ok(Math.min(...landed.legs.map(l=>l.ankle[1]))<.13);
 }}assert.ok(count>20);assert.ok(high>3)});
test('goals and misses produce different after-kick posture; no result alters physics',()=>{let win=kicker(3,0,goal),miss=kicker(3,0,wall);assert.equal(win.celebration,1);assert.equal(miss.regret,1);assert.ok(win.arms[1].wrist[1]>miss.arms[1].wrist[1]+.35);assert.deepEqual(goal,simulate(s,{aim:-8,cx:0,cy:-.35,power:.58}))});
test('keeper legs retain anatomical lengths during all dives, land near shifted hips, and never snap',()=>{
 let count=0,behaviors=new Set(),outcomes=new Set();
 // These include the previously stretched trails on wide and high shots, and high/low
 // diving and jumping saves. Sample at 120Hz up through the full recovery.
 for(let seed=0;seed<8;seed++){const s=scenario(seed);
 for(let aim of [-12,-8,-4,0,4,8,12])for(let [cx,cy]of [[0,.8],[-.6,.4],[.6,.4],[0,0]]){
 let shot=simulate(s,{aim,elevation:23,cx,cy,power:.76}),prev=null;
 outcomes.add(shot.kind);
 for(let t=0;t<shot.end.t+1.25;t+=1/120){
  const r=skeleton({s,role:'keeper',active:true,t,age:t+KICK_TIME,shot,id:2,idle:0});behaviors.add(r.decision.type);
  for(let i=0;i<2;i++){const l=r.legs[i];
   assert.ok(Math.abs(dist(l.hip,l.knee)/r.scale-.424)<1e-8,'thigh length');
   assert.ok(Math.abs(dist(l.knee,l.ankle)/r.scale-.427)<1e-8,'shin length');
   assert.ok(dist(l.hip,l.ankle)/r.scale<=.836+1e-8,'knee stays slightly flexed');
   if(prev)assert.ok(dist(prev.legs[i].ankle,l.ankle)<.065,'no foot teleport between samples');
   assert.ok(l.ankle[1]>=.083*r.scale,'no ankle below pitch');
   if(t>shot.end.t+1.14)assert.ok(Math.abs(l.ankle[1]-.084*r.scale)<1e-6,'returns to grounded stance');
   count++;
  }prev=r;
 }
 }}
 assert.ok(count>100000);for(let b of ['jump','highDive','dive','lowDive','step'])assert.ok(behaviors.has(b));assert.ok(outcomes.has('goal')&&outcomes.has('save')&&outcomes.has('wide'));
});

test('extended approach takes two footfall steps before the original ball contact; no foot slides while bearing weight',()=>{
 const phases=[-RUNUP,-.43,-.35,-.25,-.155,-.08,-.015,0,.445,.60],poses=phases.map(t=>kicker(t));
 assert.ok(dist(poses[0].pelvis,poses[7].pelvis)>.85);
 assert.ok(poses[2].legs[0].ankle[1]>.16&&poses[5].legs[1].ankle[1]>.16);
 for(const [i,j,foot]of [[0,1,0],[0,3,1],[4,7,0],[6,7,1]])assert.ok(dist(poses[i].legs[foot].ankle,poses[j].legs[foot].ankle)<.006,'plant must not slide');
 for(let t=-RUNUP;t<1.42;t+=1/240){const r=kicker(t);for(const l of r.legs){assert.ok(Math.abs(dist(l.hip,l.knee)/r.scale-.424)<.0002);assert.ok(Math.abs(dist(l.knee,l.ankle)/r.scale-.427)<.001);assert.ok(l.ankle[1]>.045)}}
});

test('slim kicker shoulders narrow by 18%, arm segment lengths remain anatomically fixed across windup, strike and celebration',()=>{
 let samples=0;
 for(let aim of [-29,0,29])for(let shot of [goal,wall])for(let t=-RUNUP;t<3.2;t+=1/120){
  const r=kicker(t,aim,shot);assert.ok(Math.abs(dist(r.arms[0].shoulder,r.arms[1].shoulder)/r.scale-2*.197*.82)<1e-8);
  for(const a of r.arms){assert.ok(Math.abs(dist(a.shoulder,a.elbow)/r.scale-.307)<1e-8);assert.ok(Math.abs(dist(a.elbow,a.wrist)/r.scale-.283)<1e-8);assert.ok(dist(a.shoulder,a.wrist)/r.scale<=.588+1e-8)}
  samples++;
 }
 assert.ok(samples>2400);assert.equal(KICKER_BUILD.upperArm,.78);
 // Other roles retain the original shoulder joints. Keeper collision model unchanged.
 const k=skeleton({s,role:'keeper'}),d=s.wall[0],w=skeleton({s,role:'wall',def:d,id:d.id});
 for(const r of [k,w])assert.ok(Math.abs(dist(r.arms[0].shoulder,r.arms[1].shoulder)/r.scale-.394)<1e-8);
});

test('run-up keeps carrying the hips through the planted-foot kick rather than pausing for the backswing',()=>{
 // At 240 Hz the actual world-space centre of mass never slows to the old
 // ~0.86 m/s plateau in the final .24s. The shot clock and ball contact stay fixed.
 for(const aim of [-29,-7,0,16,29]){
  const yaw=s.yaw+aim*Math.PI/180,dir=[Math.sin(yaw),0,Math.cos(yaw)],proj=v=>v[0]*dir[0]+v[2]*dir[2];
  let previous=kicker(.36,aim),slow=Infinity,fast=0;
  for(let i=1;i<=58;i++){
   const t=.36+i/240,now=kicker(t,aim),speed=proj(sub(now.pelvis,previous.pelvis))*240;
   slow=Math.min(slow,speed);fast=Math.max(fast,speed);assert.ok(speed>1.62,'continuous final approach at '+t);
   previous=now;
  }
  assert.ok(fast/slow<1.35,'no abrupt braking');
  const plant=kicker(.445,aim).legs[0].ankle;
  for(let i=0;i<=80;i++){const t=.445+i/240,r=kicker(t,aim);assert.ok(dist(r.legs[0].ankle,plant)<1e-8,'support is not sliding')}
  assert.ok(dist(kicker(.6,aim).legs[1].shoe([0,-.042,.175]),[s.bx,R,s.bz])<=R+.005);
  assert.ok(proj(sub(kicker(.72,aim).pelvis,kicker(.60,aim).pelvis))>.16,'hips carry through the strike');
 }
});
