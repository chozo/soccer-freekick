import test from'node:test';import assert from'node:assert/strict';
import {scenario,simulate,initialVelocity,pointAt,R,H,wallRise} from '../dist/physics.mjs';
import {Game,bendArrow,describeContact} from '../dist/game.mjs';
const s=scenario(0),base={aim:-7,elevation:23,cx:0,cy:.85,power:.64};
const plane=p=>(p.x-s.bx)*s.nx+(p.z-s.bz)*s.nz;
function wallPoint(q){const pp=q.points;let i=pp.findIndex(x=>plane(x)>=9.15);const a=pp[i-1],b=pp[i];return pointAt(q,a.t+(b.t-a.t)*(9.15-plane(a))/(plane(b)-plane(a)))}
test('contact alters spin, not the three components of launch velocity; launch angle is calibrated in degrees',()=>{
 for(const elevation of [3,13,23,37]){let v=initialVelocity(s,{...base,elevation,cx:0,cy:0});
 for(const [cx,cy] of [[.7,.55],[-.7,.55],[0,.9],[0,-.9],[0,0]]){let w=initialVelocity(s,{...base,elevation,cx,cy});
 assert.deepEqual([w.vx,w.vy,w.vz],[v.vx,v.vy,v.vz]);assert.ok(Math.abs(Math.atan2(w.vy,Math.hypot(w.vx,w.vz))*180/Math.PI-elevation)<1e-9)}}});
test('drive passes directly above a jumping defender then drops inside the goal; matched neutral/backspin sail high',()=>{
 const sh=simulate(s,base),flat=simulate(s,{...base,cy:0}),back=simulate(s,{...base,cy:-.85});assert.ok(sh.goal&&!sh.bounced);let p=wallPoint(sh);
 let w=s.wall.find(w=>Math.abs((p.x-w.x)*s.rx+(p.z-w.z)*s.rz)<.20);assert.ok(w);assert.ok(p.y-R>w.h+wallRise(w,p.t)+.12);assert.ok(sh.end.y>1.6&&sh.end.y<2.04);assert.ok(sh.end.y+R<H&&sh.end.y<p.y-.4);
 assert.ok(pointAt(sh,sh.end.t-.04).y>sh.end.y+.18);assert.equal(flat.kind,'high');assert.ok(flat.end.y>4.3);assert.ok(back.end.y>flat.end.y+.9);
 for(const power of [.62,.63,.65,.66])assert.ok(simulate(s,{...base,power}).goal,'playable power '+power);
});
test('both spin axes compound; the visible rotation axis shares the force sign, with no rotation at center',()=>{
 const shots=(cx,cy)=>simulate(s,{...base,cx,cy});let n=shots(0,0),right=shots(-.55,0),mixed=shots(-.55,.7);
 const a=pointAt(n,.30),b=pointAt(right,.30),c=pointAt(mixed,.30);
 assert.ok(b.x-a.x>.15&&c.x-a.x>.14&&a.y-c.y>.15);assert.equal(Math.hypot(...n.rotation),0);
 assert.ok(mixed.rotation[1]>0&&mixed.rotation[0]>0);assert.equal(bendArrow(-.55,.7),'↘');assert.equal(bendArrow(.5,-.7),'↖');assert.equal(bendArrow(0,0),'・');assert.match(describeContact(0,0),/無回転/);
});
test('all 72 random setups have a practical drive directly over a defender and inside the goal',()=>{
 for(let seed=0;seed<72;seed++){const s0=scenario(seed);let found=false;
 outer:for(const angle of [19,21,23,25,17,27])for(const power of [.72,.8,.64,.88])for(const cy of [.70,.55,.85,1])for(const aim of [-6,6,-3,3,-8,8,0,-1,1,-5,5,-7,7,-9,9]){const k={aim,elevation:angle,power,cx:0,cy},sh=simulate(s0,k);if(!sh.goal||sh.bounced)continue;
 const proj=p=>(p.x-s0.bx)*s0.nx+(p.z-s0.bz)*s0.nz,pp=sh.points;let i=pp.findIndex(x=>proj(x)>=9.15);if(i<1)continue;let a=pp[i-1],b=pp[i],p=pointAt(sh,a.t+(b.t-a.t)*(9.15-proj(a))/(proj(b)-proj(a)));let w=s0.wall.find(w=>Math.abs((p.x-w.x)*s0.rx+(p.z-w.z)*s0.rz)<.22);
 if(w&&p.y>w.h+wallRise(w,p.t)+R+.02&&sh.end.y<p.y-.32&&sh.end.y>.32){found=true;break outer}}
 assert.ok(found,'no practical wall-top route for seed '+seed)}});
test('pitch bounds, retry and result lock do not change spin or selected elevation',()=>{const g=new Game(0);g.start();g.pitch(70);assert.equal(g.elevation,37);g.pitch(-9);assert.equal(g.elevation,3);g.pitch(27);g.advance();g.hit(0,0);g.pitch(13);g.advance();g.power=.92;g.advance();assert.equal(g.kick.elevation,27);assert.equal(g.shot.goal,false);while(g.phase==='flight')g.tick(.05);g.advance();assert.equal(g.elevation,27);assert.equal(g.cy,0);assert.equal(g.prev.kick.elevation,27)});
