import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../src/game.mjs';import{simulate}from'../src/physics.mjs';import{good}from'./official-routes.mjs';
import{sub,len}from'../src/motion.mjs';import{championCamera,aftermath}from'../src/scene.mjs';
import{championRig,trophyPoints,trophyFaces,confetti}from'../src/victory.mjs';import{buildFrameMeshes}from'../src/stadium3d.mjs';
const d=(a,b)=>len(sub(a,b));
const kick=(g,k)=>{g.turn(k.aim);g.pitch(k.elevation);g.advance();g.hit(k.cx,k.cy);g.advance();g.power=k.power;g.advance();while(g.phase==='flight')g.tick(.05)};
test('the trophy scene runs only after all ten stages and survives watching an earlier replay',()=>{
 const g=new Game(0);g.beginOfficial();
 for(const k of good){assert.equal(g.champion,false);kick(g,k);assert.ok(g.shot.goal);g.advance();assert.equal(g.champion,false);g.advance()}
 assert.equal(g.phase,'summary');assert.equal(g.champion,true);assert.equal(g.defeated,false);assert.equal(g.championAge,0);g.tick(.05);assert.equal(g.championAge,.05);
 g.modal=true;g.tick(.05);assert.equal(g.championAge,.05);g.modal=false;
 assert.ok(g.replayRecorded(3));assert.equal(g.champion,false);g.advance();assert.equal(g.champion,true);assert.equal(g.championAge,.05);
 g.beginOfficial();assert.equal(g.champion,false);assert.equal(g.championAge,0);
});
test('champion stands on planted feet and lifts the trophy overhead with both hands, limbs never stretch',()=>{
 const start=championRig(0);let prev=start;
 for(let i=1;i<=1800;i++){const t=i/120,r=championRig(t);
  for(let j=0;j<2;j++){const l=r.legs[j],a=r.arms[j];
   assert.ok(d(l.ankle,start.legs[j].ankle)<1e-9);assert.ok(Math.abs(d(l.hip,l.knee)/r.scale-.424)<1e-6);assert.ok(Math.abs(d(l.knee,l.ankle)/r.scale-.427)<1e-6);
   assert.ok(Math.abs(d(a.shoulder,a.elbow)/r.scale-.307)<1e-6);assert.ok(Math.abs(d(a.elbow,a.wrist)/r.scale-.283)<1e-6);
   assert.ok(d(a.wrist,prev.arms[j].wrist)<.03,'smooth lift');assert.ok(d(a.wrist,r.trophy.base)<.17,'hands stay on the base');
  }
  if(t>1.5)assert.ok(r.trophy.base[1]>r.head([0,.27,0])[1],'cup is above the head');prev=r}
});
test('camera makes a full circle with player and trophy in frame on narrow, desktop and landscape pitches',()=>{
 for(const [w,h]of [[320,225],[390,380],[667,185],[1024,630]])for(let t=0;t<28;t+=.2){const r=championRig(t),c=championCamera(r,w,h,t);
  for(const p of [...trophyPoints(r.trophy),r.head([0,.28,0]),...r.arms.map(a=>a.elbow),...r.legs.map(l=>l.shoe([0,-.08,.19]))]){const q=c.p(p);assert.ok(q&&q[0]>=w*.03&&q[0]<=w*.97&&q[1]>=h*.02&&q[1]<=h*.98,JSON.stringify({w,h,t,q}))}}
 const r=championRig(3),a=championCamera(r,800,600,0),b=championCamera(r,800,600,7);assert.ok(d(a.at,b.at)>6.5,'opposite side after half a turn');
});
test('confetti starts empty, fills the air, stays above the turf and is identical for the same time',()=>{
 assert.equal(confetti(0).length,0);assert.ok(confetti(1.5).filter(p=>!p.resting).length>80);
 for(const t of [3,10,60]){const c=confetti(t);assert.ok(c.filter(p=>!p.resting).length>150);assert.ok(new Set(c.map(p=>p.paint)).size>=6);
  for(const p of c){assert.ok(p.center[1]>=.02&&p.center[1]<6);assert.ok(p.points.flat().concat(p.normal).every(Number.isFinite))}}
 assert.ok(confetti(10).some(p=>p.resting));assert.deepEqual(confetti(4.2),confetti(4.2));
});
test('GPU and Canvas geometry both include the trophy and paper',()=>{
 const g=new Game(0);g.beginPractice(9);const s=g.s,shot=simulate(s,good[9]),r=championRig(4),cam=championCamera(r,390,480,4),at=shot.end.t+1.13;
 const build=(rig,age)=>buildFrameMeshes(cam,{s,shot,phase:'summary',champion:true,championAge:age},[{r:rig,variation:0}],aftermath(shot,at),at,true).world;
 const full=build(r,4);for(let i=0;i<full.n*11;i++)assert.ok(Number.isFinite(full.v[i]));const n=full.n,paper=build(r,0).n,plain=build({...r,trophy:null},4).n;
 assert.ok(n>paper+500);assert.ok(paper>plain+300);assert.ok(trophyFaces(r.trophy).length>150);
});
