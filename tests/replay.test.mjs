import{KICK_TIME,RUNUP}from'../dist/kinematics.mjs';
import test from'node:test';import assert from'node:assert/strict';
import{Game,REPLAY_SPEED,REPLAY_ANGLES}from'../dist/game.mjs';import{scenario,simulate,pointAt,R,W,H}from'../dist/physics.mjs';
import{replayCamera,shotCamera,aftermath}from'../dist/scene.mjs';import{netHit,netDeflect,netBall}from'../dist/goal-net.mjs';import{skeleton}from'../dist/motion.mjs';
function kick(goal=true){let g=new Game(0);g.start();g.turn(goal?6:0);g.advance();g.hit(goal?-.4:0,-.2);g.advance();g.power=.73;g.advance();assert.equal(g.shot.goal,goal);return g}
function tickUntil(g,target){for(let i=0;i<4000&&g.phase!==target;i++)g.tick(1/120);assert.equal(g.phase,target)}
test('goal shows live impact and reaction, then starts a slower replay of the same kick without resimulation or double scoring',()=>{
 const g=kick(),shot=g.shot,s=g.s,k=g.kick,points=shot.points,goalKind=shot.kind;
 while(g.age<KICK_TIME+shot.end.t+.75)g.tick(1/120);assert.equal(g.phase,'flight');assert.equal(g.goals,0);
 tickUntil(g,'replay');assert.equal(g.goals,1);assert.equal(g.replayAge,0);let liveAge=g.age;g.tick(.05);assert.equal(g.displayAge,.05*REPLAY_SPEED);assert.equal(g.age,liveAge);
 assert.equal(g.shot,shot);assert.equal(g.shot.points,points);assert.equal(g.s,s);assert.equal(g.kick,k);assert.equal(g.shot.kind,goalKind);
 let age=g.displayAge;g.modal=true;g.tick(.06);assert.equal(g.displayAge,age);assert.equal(g.advance(),false);g.modal=false;g.turn(-10);g.hit(.9,.9);assert.equal(g.aim,k.aim);assert.equal(g.cx,k.cx);
 tickUntil(g,'result');assert.equal(g.goals,1);assert.equal(g.shot,shot);g.tick(1);assert.equal(g.goals,1);g.advance();assert.equal(g.phase,'aim');assert.equal(g.goals,1);assert.equal(g.round,2);assert.notEqual(g.s,s);assert.equal(g.prev,null);
});
test('replay skip proceeds to result only; a non-goal never enters replay',()=>{
 const g=kick();tickUntil(g,'replay');g.tick(.04);assert.equal(g.advance(),true);assert.equal(g.phase,'result');assert.equal(g.goals,1);assert.equal(g.round,1);g.advance();assert.equal(g.round,2);
 const bad=kick(false),s=bad.s,shot=bad.shot;tickUntil(bad,'result');assert.equal(bad.replayAge,0);assert.equal(bad.goals,0);bad.advance();assert.equal(bad.s,s);assert.equal(bad.prev.shot,shot);assert.equal(bad.tries,2);
});
test('goal-close camera remains behind the net and shows the ball, keeper and net contact at each replay phase',()=>{
 for(let seed=0;seed<72;seed++){const s=scenario(seed),shot=scoringShot(s);assert.ok(shot);
  for(const [w,h] of [[320,310],[390,480],[390,650],[667,185],[1024,600]]){
   for(const age of [0,KICK_TIME,KICK_TIME+shot.end.t*.5,KICK_TIME+shot.end.t,KICK_TIME+netHit(shot).time+.10,KICK_TIME+shot.end.t+.85]){
    const t=Math.max(0,age-KICK_TIME),c=replayCamera(s,shot,w,h,0,age),normal=shotCamera(s,shot,'flight',w,h,1);
    assert.ok(c.at[2]>1.54&&c.f[2]<-.65&&normal.f[2]>0);
    const rig=skeleton({s,shot,role:'keeper',id:2,t,age,active:true});
    for(const p of [...rigPoints(rig),ballAt(shot,t)])onScreen(c,p,{seed,age});
    assert.ok(c.focal/c.p(rig.pelvis)[2]>Math.min(w,h)*.095,'keeper should be visibly large');
   }
  }
 }
});
test('same scoring trajectory crosses first, then touches the correct net panel and produces a local damped wave; ball and mesh stay at that location',()=>{
 const s=scenario(0),shot=simulate(s,{aim:6,cx:-.4,cy:-.2,power:.73}),e=shot.end,hit=netHit(shot);
 assert.ok(shot.goal&&hit.time>=e.t);assert.deepEqual(aftermath(shot,e.t),{x:e.x,y:e.y,z:e.z});
 const p=netBall(shot,hit.time);assert.ok(Math.hypot(p.x-hit.pos[0],p.y-hit.pos[1],p.z-hit.pos[2])<1e-7);
 let surface=hit.pos.map((v,i)=>v+hit.normal[i]*R),front=[surface[0],surface[1],0],other=[-Math.sign(surface[0])*(W/2),.4,1.54];
 assert.deepEqual(netDeflect(shot,hit.time-.001)(surface),surface);assert.deepEqual(netDeflect(shot,hit.time+.067)(front),front);
 let moved=netDeflect(shot,hit.time+.067)(surface);assert.ok(Math.hypot(...moved.map((v,i)=>v-surface[i]))>.05);
 assert.ok(Math.hypot(...netDeflect(shot,hit.time+.067)(other).map((v,i)=>v-other[i]))<.01);
 assert.deepEqual(netDeflect(shot,hit.time+1.1)(surface),surface);
 for(let t=hit.time;t<=hit.time+1.13;t+=.01){let b=netBall(shot,t);assert.ok(b.z>=R&&b.z<=1.70&&Math.abs(b.x)<=W/2+.20&&b.y>=R&&b.y<=H+.20)}
});

test('three replays play in order, use the same shot, and can be watched repeatedly without scoring twice',()=>{
 const g=kick(),s=g.s,shot=g.shot,k=g.kick;tickUntil(g,'replay');
 for(let pass=0;pass<3;pass++){let angles=[],last=-1;for(let i=0;i<4000&&g.phase==='replay';i++){
  if(g.replayIndex!==last){angles.push(REPLAY_ANGLES[g.replayIndex].id);last=g.replayIndex;assert.equal(g.replayAge,0)}
  assert.equal(g.goals,1);assert.equal(g.shot,shot);assert.equal(g.s,s);assert.equal(g.kick,k);g.tick(1/120);
 }assert.deepEqual(angles,['goal','kicker','side']);assert.equal(g.phase,'result');assert.equal(g.round,1);
 if(pass<2){assert.ok(g.replayAgain());assert.equal(g.replayIndex,0);assert.equal(g.displayAge,0)}
 }
 g.advance();assert.equal(g.round,2);assert.equal(g.goals,1);assert.equal(g.replayAgain(),false);
});
test('skip one angle, skip all, and rerun after skipping; misses never offer replay',()=>{
 const g=kick();tickUntil(g,'replay');g.tick(.04);assert.ok(g.nextReplayAngle());assert.equal(g.replayIndex,1);assert.equal(g.replayAge,0);
 g.modal=true;assert.equal(g.nextReplayAngle(),false);g.modal=false;assert.ok(g.nextReplayAngle());assert.equal(g.replayIndex,2);
 assert.ok(g.advance());assert.equal(g.phase,'result');assert.ok(g.replayAgain());assert.equal(g.replayIndex,0);
 assert.ok(g.advance());assert.equal(g.goals,1);assert.equal(g.round,1);assert.equal(g.phase,'result');assert.ok(g.replayAgain());g.advance();g.advance();assert.equal(g.round,2);
 const miss=kick(false);tickUntil(miss,'result');assert.equal(miss.replayAgain(),false);
});
function scoringShot(s){
 if(scoringShots.has(s.seed))return scoringShots.get(s.seed);
 let shot;
 outer:for(let aim of [-7,7,-10,10,-5,5,-8,8,-12,12,-3,3,-9,9,-11,11,-6,6,-4,4,-2,2,0])for(let elevation of [23,19,21,25,17,27,13,28,15,30])for(let [cx,cy] of [[0,.85],[0,.7],[.6,.4],[-.6,.4],[.7,-.2],[-.7,-.2],[0,0],[0,1],[.6,.7],[-.6,.7]])for(let power of [.64,.72,.8,.88,.58,.68,.76]){let q=simulate(s,{aim,elevation,cx,cy,power});if(q.goal){shot=q;shot.testAim=aim;break outer}}
 assert.ok(shot);scoringShots.set(s.seed,shot);return shot;
}
const scoringShots=new Map();
function ballAt(shot,t){const p=t>shot.end.t?aftermath(shot,t):pointAt(shot,t);return[p.x,p.y,p.z]}
function rigPoints(r){return[r.head([0,.28,0]),r.pelvis,...r.arms.map(a=>a.wrist),...r.legs.map(l=>l.shoe([0,-.08,.19]))]}
function onScreen(c,p,extra){const v=c.p(p);assert.ok(v&&v[0]>=.025*c.w&&v[0]<=.975*c.w&&v[1]>=.025*c.h&&v[1]<=.975*c.h,JSON.stringify({...extra,w:c.w,h:c.h,p,v}))}
test('three close replay cameras follow the original ball and frame nearby athletes across 72 layouts and four aspect ratios',()=>{
 for(let seed=0;seed<72;seed++){const s=scenario(seed),shot=scoringShot(s),aim=shot.testAim;
  for(const [w,h]of [[320,250],[390,480],[667,185],[1024,600]]){
   for(const t of [-KICK_TIME,-.78,-.6,-.2,0,.04,.12,.22,shot.end.t*.4,shot.end.t*.7,shot.end.t*.93,shot.end.t,shot.end.t+.3,shot.end.t+.85]){
    const age=t+KICK_TIME,b=ballAt(shot,Math.max(0,t)),cams=[0,1,2].map(i=>replayCamera(s,shot,w,h,i,age,aim));
    assert.ok(cams[0].f[2]<-.65&&(cams[1].f[0]*s.nx+cams[1].f[2]*s.nz)>.15&&Math.abs(cams[2].f[0])>.65,JSON.stringify({seed,t,f:cams.map(c=>c.f)}));
    for(let i=0;i<3;i++){const c=cams[i];onScreen(c,b,{seed,t,i});if(i>0){
      assert.ok(R*c.focal/c.p(b)[2]>=Math.min(w,h)*.009,JSON.stringify({seed,t,i,w,h})); // visible ball, not a tiny distant pixel
      if(t<=.035){const rig=skeleton({s,shot,role:'kicker',t:Math.max(t,0),age,active:true,aim});for(const p of rigPoints(rig))onScreen(c,p,{seed,t,i,role:'kicker'});}
      if(t>=shot.end.t){const rig=skeleton({s,shot,role:'keeper',id:2,t,age,active:true});for(const p of rigPoints(rig))onScreen(c,p,{seed,t,i,role:'keeper'});}
    }}
   }
   for(let i of [1,2]){const a=replayCamera(s,shot,w,h,i,0,aim),b=replayCamera(s,shot,w,h,i,KICK_TIME+shot.end.t,aim);assert.ok(Math.hypot(...b.at.map((x,j)=>x-a.at[j]))>14,'tracking camera must move along the play');}
  }
 }
});
