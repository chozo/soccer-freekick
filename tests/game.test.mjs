import{KICK_TIME,RUNUP}from'../dist/kinematics.mjs';
import test from 'node:test';import assert from'node:assert/strict';import {Game}from'../dist/game.mjs';
function setup(){let g=new Game(0);g.advance();g.turn(0);g.advance();g.hit(0,-.2);g.advance();return g}
function stop(g,percent){for(let i=0;i<500&&g.power<percent;i++)g.tick(1/240);g.advance()}
function land(g,fps=60){for(let i=0;i<4000&&['flight','replay'].includes(g.phase);i++)g.tick(1/fps);assert.equal(g.phase,'result')}
test('requires direction then contact then running power; no early kicks',()=>{let g=new Game(123);g.hit(1,1);assert.equal(g.cx,0);g.advance();g.advance();assert.equal(g.phase,'contact');g.tick(.04);assert.equal(g.power,0);g.advance();g.tick(.04);assert.ok(g.power>0);g.advance();assert.equal(g.phase,'flight');assert.equal(g.advance(),false)});
test('miss retry uses identical layout, keeper and previous controls. Identical timed kick produces identical path',()=>{
 let g=setup(),s=g.s;stop(g,.728);assert.equal(g.shot.kind,'wall');let first=g.shot;land(g);g.advance();assert.equal(g.phase,'aim');assert.equal(g.s,s);assert.equal(g.prev.shot,first);assert.equal(g.cy,-.2);assert.equal(g.tries,2);g.advance();g.advance();stop(g,.728);assert.deepEqual(g.shot,first);land(g,30);
 // Counterexample to a token retry button: actually correct the kick and score from old layout.
 g.advance();g.turn(6);g.advance();g.hit(-.4,-.2);g.advance();stop(g,.728);assert.equal(g.shot.kind,'goal');land(g,120);assert.equal(g.goals,1);g.advance();assert.notDeepEqual(g.s,s);assert.equal(g.round,2);assert.equal(g.tries,1);assert.equal(g.prev,null)
});
test('back buttons change only selected step, help freezes moving gauge and flight evaluation',()=>{let g=setup();g.tick(.04);let p=g.power;g.modal=true;g.tick(.04);assert.equal(g.power,p);assert.equal(g.advance(),false);g.modal=false;g.back();assert.equal(g.phase,'contact');g.back();assert.equal(g.phase,'aim');g.advance();g.advance();g.advance();g.modal=true;g.tick(.04);assert.equal(g.age,0);g.modal=false;g.tick(.04);assert.ok(g.age>0)});
test('result follows visible shot impact instead of skipping instantly on misses',()=>{let g=setup();stop(g,.73);for(let i=0;i<Math.floor((KICK_TIME+g.shot.end.t+.50)*60);i++)g.tick(1/60);assert.equal(g.phase,'flight');land(g);assert.equal(g.phase,'result')});
