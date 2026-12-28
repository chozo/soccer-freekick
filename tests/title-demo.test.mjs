import test from 'node:test';import assert from'node:assert/strict';
import {TitleDemo}from'../dist/title-demo.mjs';
import {Game}from'../dist/game.mjs';
import {simulate,pointAt}from'../dist/physics.mjs';
import {KICK_TIME}from'../dist/kinematics.mjs';
test('title attract loop cycles real scoring kicks with different camera angles and ball motion',()=>{
 const d=new TitleDemo(),first=d.state;const seen=new Set(),angles=new Set();let flew=false,loops=0,last=d.index;
 for(let i=0;i<2400;i++){d.tick(1/120);const r=d.state;
  seen.add(r.s.seed);angles.add(r.replayIndex);if(r.age>KICK_TIME+.1&&r.age<KICK_TIME+r.shot.end.t){const p=pointAt(r.shot,r.age-KICK_TIME);if(p.z>r.s.bz+.5)flew=true}
  if(last===d.clips.length-1&&d.index===0)loops++;last=d.index;
  assert.equal(r.phase,'replay');assert.ok(r.shot.goal);assert.ok(r.age>=0&&r.age<d.clips[d.index].duration)
 }
 assert.equal(seen.size,4);assert.equal(angles.size,3);assert.ok(flew&&loops>0);
 for(const clip of d.clips)assert.deepEqual(clip.shot,simulate(clip.s,clip));
 d.reset();assert.equal(d.state.s.seed,first.s.seed);assert.equal(d.state.age,0);
});
test('attract playback is independent of official and practice attempts',()=>{
 const g=new Game(123),d=new TitleDemo(),s=g.s;
 for(let i=0;i<2000;i++)d.tick(.03);
 assert.equal(g.phase,'title');assert.equal(g.shots,0);assert.equal(g.s,s);assert.equal(g.goals,0);
 g.beginPractice(9);const practice=g.s;for(let i=0;i<300;i++)d.tick(.03);assert.equal(g.s,practice);assert.equal(g.tries,1);
 g.beginOfficial();assert.equal(g.round,1);assert.equal(g.tries,1);assert.equal(g.shots,0);assert.deepEqual(g.records,[]);
});
