import{KICK_TIME,RUNUP}from'../dist/kinematics.mjs';
import test from'node:test';import assert from'node:assert/strict';
import{scenario,simulate}from'../dist/physics.mjs';import{READ,PUSH,seen,keeperIntent}from'../dist/keeper-brain.mjs';import{skeleton,sub}from'../dist/motion.mjs';
const s={...scenario(0),bx:0,bz:-20,keeperX:0};
const synthetic=(side=1)=>Array.from({length:100},(_,i)=>{let t=i/90;return{t,x:side*(4*t+t*t),y:.113+6*t-4.905*t*t,z:-20+23*t}});
const rig=(s,points,t,end={x:0,y:0,z:0,t:1.5},goal=false)=>skeleton({s,role:'keeper',id:2,t,age:t+KICK_TIME,shot:{points,end,goal},active:true,idle:0});
const near=(a,b,e=.000001)=>assert.ok(Math.abs(a-b)<=e,a+' vs '+b);
test('only observed positions can affect decisions, bones or gaze, even when future ball and outcome disagree',()=>{
 let all=synthetic();for(let t of [.02,.18,.30,.48,.64,.88]){
 const prefix=all.filter(p=>p.t<=t),changed=all.map(p=>p.t<=t?p:{...p,x:-49,y:95,z:60});
 assert.deepEqual(seen(s,all,t),seen(s,prefix,t));assert.deepEqual(keeperIntent(s,all,t),keeperIntent(s,changed,t));assert.deepEqual(keeperIntent(s,all,t),keeperIntent(s,prefix,t));
 const a=rig(s,all,t),b=rig(s,changed,t,{t:1.34,x:17,y:7,z:-7},true);assert.deepEqual(a.pelvis,b.pelvis);assert.deepEqual(a.head([0,.16,.10]),b.head([0,.16,.10]));assert.deepEqual(a.arms,b.arms);
 }});
test('GK looks with head alone while reading, loads the planted leg, then pushes in the observed direction',()=>{
 const right=synthetic(1),left=synthetic(-1),eyes=(r)=>sub(r.head([0,.12,.14]),r.head([0,.12,0]));
 const ar=rig(s,right,READ-.005),al=rig(s,left,READ-.005);assert.equal(ar.decision.phase,'observe');assert.equal(al.decision.dx,0);assert.deepEqual(ar.pelvis,al.pelvis);assert.deepEqual(ar.arms,al.arms);assert.deepEqual(ar.legs[0].ankle,al.legs[0].ankle);
 assert.ok(eyes(ar)[0]>.0035&&eyes(al)[0]<-.0035,'eyes follow ball, not its future sign');assert.equal(keeperIntent(s,right,READ-.001).preload,0);const plant=rig(s,right,PUSH-.03);assert.equal(plant.decision.phase,'plant');assert.equal(plant.decision.dx,0);assert.ok(plant.pelvis[1]<ar.pelvis[1]-.09);
 for(let [p,side]of [[right,1],[left,-1]]){const r=rig(s,p,.75),k=r.decision;assert.ok(k.takeAt>=PUSH);assert.ok(k.dx*side>.15);assert.ok((r.body([0,.53,0])[0]-r.pelvis[0])*side>.15,'chest and hands extend toward same side');assert.ok(r.arms.map(a=>(a.wrist[0]-r.pelvis[0])*side).some(d=>d>.45));}
});
const balls=[['highDive',-4,-.7,-.3,.65,-1,'save'],['lowDive',6,-.7,.15,.65,1,'save'],['jump',0,-.7,-.3,.65,1,'save'],['highDive',-10,-.4,-.3,.58,-1,'goal']];
for(let [type,aim,cx,cy,power,side,out] of balls)test('physical route '+aim+' degrees: '+type+' toward ball, '+out,()=>{
 let s=scenario(0),q=simulate(s,{aim,cx,cy,power}),e=q.end,r=rig(s,q.points,e.t,e,q.goal),k=r.decision;
 assert.equal(q.kind,out);assert.equal(k.type,type);assert.equal(k.sign,side);assert.ok(k.takeAt>=PUSH&&e.t-k.takeAt>.24);assert.ok(k.dx*side>.15);
 let hands=r.arms.map(a=>a.wrist[1]);if(type==='lowDive')assert.ok(Math.max(...hands)<.9);
 if(type==='jump'){assert.ok(Math.max(...hands)>1.75&&r.legs.every(l=>l.ankle[1]>.25));assert.ok(Math.abs(k.dx)<.45)}
 if(type==='highDive'&&out==='save')assert.ok(Math.max(...hands)>1.95);
 if(out==='save'){assert.ok(q.contact.part.startsWith('glove'));assert.ok(e.z<.11,'contact before goal line')}else{near(e.z,.11);assert.ok(e.x<Math.min(...r.arms.map(a=>a.wrist[0]))-.30,'keeper dives to the correct side but cannot reach late');}
});
test('late curve can adjust wrists but cannot reverse a committed airborne keeper or teleport it',()=>{
 const p=synthetic(1),q=p.map(b=>b.t<.48?b:{...b,x:b.x-20*(b.t-.48)**2});
 let last=keeperIntent(s,q,.56-1/120).dx;for(let t=.56;t<.89;t+=1/120){const a=keeperIntent(s,p,t),b=keeperIntent(s,q,t);assert.equal(a.sign,b.sign);near(a.dx,b.dx);assert.ok(b.dx>=last-1e-6&&b.dx-last<.24);last=b.dx}const k=keeperIntent(s,q,.84),untwisted=keeperIntent(s,p,.84);
 assert.ok(Math.abs(k.target.x-untwisted.target.x)>.15);assert.ok(Math.abs(k.dx)<=2.02+1e-9);
});
test('v8 keeper physically saves a previously scoring low drive without reading the kick settings',()=>{
 let s0=scenario(0),k={aim:5,elevation:13,cx:0,cy:.8,power:.88},q=simulate(s0,k);
 assert.equal(q.kind,'save');assert.match(q.contact.part,/glove|forearm/);assert.ok(q.end.z<.11,'contact before goal line');
 // Still reads first, then prepares, then moves. Both phases remain observable.
 assert.equal(keeperIntent(s0,q.points,READ-.01).phase,'observe');
 assert.equal(keeperIntent(s0,q.points,PUSH-.01).phase,'plant');
 assert.equal(keeperIntent(s0,q.points,PUSH-.01).dx,0);
 assert.ok(keeperIntent(s0,q.points,q.end.t).dx>0);
 // A well-placed, dropping shot on the opposite side remains a legitimate goal.
 assert.equal(simulate(s0,{aim:-7,elevation:23,cx:0,cy:.85,power:.64}).kind,'goal');
});
test('fixed mixed-shot benchmark reduces prior v16 goals while preserving a route in every tested layout',()=>{
 // v16 baseline: 389 goals, 773 saves across this exact 10,368-kick grid.
 let goals=0,saves=0;
 for(let seed=0;seed<18;seed++){const s0=scenario(seed);let won=0;
 for(let aim of [-10,-7,-4,-1,2,5,8,11])for(let elevation of [13,19,23,28])for(let [cx,cy] of [[0,0],[0,.8],[.6,.4],[-.6,.4],[.7,-.2],[-.7,-.2]])for(let power of [.64,.76,.88]){
 const q=simulate(s0,{aim,elevation,cx,cy,power});if(q.goal){won++;goals++}if(q.kind==='save')saves++}
 assert.ok(won>=1,'playable seed '+seed);
 }
 assert.ok(goals<=250&&goals>=180,'goal count '+goals);assert.ok(saves>=1000,'save count '+saves);
});

test('v10 quicker read and push reaches two previous v9 scoring routes with actual glove contact',()=>{
 assert.ok(READ<=.16&&PUSH<=.245&&READ>0&&PUSH-READ>=.08);
 for(let [seed,k] of [[0,{aim:5,elevation:13,cx:0,cy:.8,power:.64}],[1,{aim:-4,elevation:13,cx:-.7,cy:-.2,power:.64}]]){
  const s0=scenario(seed),q=simulate(s0,k);assert.equal(q.kind,'save');assert.match(q.contact.part,/glove/);assert.ok(q.end.z<.11,'contact before goal line');
  assert.equal(keeperIntent(s0,q.points,READ-.005).phase,'observe');
  assert.equal(keeperIntent(s0,q.points,PUSH-.005).phase,'plant');
  assert.equal(keeperIntent(s0,q.points,PUSH-.005).dx,0);
  // No changing the tackle after the ball reaches the goal line.
  assert.ok(!q.points.some(p=>p.z>=.11));
 }
});
