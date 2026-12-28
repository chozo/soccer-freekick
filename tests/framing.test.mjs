import test from'node:test';import assert from'node:assert/strict';import{shotCamera}from'../dist/scene.mjs';import{scenario,simulate,W,H}from'../dist/physics.mjs';import{readFileSync}from'node:fs';
test('phone flight and outcome frame both uprights across angles; wall block stays in front of camera',()=>{
 for(const [w,h]of [[320,310],[320,345],[390,475],[390,525],[390,582]])for(let i=0;i<40;i++){
 const s=scenario(i);
 for(let x of [-12,0,12]){const end={x,z:.11};for(const fraction of [0,.5,.9,1]){
 const c=shotCamera(s,{end},'flight',w,h,fraction);
 for(let side of [-1,1])for(let y of [0,H]){let p=c.p([side*W/2,y,0]);assert.ok(p&&p[0]>w*.025&&p[0]<w*.975&&p[1]>0&&p[1]<h)}}
 }
 const shot=simulate(s,{aim:0,cx:0,cy:0,power:.7});if(shot.kind==='wall'){
  const c=shotCamera(s,shot,'result',w,h,1),p=c.p([shot.end.x,shot.end.y,shot.end.z]);assert.ok(p&&p[0]>0&&p[0]<w&&p[1]>0&&p[1]<h)
 }
 const c=shotCamera(s,null,'title',w,h,0),p=c.p([s.bx,.11,s.bz]);assert.ok(p&&p[1]>90&&p[1]<h-10,'ball away from top phone HUD and panel edge');
 }
});
test('distance HUD moves off the field on small setup screens and is absent during shot outcomes',()=>{const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');assert.match(css,/\[data-phase="result"\]\) #sceneCaption\{display:none/);assert.match(css,/orientation:portrait\)\{#sceneCaption\{bottom:auto;top:/)});
test('two-axis view keeps ball, both posts and wall in frame at all four limits and is isolated from shoot and flight cameras',()=>{
 for(const [w,h]of [[320,310],[320,460],[390,490],[390,650],[667,185],[1024,600]])for(let seed=0;seed<72;seed++){
  let s=scenario(seed),base=shotCamera(s,null,'aim',w,h),spot=[s.bx,.11,s.bz];
  for(let x of [-1,1])for(let y of [-1,1]){let c=shotCamera(s,null,'aim',w,h,0,{x,y});
   for(let p of [spot,[-W/2,H,0],[W/2,H,0],[-W/2,0,0],[W/2,0,0],...s.wall.map(d=>[d.x,d.h,d.z])]){let v=c.p(p);assert.ok(v&&v[0]>.038*w&&v[0]<.962*w&&v[1]>.08*h&&v[1]<.93*h)}
   let near=c.p(spot)[0]-base.p(spot)[0],far=c.p([0,0,0])[0]-base.p([0,0,0])[0];
   assert.ok(near*x>0&&far*x<0,'near ball and far goal show real parallax in the requested direction');
   assert.equal(c.at[1]>base.at[1],y>0);
   for(let phase of ['contact','power','flight'])assert.deepEqual(shotCamera(s,null,phase,w,h,.43,{x,y}).at,shotCamera(s,null,phase,w,h,.43).at);
  }
 }
});
