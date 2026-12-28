import{KICK_TIME,RUNUP}from'../dist/kinematics.mjs';
import test from'node:test';import assert from'node:assert/strict';
import{scenario,simulate,pointAt,R}from'../dist/physics.mjs';import{keeperCapsules,capsuleDistance,sweepBall,gloveTip}from'../dist/save.mjs';import{skeleton,sub,len}from'../dist/motion.mjs';import{aftermath,keeperDisplayTime}from'../dist/scene.mjs';
const reproductions=[[0,2,-.40,.03,.81],[1,-4,.40,-.30,.58],[8,-8,0,-.45,.58],[16,-6,.40,-.20,.73]];
for(let [seed,aim,cx,cy,power]of reproductions)test('replayed v2/v3 contact trajectory versus current visible rig, seed '+seed,()=>{
 let s=scenario(seed),shot=simulate(s,{aim,cx,cy,power}),e=shot.end;
 assert.equal('reachPlan' in shot,false,'forbidden precomputed terminal target');assert.equal(shot.points.at(-1),e);assert.deepEqual(shot,simulate(s,{aim,cx,cy,power}));
 if([0,1].includes(seed)){
  assert.equal(shot.kind,'save');assert.equal(shot.goal,false);assert.ok(e.z<.11);assert.ok(shot.contact.part);
  let c=keeperCapsules(s,shot,e.t).find(c=>c.part===shot.contact.part),d=capsuleDistance([e.x,e.y,e.z],c.a,c.b);
  assert.ok(Math.abs(d.d-c.r-R)<.002);assert.ok(Math.abs(len(sub([e.x,e.y,e.z],shot.contact.point))-R)<.002);assert.ok(!shot.points.some(p=>p.z>=R));
 }else{
  assert.equal(shot.kind,'goal');assert.ok(e.z>=R-1e-8);
  // No longer prescient: these same shots are real goals only if every limb actually misses.
  let min=100;for(let i=0;i<=230;i++){let t=e.t-i/1000,p=pointAt(shot,t);for(let c of keeperCapsules(s,shot,t))
   min=Math.min(min,capsuleDistance([p.x,p.y,p.z],c.a,c.b).d-c.r-R)}
  assert.ok(min>(seed===16?.005:.02),'true 3D gap throughout keeper/line crossing: '+min);
 }
});
test('positive control: shot cleanly beyond keeper still crosses completely and scores',()=>{
 const s=scenario(0),shot=simulate(s,{aim:-7,elevation:23,cx:0,cy:.85,power:.64});assert.equal(shot.kind,'goal');assert.ok(shot.end.z>=R-.000001);assert.equal(shot.contact,undefined);
 let min=100;for(let t=shot.end.t-.065;t<=shot.end.t;t+=1/900){const p=pointAt(shot,t);for(let c of keeperCapsules(s,shot,t))min=Math.min(min,capsuleDistance([p.x,p.y,p.z],c.a,c.b).d-c.r-R)}assert.ok(min>.030,'expect at least three centimetres air between modeled glove and ball');
});
test('moving glove crossing entirely between frames counts only while the ball has not already scored',()=>{
 const a={part:'glove0',a:[-.6,0,0],b:[-.6,.1,0],r:.045},b={...a,a:[.6,0,0],b:[.6,.1,0]},p=[0,.04,-.25],q=[0,.04,.25];
 assert.ok(capsuleDistance(p,a.a,a.b).d>R+a.r&&capsuleDistance(q,b.a,b.b).d>R+a.r);
 const hit=sweepBall(p,q,a,b);assert.ok(hit.u>.33&&hit.u<.5);
 assert.equal(sweepBall(p,q,a,b,hit.u-.02),null,'goal/frame before contact wins');assert.ok(sweepBall(p,q,a,b,hit.u+.02),'contact before goal wins');
 assert.equal(sweepBall([0,.5,-.25],[0,.5,.25],a,b),null,'equal XZ but different height is not a save');
});
test('sphere radius includes the glove edge, but a real gap and projection-only overlap do not qualify',()=>{
 const c={part:'glove0',a:[0,0,0],b:[0,.1,0],r:.045};
 assert.ok(sweepBall([.154,.05,-.5],[.154,.05,.5],c,c));
 assert.equal(sweepBall([.160,.05,-.5],[.160,.05,.5],c,c),null);
 assert.equal(sweepBall([0,.05,-.9],[0,.05,-.2],c,c),null);
});
test('visible ball and keeper freeze simultaneously at contact, then the parry goes back onto the pitch',()=>{
 const s=scenario(0),shot=simulate(s,{aim:2,cx:-.4,cy:.03,power:.81}),e=shot.end,position=[e.x,e.y,e.z];
 for(let t of [e.t,e.t+.026,e.t+.065]){let p=aftermath(shot,t);assert.deepEqual([p.x,p.y,p.z],position);assert.equal(keeperDisplayTime(shot,t),e.t)}
 assert.ok(keeperDisplayTime(shot,e.t+.2)>e.t);assert.ok(aftermath(shot,e.t+.3).z<e.z-.4);assert.ok(aftermath(shot,e.t+.9).z<-.9);
 // Geometric overlay verifies the very same glove vertices used to draw the animated model.
 const r=skeleton({s,role:'keeper',id:2,active:true,t:e.t,age:e.t+KICK_TIME,shot});const cap=keeperCapsules(s,shot,e.t).find(c=>c.part===shot.contact.part);assert.deepEqual(cap.b,gloveTip(r.arms[Number(cap.part.at(-1))]));
});
