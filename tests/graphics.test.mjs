import test from 'node:test';import assert from 'node:assert/strict';
import{stadium,buildFrameMeshes,Mesh}from'../dist/stadium3d.mjs';
import{shotCamera,replayCamera,aftermath}from'../dist/scene.mjs';
import{skeleton,sub,len}from'../dist/motion.mjs';
import{torsoTransform,paintAthlete}from'../dist/athlete.mjs';import{scenario,simulate,pointAt,R}from'../dist/physics.mjs';
import{KICK_TIME}from'../dist/kinematics.mjs';
function check(m){
 assert.ok(m.n>0&&m.ni>0);assert.equal(m.ni%3,0);
 for(let i=0;i<m.n*11;i++)assert.ok(Number.isFinite(m.v[i]),'every vertex attribute is finite');
 for(let i=0;i<m.ni;i++)assert.ok(m.i[i]<m.n,'index within vertex range');
 for(let i=0;i<m.n;i++){const j=i*11,n=Math.hypot(m.v[j+3],m.v[j+4],m.v[j+5]);assert.ok(n>.90&&n<1.10,'unit normal');for(let k=6;k<10;k++)assert.ok(m.v[j+k]>=0&&m.v[j+k]<=1,'color and alpha range');}
}
test('GPU stadium contains turf, full stand geometry, chalk markings and emissive light banks with valid normals',()=>{
 const m=stadium();check(m);let xs=[],zs=[],kinds=new Set();for(let i=0;i<m.n;i++){xs.push(m.v[i*11]);zs.push(m.v[i*11+2]);kinds.add(m.v[i*11+10]);}
 assert.ok(Math.min(...xs)<-48&&Math.max(...xs)>48);assert.ok(Math.min(...zs)<-80&&Math.max(...zs)>17);for(let k of [0,1,4,5])assert.ok(kinds.has(k));
});
test('actual GPU frame meshes contain anatomical, spinning ball and dynamic net surfaces at three replay angles',()=>{
 const s=scenario(0),shot=simulate(s,{aim:-7,elevation:23,cx:0,cy:.80,power:.64});assert.ok(shot.goal);
 for(let i=0;i<3;i++)for(let t of [-KICK_TIME,-.50,0,.40,shot.end.t+.10]){
  const age=t+KICK_TIME,state={s,shot,aim:-7,phase:'replay'},shared={s,shot,aim:-7,t:Math.max(t,0),age,active:true};const b=t>shot.end.t?aftermath(shot,t):pointAt(shot,t);
  const cam=replayCamera(s,shot,390,480,i,age,-7),actors=s.wall.map(d=>({r:skeleton({...shared,role:'wall',def:d,id:d.id}),variation:d.skin}));actors.push({r:skeleton({...shared,role:'keeper',id:2}),variation:2},{r:skeleton({...shared,role:'kicker'}),variation:0});
  const {world,shadows,transparent}=buildFrameMeshes(cam,state,actors,b,Math.max(0,t),true);
  check(world);check(shadows);check(transparent);
  let nBall=0;for(let k=0;k<world.n;k++)if(world.v[k*11+10]===8){nBall++;assert.ok(Math.abs(Math.hypot(world.v[k*11]-b.x,world.v[k*11+1]-b.y,world.v[k*11+2]-b.z)-R)<.00001,'sphere matches simulated radius')}
  assert.ok(nBall>1000);assert.ok(shadows.n>24);assert.ok(transparent.n>100);
 }
});

test('kicker-only torso transform scales width and depth while retaining stature, other kits unchanged',()=>{
 const s=scenario(0),d=s.wall[0],rigs=[skeleton({s,role:'kicker'}),skeleton({s,role:'wall',def:d,id:d.id}),skeleton({s,role:'keeper'})];
 for(const r of rigs){const b=torsoTransform(r),dist=(v,w)=>len(sub(v,w))/r.scale,lean=r.role==='kicker';
  assert.ok(Math.abs(dist(b([-.232,.472,0]),b([.232,.472,0]))-.464*(lean?.82:1))<1e-9);
  assert.ok(Math.abs(dist(b([0,.319,-.151]),b([0,.319,.151]))-.302*(lean?.89:1))<1e-9);
  assert.ok(Math.abs(dist(b([0,.541,0]),b([0,0,0]))-.541)<1e-9)
 }
});

test('rendered kicker leg cross sections are slimmer while defenders and keeper retain their physical proportions',()=>{
 const s=scenario(0),d=s.wall[0],cam={p:()=>[100,100,2],focal:240,w:400,h:400,at:[0,1.5,-25]};
 for(const rig of [skeleton({s,role:'kicker'}),skeleton({s,role:'wall',def:d,id:d.id}),skeleton({s,role:'keeper'})]){
  const calls=[],mesh={bone(a,b,rows){calls.push({a,b,rows});return p=>p},surface(){},line(){},patch(){},finish(){}};
  paintAthlete(cam,null,rig,0,mesh);
  const l=rig.legs[0],thigh=calls.filter(e=>e.a===l.hip&&e.b===l.knee),calf=calls.find(e=>e.a===l.knee&&e.b===l.ankle),k=rig.role==='kicker';
  assert.equal(thigh.length,2);
  assert.ok(Math.abs(thigh[0].rows[0][1]-.10*(k?.84:1))<1e-10);
  assert.ok(Math.abs(thigh[1].rows[1][1]-.125*(k?.85:1))<1e-10);
  assert.ok(Math.abs(calf.rows[3][2]-.086*(k?.85:1))<1e-10);
 }
});
