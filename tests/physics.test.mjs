import {keeperIntent,PUSH} from '../dist/keeper-brain.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {scenario,contact,simulate,pointAt,direction,initialVelocity,wallRise,powerAt,RESULT,H,W,R} from '../dist/physics.mjs';
const kick=(aim,cx,cy,power)=>({aim,cx,cy,power});
test('same seed fully reproduces ball, wall, keeper; new seeds offer real variety',()=>{
 const cases=new Set(),counts=new Set(),sides=new Set();for(let i=0;i<90;i++){let s=scenario(i);assert.deepEqual(s,scenario(i));cases.add([s.bx,s.bz,s.wall.length].join());counts.add(s.wall.length);sides.add(s.side);
 for(let d of s.wall)assert.ok(Math.abs((d.x-s.bx)*s.nx+(d.z-s.bz)*s.nz-9.15)<1e-8);assert.ok(s.distance>=18&&s.distance<29)}
 assert.equal(cases.size,90);assert.deepEqual([...counts].sort(),[3,4,5]);assert.equal(sides.size,2)
});
test('off-disc touches clamp to circumference without flipping axes',()=>{const c=contact(-2,2);assert.ok(Math.abs(Math.hypot(c.x,c.y)-1)<1e-8);assert.ok(c.x<0&&c.y>0)});
test('aim rotates direction, left contact bends right, bottom contact lifts, power adds speed',()=>{
 const s=scenario(1);assert.ok(direction(s,9).x>direction(s,0).x);let v=(x,y,p)=>initialVelocity(s,kick(0,x,y,p));
 assert.ok(v(0,-.6,.67).vy>v(0,0,.67).vy);assert.ok(v(0,0,.8).vz>v(0,0,.5).vz);
 const a=pointAt(simulate(s,kick(0,-.6,-.2,.75)),.24),b=pointAt(simulate(s,kick(0,.6,-.2,.75)),.24);assert.ok((a.x-b.x)*s.rx+(a.z-b.z)*s.rz>.18);
});
test('power repeats smoothly, starts at 0, peaks at 100 then declines',()=>{assert.equal(powerAt(0),0);assert.ok(powerAt(1.075)>.9999);assert.ok(powerAt(1.4)<powerAt(1.08));assert.ok(Math.abs(powerAt(.42)-powerAt(2.57))<1e-10)});
const examples={wall:[0,0,-.2,.73],save:[4,0,-.2,.73],goal:[6,-.4,-.2,.73],post:[-8,.4,-.2,.73],bar:[4,-.4,-.35,.65],high:[0,0,-.35,.73],wide:[-12,0,-.2,.73],short:[12,-.65,.15,.53]};
for(const [kind,vals] of Object.entries(examples))test('world trajectory drives '+kind+' rather than random success',()=>{const s=scenario(0),args=kick(...vals),a=simulate(s,args);assert.equal(a.kind,kind);assert.deepEqual(a,simulate(s,args));assert.ok(RESULT[kind][1]);assert.ok(a.points.every((p,i)=>Number.isFinite(p.x+p.y+p.z+p.t)&&(i===0||a.points[i-1].t<=p.t)));assert.ok(a.points.length>2);
 if(kind==='goal'){assert.ok(Math.abs(a.end.x)+R<=W/2&&a.end.y+R<=H);assert.ok(a.end.z>=R-.0001)}
 if(kind==='wall')assert.equal(typeof a.wallId,'number');if(kind==='save')assert.ok(a.end.z<0);
});
test('net not awarded from a lateral touch or grazing the crossbar',()=>{let s=scenario(0);for(const name of ['post','bar','high','wide'])assert.equal(simulate(s,kick(...examples[name])).goal,false)});
test('same situation has distinct winning techniques: over wall / outside curl',()=>{
 const s=scenario(0);let over=simulate(s,kick(-8,0,-.35,.58)),around=simulate(s,kick(6,-.4,-.20,.73));assert.ok(over.goal&&around.goal);
 const near=q=>q.points.reduce((a,b)=>Math.abs((a.x-s.bx)*s.nx+(a.z-s.bz)*s.nz-9.15)<Math.abs((b.x-s.bx)*s.nx+(b.z-s.bz)*s.nz-9.15)?a:b);
 const m=near(over),n=near(around);assert.ok(m.y>2.05);assert.ok(Math.min(...s.wall.map(w=>Math.hypot(w.x-m.x,w.z-m.z)))<.5);assert.ok(Math.min(...s.wall.map(w=>Math.hypot(w.x-n.x,w.z-n.z)))>.45);
});
test('at least 3 practical modern-control goal solutions in each of 72 random situations, with at least one wide timing window',()=>{
 // Current UI separates launch elevation and spin. Verify the stronger keeper
 // leaves several scoring routes and an achievable ±3.5% timing window, not just one lucky kick.
 for(let i=0;i<72;i++){let s=scenario(i),count=0,window=false;
 outer:for(let aim of [-7,7,-10,10,-5,5,-8,8,-12,12,-3,3,-9,9,-11,11,-6,6,-4,4,-2,2,0])for(let elevation of [23,19,21,25,17,27,13,28,15,30])for(let [cx,cy] of [[0,.85],[0,.7],[.6,.4],[-.6,.4],[.7,-.2],[-.7,-.2],[0,0],[0,1],[.6,.7],[-.6,.7]])for(let power of [.64,.72,.8,.88,.58,.68,.76]){
 let k={aim,elevation,cx,cy,power};if(simulate(s,k).goal){count++;if(!window)window=simulate(s,{...k,power:power-.035}).goal&&simulate(s,{...k,power:power+.035}).goal;if(count>=3&&window)break outer}
 }assert.ok(count>=3,'seed '+i+' has only '+count+' wins');assert.ok(window,'seed '+i+' lacks usable power tolerance')}
});
test('timings based on same physics wall jump / finite keeper reach and dive start',()=>{let s=scenario(5);assert.equal(wallRise(s.wall[0],0),0);assert.ok(wallRise(s.wall[0],.39)>.20);assert.equal(wallRise(s.wall[0],1.5),0);let {points}=simulate(s,{aim:-5,cx:-.3,cy:-.3,power:.66});let q=keeperIntent(s,points,.1);assert.equal(Math.abs(q.dx),0);let q2=keeperIntent(s,points,PUSH-.01);assert.equal(Math.abs(q2.dx),0);let q3=keeperIntent(s,points,.65);assert.ok(Math.abs(q3.dx)<1.8);});
test('interpolation is bounded at the exact start and event and moves between samples',()=>{let a=simulate(scenario(0),kick(...examples.goal));assert.equal(pointAt(a,-1),a.points[0]);assert.equal(pointAt(a,20),a.end);let j=.1234,v=pointAt(a,j);assert.ok(Math.abs(v.t-j)<1e-8)});
