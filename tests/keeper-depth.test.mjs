import test from'node:test';import assert from'node:assert/strict';
import{scenario,simulate,pointAt,R}from'../dist/physics.mjs';
import{keeperCapsules,capsuleDistance,gloveTip,gloveSize}from'../dist/save.mjs';
import{skeleton,len,sub}from'../dist/motion.mjs';import{KICK_TIME}from'../dist/kinematics.mjs';
// 50 v16 goals on the same 10,368-input grid whose ball overlapped a diving
// keeper limb in X/Y (<=2.5 cm gap) while passing 12–95 cm behind it before scoring.
const cases=[[15,-7,19,-0.6,0.4,0.64],[14,-7,13,0,0,0.76],[5,-4,13,-0.6,0.4,0.88],[12,-1,23,0,0.8,0.64],[6,-4,19,-0.6,0.4,0.64],[7,-1,23,0,0.8,0.64],[12,11,13,0.7,-0.2,0.64],[16,5,23,0,0.8,0.64],[17,5,23,0,0.8,0.64],[2,-1,23,0,0.8,0.76],[5,-4,28,0,0.8,0.64],[5,11,19,0.6,0.4,0.76],[2,-7,13,-0.7,-0.2,0.76],[3,2,23,0,0.8,0.64],[4,-7,13,-0.7,-0.2,0.64],[6,2,19,0,0.8,0.88],[4,-10,19,-0.6,0.4,0.76],[13,8,19,0,0.8,0.88],[1,2,23,0,0.8,0.64],[4,-1,23,0,0.8,0.76],[1,-4,19,-0.6,0.4,0.64],[11,2,23,0,0.8,0.76],[3,-10,13,-0.6,0.4,0.64],[0,11,13,0.7,-0.2,0.64],[12,-4,23,0,0.8,0.64],[1,-10,19,-0.6,0.4,0.64],[3,-10,19,-0.6,0.4,0.64],[10,11,23,0.6,0.4,0.64],[6,2,23,0,0.8,0.64],[5,2,28,0,0.8,0.64],[4,-4,19,-0.6,0.4,0.64],[15,2,19,0.6,0.4,0.64],[2,5,23,0,0.8,0.64],[8,5,13,0.6,0.4,0.76],[10,2,23,0,0.8,0.88],[0,-4,23,0,0.8,0.64],[4,-7,13,-0.7,-0.2,0.76],[2,-4,19,-0.6,0.4,0.64],[7,2,19,0.6,0.4,0.64],[9,-10,23,-0.6,0.4,0.64],[17,11,19,0.6,0.4,0.64],[4,5,23,0,0.8,0.64],[7,-4,23,0,0.8,0.64],[8,11,19,0.6,0.4,0.76],[3,5,23,0,0.8,0.64],[12,-4,19,0,0.8,0.88],[9,-4,28,0,0.8,0.64],[4,11,19,0.6,0.4,0.64],[4,11,13,0.6,0.4,0.64],[4,11,13,0.6,0.4,0.88]];
const rig=(s,shot,t)=>skeleton({s,shot,t,age:KICK_TIME+t,active:true,role:'keeper',id:2});
test('rearward cover fixes 46 of 50 v16 projection-overlap misses, without awarding ghost saves',()=>{
 let saved=0,late=0;
 for(let [seed,aim,elevation,cx,cy,power]of cases){
  const s=scenario(seed),shot=simulate(s,{aim,elevation,cx,cy,power}),e=shot.end;
  if(shot.kind==='save'){
   saved++;if(e.z>-.39)late++;
   assert.ok(e.z<R,'ball not fully across goal line');
   const cap=keeperCapsules(s,shot,e.t).find(x=>x.part===shot.contact.part);
   assert.ok(cap,'contact is a rendered body part');
   assert.ok(Math.abs(capsuleDistance([e.x,e.y,e.z],cap.a,cap.b).d-cap.r-R)<.003,'real 3D contact');
  }else{
   assert.equal(shot.kind,'goal');let clearance=99;
   for(let i=0;i<=270;i++){const t=e.t-i/1800,p=pointAt(shot,t);for(const c of keeperCapsules(s,shot,t))clearance=Math.min(clearance,capsuleDistance([p.x,p.y,p.z],c.a,c.b).d-c.r-R)}
   assert.ok(clearance>.003,'a genuine miss must remain a goal: '+clearance);
  }
 }
 assert.ok(saved>=46,'rearward saves '+saved);assert.ok(late>=6,'several late contacts on goal-line side');
});
test('specific late drive is visibly saved by a recovered glove, while deliberately well-placed drive remains a goal',()=>{
 const s=scenario(0),shot=simulate(s,{aim:-4,elevation:23,cx:0,cy:.8,power:.64}),t=shot.end.t,r=rig(s,shot,t);
 assert.equal(shot.kind,'save');assert.match(shot.contact.part,/glove/);assert.ok(shot.end.z>-.39&&shot.end.z<R);
 assert.ok(r.decision.recoverDepth>.08&&r.decision.handRetraction>.2);
 const i=Number(shot.contact.part.at(-1)),cap=keeperCapsules(s,shot,t).find(c=>c.part===shot.contact.part);
 assert.deepEqual(cap.b,gloveTip(r.arms[i]));assert.equal(cap.r,.046*gloveSize(r.arms[i]));
 for(let at=t-.20;at<t+.85;at+=1/120){const pose=rig(s,shot,at);for(const a of pose.arms){
  assert.ok(Math.abs(len(sub(a.shoulder,a.elbow))/pose.scale-.307)<.0001);
  assert.ok(Math.abs(len(sub(a.elbow,a.wrist))/pose.scale-.283)<.0001);
 }}
 assert.ok(simulate(s,{aim:-7,elevation:23,cx:0,cy:.85,power:.64}).goal);
});
