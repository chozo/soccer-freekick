import test from 'node:test';import assert from 'node:assert/strict';
import {Game,OFFICIAL_SEEDS,stageScenario} from '../dist/game.mjs';
import {simulate,scenario} from '../dist/physics.mjs';
const good=[
 [-7,23,0,.85,.64],[8,23,0,.8,.64],[-7,23,0,.8,.64],[2,19,-.6,.4,.64],[-7,13,-.6,.4,.64],
 [-7,19,0,.8,.88],[-7,19,0,.8,.88],[-7,13,-.6,.4,.64],[8,23,0,.8,.64],[8,23,0,.8,.64]
].map(([aim,elevation,cx,cy,power])=>({aim,elevation,cx,cy,power}));
const bad={aim:0,elevation:3,cx:0,cy:0,power:.1};
function kick(g,k){assert.equal(g.phase,'aim');g.turn(k.aim);g.pitch(k.elevation);g.advance();g.hit(k.cx,k.cy);g.advance();g.power=k.power;g.advance();while(g.phase==='flight')g.tick(.06);return g.shot}
test('official fixed layouts across sessions; difficulty progression and generous real scoring routes',()=>{
 const g=new Game(680),h=new Game(9612);g.beginOfficial();h.beginOfficial();assert.deepEqual(g.s,h.s);
 assert.equal(OFFICIAL_SEEDS.length,10);assert.equal(new Set(OFFICIAL_SEEDS).size,10);
 for(let i=0;i<10;i++){const s=stageScenario(i);assert.deepEqual(s,scenario(OFFICIAL_SEEDS[i]));for(const d of [-.025,0,.025])assert.ok(simulate(s,{...good[i],power:good[i].power+d}).goal,'stage '+(i+1)+' power '+d)}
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
