import test from 'node:test';import assert from 'node:assert/strict';
import {simulate,scenario,wallRise,rng,R,LOW_BALL} from '../src/physics.mjs';
import {stageScenario} from '../src/stages.mjs';
import {skeleton} from '../src/motion.mjs';
import {KICK_TIME} from '../src/kinematics.mjs';
const along=(s,p)=>(p.x-s.bx)*s.nx+(p.z-s.bz)*s.nz;
const layouts=[...Array.from({length:10},(_,i)=>stageScenario(i)),...Array.from({length:10},(_,i)=>scenario(i))];
const ankles=(s,shot,t)=>s.wall.map(def=>Math.min(...skeleton({s,def,id:def.id,role:'wall',active:true,age:KICK_TIME+t,t,shot}).legs.map(l=>l.ankle[1])));
test('the wall keeps its feet on the ground for a low ball and still jumps for a high one',()=>{
 const s=stageScenario(9),low=simulate(s,{aim:0,elevation:4,cx:0,cy:0,power:.7}),high=simulate(s,{aim:0,elevation:22,cx:0,cy:0,power:.7});
 assert.equal(low.kind,'wall');assert.equal(low.wallStays,true);assert.equal(high.wallStays,false);
 const stand=ankles(s,low,0);
 for(let t=0;t<=1.2;t+=.05)ankles(s,low,t).forEach((y,i)=>assert.ok(Math.abs(y-stand[i])<.002,'feet at '+t));
 ankles(s,high,.4).forEach((y,i)=>assert.ok(Math.abs(y-stand[i]-wallRise(s.wall[i],.4,high))<.002&&y-stand[i]>.4));
});
test('no ball passes under the wall, and the decision always matches its height there',()=>{
 const random=rng(77);let low=0,high=0;
 for(const s of layouts)for(let i=0;i<400;i++){
  const shot=simulate(s,{aim:-15+30*random(),elevation:3+22*random(),cx:-.6+1.2*random(),cy:-.6+1.2*random(),power:.35+.6*random()});
  if(!shot.wallPassed)continue;
  const j=shot.points.findIndex(p=>along(s,p)>=9.15-R*.6);if(j<0)continue;
  const p=shot.points[j],near=s.wall.some(w=>Math.abs((p.x-w.x)*s.rx+(p.z-w.z)*s.rz)<.15);
  if(shot.wallStays){low++;assert.ok(p.y<LOW_BALL+.15);if(near)assert.equal(shot.kind,'wall')}else{high++;assert.ok(p.y>LOW_BALL-.15)}
 }
 assert.ok(low>500&&high>500,low+' '+high);
});
