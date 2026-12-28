import test from'node:test';import assert from'node:assert/strict';
import{Game}from'../dist/game.mjs';import{scenario,simulate}from'../dist/physics.mjs';
import{defeatRig,sub,add,mul,len,norm}from'../dist/motion.mjs';
import{defeatCamera,aftermath}from'../dist/scene.mjs';
import{buildFrameMeshes}from'../dist/stadium3d.mjs';
const d=(a,b)=>len(sub(a,b));
const kick=(g,good=false)=>{g.turn(good?-7:0);g.pitch(good?23:3);g.advance();g.hit(0,good?.85:0);g.advance();g.power=good?.64:.1;g.advance();while(g.phase==='flight')g.tick(.05);assert.equal(g.shot.goal,good);return g.shot};
test('only a third official miss starts defeat orbit, then restarting clears its state',()=>{
 const g=new Game(0);g.beginOfficial();
 for(let i=0;i<3;i++){kick(g);assert.equal(g.defeated,i===2);if(i<2){assert.equal(g.phase,'result');g.tick(.05);assert.equal(g.defeatAge,0);g.advance()}}
 assert.equal(g.phase,'summary');assert.equal(g.shots,3);assert.equal(g.defeatAge,0);g.tick(.05);assert.equal(g.defeatAge,.05);
 g.modal=true;g.tick(.05);assert.equal(g.defeatAge,.05);g.modal=false;g.beginOfficial();assert.equal(g.defeated,false);assert.equal(g.defeatAge,0);assert.equal(g.remaining,3);
 g.beginPractice(0);for(let i=0;i<4;i++){kick(g);assert.equal(g.defeated,false);g.advance()}assert.equal(g.defeatAge,0)
});
test('prior goal replay preserves the failure scene and its score, with no game-over during replay',()=>{
 const g=new Game(0);g.beginOfficial();kick(g,true);g.advance();g.advance();
 for(let i=0;i<3;i++){kick(g);if(i<2)g.advance()}g.tick(.05);assert.equal(g.defeated,true);assert.equal(g.shots,4);assert.equal(g.round,2);
 assert.ok(g.replayRecorded(0));assert.equal(g.defeated,false);g.tick(.05);g.advance();assert.equal(g.phase,'summary');assert.equal(g.defeated,true);assert.equal(g.defeatAge,.05);assert.equal(g.round,2);assert.equal(g.shots,4);
});
test('dejected player plants both boots, bends forward, looks down and holds both hands on the knees without stretching',()=>{
 const s=scenario(0),start=defeatRig(s,0,0);let prev=start;
 for(let i=1;i<=1440;i++){
  const t=i/120,r=defeatRig(s,t,0);
  for(let j=0;j<2;j++){const l=r.legs[j],a=r.arms[j];
   assert.ok(d(l.ankle,start.legs[j].ankle)<1e-9);
   assert.ok(Math.abs(d(l.hip,l.knee)/r.scale-.424)<1e-8);
   assert.ok(Math.abs(d(l.knee,l.ankle)/r.scale-.427)<1e-8);
   assert.ok(Math.abs(d(a.shoulder,a.elbow)/r.scale-.307)<1e-8);
   assert.ok(Math.abs(d(a.elbow,a.wrist)/r.scale-.283)<1e-8);
   assert.ok(d(a.wrist,prev.arms[j].wrist)<.025);
   if(t>.70){const palm=add(a.wrist,mul(norm(sub(a.wrist,a.elbow)),.06));assert.ok(d(palm,l.knee)<.083,'hand rests at knee surface');assert.ok(a.wrist[1]>l.knee[1])}
  }
  if(t>.70){assert.ok(r.pelvis[1]<start.pelvis[1]-.045);assert.ok(r.head([0,.15,.12])[1]<r.head([0,.15,0])[1]-.08,'face is lowered toward the turf');assert.ok(r.head([0,.24,0])[1]<start.head([0,.24,0])[1]-.35)}
  prev=r;
 }
});
test('camera circles fully with the bowed athlete framed on narrow, desktop and landscape courts',()=>{
 for(let seed=0;seed<72;seed+=3){const s=scenario(seed);for(let t=0;t<15;t+=.45){const r=defeatRig(s,t,-7);
   for(const [w,h]of [[320,225],[390,380],[667,185],[1024,630]]){const cam=defeatCamera(r,w,h,t);
    for(const p of [r.head([0,.28,0]),r.pelvis,...r.arms.map(a=>a.wrist),...r.legs.map(l=>l.shoe([0,-.08,.19]))]){
     const q=cam.p(p);assert.ok(q&&q[0]>=w*.04&&q[0]<=w*.96&&q[1]>=h*.04&&q[1]<=h*.96,'full body in frame')
    }
   }
 }}
 const s=scenario(0),r=defeatRig(s,1),a=defeatCamera(r,800,600,0),b=defeatCamera(r,800,600,7.5),c=defeatCamera(r,800,600,15);
 assert.ok(d(a.at,b.at)>6);assert.ok(d(a.at,c.at)<1e-8)
});
test('GPU meshes draw the same kneeling-hands defeat rig from multiple angles',()=>{
 const s=scenario(0),shot=simulate(s,{aim:0,elevation:3,cx:0,cy:0,power:.1}),state={s,shot,phase:'summary',aim:0,defeated:true};
 for(let t of [0,1,4,8,12]){const r=defeatRig(s,t),cam=defeatCamera(r,390,480,t),at=shot.end.t+1.13,{world,shadows,transparent}=buildFrameMeshes(cam,state,[{r,variation:0}],aftermath(shot,at),at,true);
 assert.ok(world.n>1000&&shadows.n>20&&transparent.n>50);for(let i=0;i<world.n*11;i++)assert.ok(Number.isFinite(world.v[i]));}
});
