import test from 'node:test';import assert from 'node:assert/strict';
import {Game,OFFICIAL_STAGES,stageScenario} from '../src/game.mjs';
import {simulate,scenario,rng} from '../src/physics.mjs';
const good=[
 [-7,23,0,.85,.64],[-11.5,12.5,-.9,-.1,.69],[8,13,.9,-.1,.62],[-3.5,23,-.8,.4,.5],[7.5,9,.9,.1,.8],
 [-6.5,22,-.8,.2,.45],[2.5,23,.9,.2,.47],[2.5,23,.9,.2,.47],[2,27,-.5,.8,.55],[-5,8.5,-.8,.5,.54]
].map(([aim,elevation,cx,cy,power])=>({aim,elevation,cx,cy,power}));
const bad={aim:0,elevation:3,cx:0,cy:0,power:.1};
function kick(g,k){assert.equal(g.phase,'aim');g.turn(k.aim);g.pitch(k.elevation);g.advance();g.hit(k.cx,k.cy);g.advance();g.power=k.power;g.advance();while(g.phase==='flight')g.tick(.06);return g.shot}
test('official fixed layouts across sessions; difficulty progression and generous real scoring routes',()=>{
 const g=new Game(680),h=new Game(9612);g.beginOfficial();h.beginOfficial();assert.deepEqual(g.s,h.s);
 assert.equal(OFFICIAL_STAGES.length,10);assert.equal(new Set(OFFICIAL_STAGES.map((_,i)=>stageScenario(i).seed)).size,10,'background cache keys differ');
 for(let i=0;i<10;i++){const s=stageScenario(i);for(const d of [-.025,0,.025])assert.ok(simulate(s,{...good[i],power:good[i].power+d}).goal,'stage '+(i+1)+' power '+d)}
});
test('each stage tightens the visible setup: angle, wall size and height; ball stays outside the penalty area',()=>{
 const mean=a=>a.reduce((x,y)=>x+y)/a.length;let old=null;
 for(let i=0;i<10;i++){const s=stageScenario(i),v={angle:Math.abs(OFFICIAL_STAGES[i].angle),wall:s.wall.length,height:mean(s.wall.map(w=>w.h)),jump:OFFICIAL_STAGES[i].jump};
  assert.ok(-s.bz>16.5&&Math.abs(s.distance-OFFICIAL_STAGES[i].distance)<1e-9,'stage '+(i+1)+' ball position');
  for(const w of s.wall)assert.ok(Math.abs((w.x-s.bx)*s.nx+(w.z-s.bz)*s.nz-9.15)<1e-9,'wall distance');
  if(old)for(const k of Object.keys(v))assert.ok(v[k]>=old[k],'stage '+(i+1)+' '+k);old=v}
 assert.equal(stageScenario(8).wall.length,6);assert.equal(stageScenario(9).wall.length,7);
});
test('the same broad set of kicks scores less often as the match goes on, with a clear step at stages 9 and 10',()=>{
 const random=rng(20261228),kicks=Array.from({length:6000},()=>{const t=random()*2*Math.PI,q=Math.sqrt(random())*.95;
  return{aim:-20+40*random(),elevation:8+22*random(),cx:q*Math.cos(t),cy:q*Math.sin(t),power:.45+.5*random()}});
 const goals=OFFICIAL_STAGES.map((_,i)=>{const s=stageScenario(i);return kicks.filter(k=>simulate(s,k).goal).length});
 const sum=(a,b)=>goals.slice(a,b).reduce((x,y)=>x+y)/(b-a),bands=[sum(0,2),sum(2,4),sum(4,6),sum(6,8),sum(8,10)];
 for(let i=1;i<bands.length;i++)assert.ok(bands[i]<bands[i-1]*.8,JSON.stringify(goals));
 assert.ok(bands[4]<bands[3]*.6,JSON.stringify(goals));assert.ok(goals[9]>0);
});
test('full official campaign uses exactly 10 goals; third attempt may succeed; repeat replays never change totals',()=>{
 let g=new Game(42);g.beginOfficial();assert.equal(g.remaining,3);
 for(let i=0;i<10;i++){
  const before=g.s;assert.deepEqual(before,stageScenario(i));assert.equal(g.tries,1);assert.equal(g.remaining,3);
  if(i===0){for(let j=0;j<2;j++){assert.ok(!kick(g,bad).goal);assert.equal(g.phase,'result');assert.equal(g.remaining,2-j);g.advance();assert.equal(g.s,before);assert.equal(g.prev.kick.power,bad.power)}}
  assert.ok(kick(g,good[i]).goal);assert.equal(g.phase,'replay');assert.equal(g.goals,i+1);assert.equal(g.shots,i+3);
  g.advance();assert.equal(g.phase,'result');g.replayAgain();g.nextReplayAngle();g.nextReplayAngle();g.nextReplayAngle();assert.equal(g.phase,'result');assert.equal(g.goals,i+1);
  g.advance();assert.equal(g.phase,i===9?'summary':'aim');
 }
 assert.equal(g.accuracy,83.3);assert.equal(g.shots,12);assert.equal(g.goals,10);assert.equal(g.records.length,10);
 const last=g.s;assert.ok(g.replayRecorded(0));assert.deepEqual(g.s,stageScenario(0));g.advance();assert.equal(g.phase,'summary');assert.equal(g.s,last);assert.equal(g.shots,12);
 g.beginOfficial();assert.equal(g.shots,0);assert.equal(g.goals,0);assert.equal(g.records.length,0);assert.deepEqual(g.s,stageScenario(0));
});
test('third miss terminates precisely; stage results retained and prior goal replay returns to failed result',()=>{
 const g=new Game(33);g.beginOfficial();kick(g,good[0]);g.advance();g.advance();const fixed=g.s;
 for(let i=0;i<3;i++){assert.ok(!kick(g,bad).goal);assert.equal(g.phase,i===2?'summary':'result');if(i<2)g.advance();assert.equal(g.s,fixed)}
 assert.equal(g.goals,1);assert.equal(g.shots,4);assert.equal(g.accuracy,25);assert.equal(g.round,2);assert.equal(g.records[1].attempts.length,3);assert.equal(g.complete,false);assert.equal(g.advance(),false);assert.equal(g.replayRecorded(1),false);
 assert.equal(g.replayRecorded(0),true);g.nextReplayAngle();g.nextReplayAngle();g.nextReplayAngle();assert.equal(g.phase,'summary');assert.equal(g.round,2);assert.equal(g.shots,4);assert.equal(g.s,fixed);
});
test('official-stage and random practice remain unlimited, independent of official records',()=>{
 const g=new Game(123);g.beginPractice(9);const fixed=g.s;assert.deepEqual(fixed,stageScenario(9));for(let i=0;i<5;i++){kick(g,bad);assert.equal(g.phase,'result');g.advance();assert.equal(g.s,fixed)}
 assert.ok(kick(g,good[9]).goal);g.advance();g.advance();assert.equal(g.phase,'aim');assert.equal(g.s,fixed);assert.equal(g.tries,7);assert.equal(g.records.length,0);
 g.beginPractice();assert.deepEqual(g.s,scenario(123));for(let i=0;i<4;i++){kick(g,bad);g.advance();assert.equal(g.phase,'aim')}
 g.beginOfficial();assert.equal(g.tries,1);assert.equal(g.shots,0);assert.equal(g.goals,0);
});

test('continue replenishes three attempts at the failed stage and retains all prior goals, attempts and replays',()=>{
 const g=new Game(91);g.beginOfficial();assert.equal(g.continues,0);assert.equal(g.continueOfficial(),false);
 kick(g,good[0]);g.advance();g.advance();const first=g.records[0],fixed=g.s;
 for(let pass=0;pass<2;pass++){
  for(let i=0;i<3;i++){kick(g,bad);if(i<2)g.advance()}
  assert.equal(g.defeated,true);assert.equal(g.shots,4+3*pass);assert.equal(g.continues,pass);assert.equal(g.records[0],first);
  const last=g.shot;assert.ok(g.replayRecorded(0));assert.equal(g.continueOfficial(),false);g.advance();assert.equal(g.phase,'summary');assert.equal(g.s,fixed);
  g.modal=true;assert.equal(g.continueOfficial(),false);g.modal=false;
  assert.equal(g.continueOfficial(),true);assert.equal(g.phase,'aim');assert.equal(g.round,2);assert.equal(g.s,fixed);assert.equal(g.remaining,3);assert.equal(g.continues,pass+1);
  assert.equal(g.shots,4+3*pass);assert.equal(g.goals,1);assert.equal(g.prev.shot,last);assert.equal(g.defeatAge,0);assert.equal(g.continueOfficial(),false);
 }
 assert.ok(kick(g,good[1]).goal);g.advance();g.advance();assert.equal(g.round,3);assert.equal(g.continues,2);assert.equal(g.records[1].attempts.length,7);assert.equal(g.records[1].continues,2);
 for(let i=2;i<10;i++){assert.ok(kick(g,good[i]).goal);g.advance();g.advance()}
 assert.equal(g.phase,'summary');assert.ok(g.complete);assert.equal(g.goals,10);assert.equal(g.shots,16);assert.equal(g.accuracy,62.5);assert.equal(g.continues,2);
 assert.equal(g.continueOfficial(),false);assert.ok(g.replayRecorded(1));g.advance();assert.equal(g.phase,'summary');assert.equal(g.continues,2);assert.equal(g.shots,16);
 g.beginOfficial();assert.equal(g.continues,0);assert.equal(g.shots,0);assert.equal(g.round,1);
});
