import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../dist/game.mjs';import{scenario,simulate,R}from'../dist/physics.mjs';
import{celebrationRig,sub,len}from'../dist/motion.mjs';import{celebrationCamera}from'../dist/scene.mjs';
import{buildFrameMeshes}from'../dist/stadium3d.mjs';
const rig=(s,t)=>celebrationRig(s,t),dist=(a,b)=>len(sub(a,b));
const tick=(g,phase)=>{for(let i=0;i<6000&&g.phase!==phase;i++)g.tick(1/120);assert.equal(g.phase,phase)};
const kick=(good=true)=>{let g=new Game(0);g.start();if(good){g.turn(-7);g.pitch(23)}g.advance();g.hit(0,good?.85:-.2);g.advance();g.power=good?.64:.73;g.advance();assert.equal(g.shot.goal,good);return g};
test('only after the final replay does the victory run start; controls, replay again and skip remain immediate',()=>{
 const g=kick(),shot=g.shot;tick(g,'replay');assert.equal(g.celebrationAge,0);assert.equal(g.goals,1);
 for(let i=0;i<2;i++){assert.equal(g.replayIndex,i);while(g.phase==='replay'&&g.replayIndex===i)g.tick(1/120);assert.equal(g.celebrationAge,0)}
 tick(g,'result');assert.equal(g.celebrationAge,0);g.tick(.05);assert.equal(g.celebrationAge,.05);
 for(let i=0;i<120;i++)g.tick(.05);assert.ok(g.celebrationAge>6);assert.equal(g.shot,shot);assert.equal(g.goals,1);
 g.modal=true;let before=g.celebrationAge;g.tick(.05);assert.equal(g.celebrationAge,before);g.modal=false;
 assert.ok(g.replayAgain());assert.equal(g.celebrationAge,0);assert.equal(g.replayIndex,0);g.advance();assert.equal(g.phase,'result');g.tick(.05);assert.equal(g.celebrationAge,.05);assert.equal(g.goals,1);
 g.advance();assert.equal(g.phase,'aim');assert.equal(g.celebrationAge,0);assert.equal(g.round,2);
 const miss=kick(false);tick(miss,'result');miss.tick(.05);assert.equal(miss.celebrationAge,0);assert.equal(miss.replayAgain(),false);
});
test('victory lap translates and turns, feet really plant, legs and arms keep constant length',()=>{
 const s=scenario(0),start=rig(s,0);let previous=start,travel=0,raised=0,stance=0,steps=new Set(),air=0,airHeight=0,groundHeight=0,ground=0,heelLift=0;
 for(let i=1;i<1600;i++){const r=rig(s,i/120);travel+=dist(previous.pelvis,r.pelvis);if(r.legs.every(l=>!l.planted)){air++;airHeight+=r.pelvis[1]}else{ground++;groundHeight+=r.pelvis[1]}assert.ok(dist(previous.pelvis,r.pelvis)<.045);assert.ok(Math.abs(r.pelvis[0])<24&&r.pelvis[2]<-12&&r.pelvis[2]>-45);
 for(let j=0;j<2;j++){const l=r.legs[j],old=previous.legs[j],a=r.arms[j];steps.add(l.planted);assert.ok(Math.abs(dist(l.hip,l.knee)/r.scale-.424)<1e-8);assert.ok(Math.abs(dist(l.knee,l.ankle)/r.scale-.427)<1e-8);assert.ok(Math.abs(dist(a.shoulder,a.elbow)/r.scale-.307)<1e-8);assert.ok(Math.abs(dist(a.elbow,a.wrist)/r.scale-.283)<1e-8);
  if(l.planted){assert.ok(dist(l.shoe(l.toeLocal),l.support)<1e-8,'toe remains on the turf during push-off');if(l.ankle[1]>.11)heelLift++;if(old.planted){assert.ok(dist(l.support,old.support)<1e-8);stance++}}if(a.wrist[1]>r.head([0,.12,0])[1])raised++;
 }previous=r;
 }assert.ok(travel>40&&raised>200&&stance>500&&steps.size===2);
 assert.ok(air/1599>.28&&air/1599<.32,'quick footfalls with a real aerial phase');assert.ok(airHeight/air>groundHeight/ground+.035,'pelvis rises during flight rather than stance');assert.ok(heelLift>100,'heels push off around a stable toe');
});
test('celebration tracking camera frames the full running athlete on 72 layouts and four aspect ratios',()=>{
 for(let seed=0;seed<72;seed++)for(let t=0;t<12;t+=.37){const r=rig(scenario(seed),t);
  for(let [w,h] of [[320,250],[390,480],[667,185],[1024,600]]){const c=celebrationCamera(r,w,h,t);for(let p of [r.head([0,.28,0]),r.pelvis,...r.arms.map(a=>a.wrist),...r.legs.map(l=>l.shoe([0,-.08,.19]))]){const q=c.p(p);assert.ok(q&&q[0]>=w*.035&&q[0]<=w*.965&&q[1]>=h*.035&&q[1]<=h*.965)}assert.ok(c.focal/c.p(r.pelvis)[2]>.18*Math.min(w,h))}
 }
});
test('the GPU frame is the animated player, with valid geometry at different victory times',()=>{
 const s=scenario(0),shot=simulate(s,{aim:-7,elevation:23,cx:0,cy:.85,power:.64}),state={s,shot,phase:'result',aim:-7};
 for(const t of [0,1.2,3.8,6.5]){const r=rig(s,t),cam=celebrationCamera(r,390,480,t),{world,shadows,transparent}=buildFrameMeshes(cam,state,[{r,variation:0}],shot.end,shot.end.t+1,true);
 assert.ok(world.n>1000&&shadows.n>20&&transparent.n>50);for(let i=0;i<world.n*11;i++)assert.ok(Number.isFinite(world.v[i]));
 }
});
