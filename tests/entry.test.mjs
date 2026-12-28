import{FakeAudioContext,soundBytes}from'./audio-fixture.mjs';
import{KICK_TIME,RUNUP}from'../src/kinematics.mjs';
// Entry-level integration through the shipped HTML ids, actual pointer/click handlers,
// RAF/clock, and 3D renderer (canvas draw calls recorded, not substituted game logic).
import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const shadow=()=>({addColorStop(){}});
async function boot(width,height,tag,withAudio=false,hash=null){
 const map={},listeners={},loop=[],steps=[],n={draw:0,inputs:0};let ms=performance.now();
 function elem(id='',canvas=false){
 let e={id,dataset:{},style:{},hidden:false,value:'',textContent:'',children:[],tagName:'DIV',classList:{toggle(){}},attrs:{},handlers:{},addEventListener(k,f){(this.handlers[k]??=[]).push(f)},setAttribute(k,v){this.attrs[k]=v},setPointerCapture(){},focus(){},getBoundingClientRect(){let z=id==='disc'?(width<360?81:100):width;return {left:0,top:0,width:z,height:id==='disc'?z:height}},
  fire(k,extra={}){let ev={target:this,pointerId:1,preventDefault(){},...extra};for(let f of this.handlers[k]||[])f(ev);n.inputs++;return ev}};
 if(canvas){let ctx=new Proxy({createRadialGradient:shadow,createLinearGradient:shadow,drawImage(){n.draw++},fillText(txt,x,y){if(txt==="STRIKE  FC")n.board=[x,y]}},{get(o,k){if(k in o)return o[k];return ()=>{}}});e.getContext=()=>ctx}return e}
 for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))map[id]=elem(id,id==='field'||id==='keeperView');map.event.children=[elem(),elem()];for(let i=0;i<3;i++)steps.push(elem());
 globalThis.document={hidden:false,activeElement:null,getElementById:id=>{assert.ok(map[id],id+' exists in index.html');return map[id]},querySelectorAll:()=>steps,createElement:tag=>elem('',tag==='canvas'),addEventListener:(k,f)=>listeners[k]=f};
 globalThis.window={devicePixelRatio:1,addEventListener:(k,f)=>listeners[k]=f};globalThis.requestAnimationFrame=f=>loop.push(f);
 const oldFetch=globalThis.fetch;if(withAudio){window.AudioContext=FakeAudioContext;globalThis.fetch=async url=>({ok:true,arrayBuffer:async()=>soundBytes(url)});}
 const old=globalThis.crypto;Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues(a){a[0]=0;return a}}});
 const oldLocation=Object.getOwnPropertyDescriptor(globalThis,'location');if(hash!==null)Object.defineProperty(globalThis,'location',{configurable:true,value:{hash,pathname:'/',search:''}});
 try{await import('../src/main.mjs?test='+tag)}finally{Object.defineProperty(globalThis,'crypto',{configurable:true,value:old});globalThis.fetch=oldFetch;if(hash!==null){if(oldLocation)Object.defineProperty(globalThis,'location',oldLocation);else delete globalThis.location}}
 const frame=(n=1)=>{for(let i=0;i<n;i++){ms+=1000/120;assert.equal(loop.length,1);loop.shift()(ms)}};
 return {map,frame,n,listeners,keys:(key)=>listeners.keydown({key,target:map.field,preventDefault(){}})}
}
for(const [ww,hh]of [[320,320],[390,480],[1000,530]])test('entry input loop: '+ww+'px drag & dial → gauge → wall → exact retry → curved GOAL → different situation',async()=>{
 const {map:E,frame,n,keys}=await boot(ww,hh,ww);frame();assert.equal(E.app.dataset.phase,'title');E.start.fire('click');let original=E.situation.textContent;
 const setAim=angle=>{E.field.fire('pointerdown',{clientX:ww/2});E.field.fire('pointermove',{clientX:ww/2+angle/59*ww});E.field.fire('pointerup')};
 const hit=(cx,cy)=>{let size=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:size*(.5+.46*cx),clientY:size*(.5-.46*cy)});E.disc.fire('pointerup')};
 const power=()=>{for(let i=0;i<200&&parseInt(E.powerValue.textContent)<73;i++)frame();assert.ok(parseInt(E.powerValue.textContent)>=73);E.shoot.fire('click');assert.equal(E.app.dataset.phase,'flight');assert.equal(E.event.hidden,true);frame(30);assert.equal(E.outcome.hidden,true);frame(400);if(E.app.dataset.phase==='replay'){assert.equal(E.replayFlag.hidden,false);for(let i=0;i<2400&&E.app.dataset.phase==='replay';i++)frame()}assert.equal(E.outcome.hidden,false)};
 setAim(0);E.aimOk.fire('click');hit(0,-.2);E.contactOk.fire('click');power();assert.equal(E.resultTitle.textContent,'壁に当たった');assert.equal(E.again.textContent,'再挑戦');E.again.fire('click');assert.equal(E.situation.textContent,original);assert.ok(E.counter.textContent.includes('2'));assert.ok(E.info.textContent.includes('前回'));
 setAim(6);assert.match(E.aimOut.textContent,/右 6/);E.aimOk.fire('click');hit(-.4,-.2);assert.ok(E.contactOut.textContent.includes('右に曲がる'));E.contactOk.fire('click');
 assert.equal(E.lastPower.hidden,false);E.help.fire('click');let pausedPower=E.powerValue.textContent;frame(24);assert.equal(E.powerValue.textContent,pausedPower);E.dismiss.fire('click');power();assert.equal(E.resultTitle.textContent,'ゴール！');assert.ok(E.again.textContent.includes('次'));E.again.fire('click');assert.notEqual(E.situation.textContent,original);assert.match(E.sceneName.textContent,/02/);assert.ok(E.counter.textContent.includes('1'));
 E.stageIntro.fire('click');keys('ArrowLeft');assert.match(E.aimOut.textContent,/左 1/);keys(' ');assert.equal(E.app.dataset.phase,'contact');keys('ArrowDown');keys('Escape');assert.equal(E.app.dataset.phase,'aim');assert.ok(n.draw>3);assert.ok(n.inputs>=12);
});
test('entry replay of reported v2 false goal shows SAVED and offers same setup, not next round',async()=>{
 // The reported shot belongs to the seed-0 layout, so use random practice (crypto is fixed to 0).
 const {map:E,frame}=await boot(390,480,'save');frame();E.practiceStart.fire('click');let layout=E.situation.textContent;
 E.aimSlider.value=2;E.aimSlider.fire('input');E.pitchSlider.value=10;E.pitchSlider.fire('input');E.aimOk.fire('click');const size=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:size*(.5-.46*.4),clientY:size*(.5-.46*.03)});E.disc.fire('pointerup');E.contactOk.fire('click');
 for(let i=0;i<150&&parseInt(E.powerValue.textContent)<81;i++)frame();E.shoot.fire('click');frame(88+Math.round(RUNUP*120));assert.equal(E.keeperStatus.textContent,'ボールを追視');frame(14);assert.equal(E.keeperStatus.textContent,'コースを読んで踏み込む');frame(34);assert.equal(E.keeperStatus.textContent,'正面で手を出す');frame(39);assert.equal(E.keeperStatus.textContent,'セーブ');
 assert.equal(E.event.hidden,false);assert.equal(E.event.children[0].textContent,'SAVED');assert.equal(E.outcome.hidden,true);
 frame(250);assert.equal(E.resultTitle.textContent,'キーパーがセーブ');assert.equal(E.again.textContent,'再挑戦');E.again.fire('click');
 assert.equal(E.situation.textContent,layout);assert.match(E.counter.textContent,/2/);assert.match(E.sceneName.textContent,/01/);
});
for(const [w,h]of [[320,340],[390,520],[1000,530]])test('shipped pitch: two touch IDs move both camera axes without moving aim; single finger resumes only on new touch '+w,async()=>{
 const {map:E,frame,n}=await boot(w,h,'two'+w);frame();E.start.fire('click');E.right.fire('click');frame();const aim=E.aimOut.textContent,layout=E.situation.textContent,start=n.board;
 const evt=(k,id,x,y)=>E.field.fire(k,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});
 evt('pointerdown',41,80,100);evt('pointerdown',72,180,130);evt('pointermove',41,140,100);evt('pointermove',72,240,130);frame();let side=n.board;
 assert.notDeepEqual(side,start,'background is physically reprojected');assert.ok(Math.abs(side[0]-start[0])>2);assert.equal(E.aimOut.textContent,aim);assert.equal(E.viewHome.hidden,false);
 evt('pointermove',41,140,35);evt('pointermove',72,240,65);frame();assert.ok(Math.abs(n.board[1]-side[1])>2,'elevation changes rendered goal area');assert.equal(E.aimOut.textContent,aim);assert.equal(E.situation.textContent,layout);
 evt('pointerup',41);let old=n.board;evt('pointermove',72,10,200);frame(8);assert.equal(E.aimOut.textContent,aim);assert.deepEqual(n.board,old,'one remaining finger cannot change view or aim');evt('pointerup',72);
 evt('pointerdown',19,40,90);evt('pointermove',19,40+w/59*4,90);evt('pointerup',19);assert.notEqual(E.aimOut.textContent,aim);let newAim=E.aimOut.textContent;
 E.viewHome.fire('click');frame();assert.deepEqual(n.board,start,'one tap restores actual original camera');assert.equal(E.aimOut.textContent,newAim);assert.equal(E.viewHome.hidden,true);
});
test('capture loss, three touches, symmetric pinch, help and exiting aim cannot leak a pending gesture into the next step',async()=>{
 const {map:E,frame,n,listeners}=await boot(390,490,'interrupt');E.start.fire('click');frame();let initial=E.aimOut.textContent,base=n.board;
 const ev=(k,id,x,y)=>E.field.fire(k,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});
 ev('pointerdown',1,100,120);ev('pointerdown',3,200,120);ev('pointermove',1,70,120);ev('pointermove',3,230,120);frame();assert.deepEqual(n.board,base,'pinch without centroid movement does not change the view');assert.equal(E.viewHome.hidden,true);
 ev('pointerdown',9,220,100);ev('pointercancel',9);ev('pointermove',1,90,150);ev('pointermove',3,250,150);frame();let moved=n.board;assert.notDeepEqual(moved,base);
 ev('lostpointercapture',3);ev('pointermove',1,170,160);assert.equal(E.aimOut.textContent,initial);
 E.help.fire('click');ev('pointermove',1,20,100);E.dismiss.fire('click');ev('pointermove',1,40,100);frame();assert.equal(E.aimOut.textContent,initial);assert.deepEqual(n.board,moved);
 ev('pointerdown',4,120,200);ev('pointerdown',5,180,140);E.aimOk.fire('click');frame();assert.equal(E.app.dataset.phase,'contact');assert.deepEqual(n.board,base);assert.ok(E.viewHome.hidden);
 E.backAim.fire('click');ev('pointermove',4,30,30);ev('pointermove',5,30,30);assert.equal(E.aimOut.textContent,initial);assert.ok(E.viewHome.hidden);
 ev('pointerdown',6,120,120);listeners.blur();ev('pointermove',6,230,120);assert.equal(E.aimOut.textContent,initial);ev('pointerdown',7,80,100);document.hidden=true;listeners.visibilitychange();document.hidden=false;listeners.visibilitychange();ev('pointermove',7,130,100);assert.equal(E.aimOut.textContent,initial);
});
test('trackpad wheel and Shift+mouse pan; ordinary mouse still aims; browser zoom and non-aim screens remain alone',async()=>{
 const {map:E,frame,n}=await boot(990,550,'trackpad');let block=0;const scroll=(extra={})=>E.field.fire('wheel',{deltaX:80,deltaY:52,deltaMode:0,preventDefault:()=>block++,...extra});
 scroll();assert.equal(block,0);E.start.fire('click');frame();const base=n.board,aim=E.aimOut.textContent;scroll({ctrlKey:true});scroll({metaKey:true});assert.equal(block,0);
 scroll();frame();assert.equal(block,1);assert.notDeepEqual(n.board,base);assert.equal(E.aimOut.textContent,aim);E.viewHome.fire('click');frame();
 E.field.fire('pointerdown',{pointerType:'mouse',shiftKey:true,clientX:130,clientY:70});E.field.fire('pointermove',{pointerType:'mouse',clientX:220,clientY:90});frame();assert.notDeepEqual(n.board,base);assert.equal(E.aimOut.textContent,aim);E.field.fire('pointerup');
 E.help.fire('click');scroll();assert.equal(block,1);E.dismiss.fire('click');E.aimOk.fire('click');scroll();assert.equal(block,1);frame();assert.deepEqual(n.board,base);
});
test('actual page: successful kick displays replay with separate badge and skip, pauses it, then starts next challenge',async()=>{
 const {map:E,frame,keys}=await boot(390,480,'replay-skip');E.start.fire('click');let layout=E.situation.textContent;
 E.aimSlider.value=6;E.aimSlider.fire('input');E.aimOk.fire('click');const z=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:z*(.5-.46*.4),clientY:z*(.5+.46*.2)});E.disc.fire('pointerup');E.contactOk.fire('click');
 for(let i=0;i<150&&parseInt(E.powerValue.textContent)<73;i++)frame();E.shoot.fire('click');
 for(let i=0;i<500&&E.app.dataset.phase!=='replay';i++)frame();assert.equal(E.app.dataset.phase,'replay');assert.equal(E.replayFlag.hidden,false);assert.equal(E.watch.hidden,true);assert.equal(E.replayPanel.hidden,false);assert.equal(E.outcome.hidden,true);assert.equal(E.event.hidden,true);assert.equal(E.situation.textContent,layout);
 frame(140);const p=E.replayFill.style.width;assert.ok(parseFloat(p)>0);E.help.fire('click');frame(30);assert.equal(E.replayFill.style.width,p);E.dismiss.fire('click');frame(30);assert.ok(parseFloat(E.replayFill.style.width)>parseFloat(p));E.skipReplay.fire('click');assert.equal(E.replayFlag.hidden,true);assert.equal(E.replayPanel.hidden,true);assert.equal(E.event.hidden,false);assert.equal(E.resultTitle.textContent,'ゴール！');assert.equal(E.app.dataset.phase,'result');assert.match(E.sceneName.textContent,/01/);
 E.again.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.match(E.sceneName.textContent,/02/);assert.notEqual(E.situation.textContent,layout);
});

for(const [ww,hh] of [[320,340],[390,480],[1000,530]])test('vertical drag changes launch, two fingers preserve both axes; real controls score a dipping free kick '+ww,async()=>{
 const {map:E,frame}=await boot(ww,hh,'spin'+ww);E.start.fire('click');
 const ev=(k,id,x,y)=>E.field.fire(k,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});
 ev('pointerdown',1,ww*.5,hh*.55);ev('pointermove',1,ww*.5-ww*7/59,hh*.55-hh*10/48);ev('pointerup',1);
 assert.equal(E.aimOut.textContent,'左 7°');assert.equal(E.pitchOut.textContent,'高さ 23°');
 ev('pointerdown',1,100,100);ev('pointerdown',2,170,110);ev('pointermove',1,130,65);ev('pointermove',2,200,80);ev('pointerup',2);ev('pointermove',1,180,180);ev('pointerup',1);
 assert.equal(E.aimOut.textContent,'左 7°');assert.equal(E.pitchOut.textContent,'高さ 23°');assert.equal(E.viewHome.hidden,false);
 E.aimOk.fire('click');const size=E.disc.getBoundingClientRect().width;
 E.disc.fire('pointerdown',{clientX:size*.5,clientY:size*(.5-.46*.85)});E.disc.fire('pointerup');assert.equal(E.spinArrow.textContent,'↓');assert.match(E.contactOut.textContent,/ドライブ/);
 E.contactOk.fire('click');for(let i=0;i<160&&parseInt(E.powerValue.textContent)<64;i++)frame();E.shoot.fire('click');assert.equal(E.app.dataset.phase,'flight');
 for(let i=0;i<600&&E.app.dataset.phase!=='replay';i++)frame();assert.equal(E.app.dataset.phase,'replay');E.skipReplay.fire('click');assert.equal(E.resultTitle.textContent,'ゴール！');
});

test('320px actual entry: angle labels change in sequence; skip, replay again twice, then next challenge',async()=>{
 const {map:E,frame,keys}=await boot(320,340,'replay-three');E.start.fire('click');let layout=E.situation.textContent;
 E.aimSlider.value=-7;E.aimSlider.fire('input');E.pitchSlider.value=23;E.pitchSlider.fire('input');E.aimOk.fire('click');
 const z=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:z*.5,clientY:z*(.5-.46*.85)});E.disc.fire('pointerup');E.contactOk.fire('click');
 for(let i=0;i<160&&parseInt(E.powerValue.textContent)<64;i++)frame();E.shoot.fire('click');
 for(let i=0;i<600&&E.app.dataset.phase!=='replay';i++)frame();assert.equal(E.app.dataset.phase,'replay');assert.match(E.replayLabel.textContent,/1\/3 ゴール裏/);
 E.nextReplay.fire('click');assert.match(E.replayLabel.textContent,/2\/3 キッカー側/);assert.equal(E.replayFill.style.width,'0%');assert.ok(E.event.hidden);
 E.nextReplay.fire('click');assert.match(E.replayLabel.textContent,/3\/3 サイド/);assert.ok(E.nextReplay.hidden);assert.ok(!E.skipReplay.hidden);
 E.skipReplay.fire('click');assert.equal(E.app.dataset.phase,'result');assert.ok(!E.replayAgain.hidden);assert.equal(E.situation.textContent,layout);
 E.replayAgain.fire('click');assert.match(E.replayLabel.textContent,/1\/3 ゴール裏/);
 let labels=new Set();for(let i=0;i<2400&&E.app.dataset.phase==='replay';i++){labels.add(E.replayLabel.textContent);frame()}
 assert.equal(labels.size,3);assert.equal(E.app.dataset.phase,'result');assert.ok(!E.replayAgain.hidden);
 E.replayAgain.fire('click');assert.match(E.replayLabel.textContent,/1\/3 ゴール裏/);keys('Escape');assert.equal(E.app.dataset.phase,'result');E.again.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.ok(E.replayAgain.hidden);assert.notEqual(E.situation.textContent,layout);
});

test('shipped entry: kickoff starts crowd, misses do not cheer, live and each replay goal roar once, mute and visibility work',async()=>{
 const {map:E,frame,listeners}=await boot(390,480,'crowd-audio',true);frame();
 assert.equal(E.sound.attrs['aria-pressed'],'true');const n=FakeAudioContext.instances.length;E.start.fire('click');await new Promise(r=>setImmediate(r));
 assert.equal(FakeAudioContext.instances.length,n+1);
 const c=FakeAudioContext.instances.at(-1),goals=()=>c.sources.filter(s=>s.buffer?.id===2).length;
 assert.equal(c.sources.filter(s=>s.loop&&!s.stopped).length,1);
 const kick=(angle,elevation,cx,cy,power)=>{
  E.aimSlider.value=angle;E.aimSlider.fire('input');E.pitchSlider.value=elevation;E.pitchSlider.fire('input');E.aimOk.fire('click');
  const z=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:z*(.5+.46*cx),clientY:z*(.5-.46*cy)});E.disc.fire('pointerup');E.contactOk.fire('click');
  for(let i=0;i<180&&parseInt(E.powerValue.textContent)<power;i++)frame();E.shoot.fire('click');
 };
 kick(0,13,0,-.2,73);for(let i=0;i<600&&E.app.dataset.phase==='flight';i++)frame();
 assert.equal(E.resultTitle.textContent,'壁に当たった');assert.equal(goals(),0);E.again.fire('click');
 kick(-7,23,0,.85,64);while(E.event.hidden&&E.app.dataset.phase==='flight')frame();
 assert.equal(E.event.children[0].textContent,'GOAL!');assert.equal(goals(),1);frame(10);assert.equal(goals(),1);
 for(let i=0;i<600&&E.app.dataset.phase==='flight';i++)frame();assert.equal(E.app.dataset.phase,'replay');assert.equal(c.sources.filter(s=>s.buffer?.id===2&&!s.stopped).length,0);
 let count=1;
 for(let angle=0;angle<3;angle++){
  while(E.event.hidden&&E.app.dataset.phase==='replay')frame();
  assert.equal(goals(),++count);frame(8);assert.equal(goals(),count);
  if(angle<2)E.nextReplay.fire('click');
 }
 E.skipReplay.fire('click');assert.equal(E.app.dataset.phase,'result');assert.equal(goals(),4);
 E.replayAgain.fire('click');while(E.event.hidden&&E.app.dataset.phase==='replay')frame();assert.equal(goals(),5);
 E.sound.fire('click');assert.equal(E.sound.attrs['aria-pressed'],'false');assert.equal(c.sources.filter(s=>!s.stopped&&s.loop).length,0);
 E.nextReplay.fire('click');while(E.event.hidden&&E.app.dataset.phase==='replay')frame();assert.equal(goals(),5);
 E.sound.fire('click');assert.equal(E.sound.attrs['aria-pressed'],'true');assert.equal(c.sources.filter(s=>!s.stopped&&s.loop).length,1);
 document.hidden=true;listeners.visibilitychange();assert.equal(c.state,'suspended');document.hidden=false;listeners.visibilitychange();assert.equal(c.state,'running');
 E.skipReplay.fire('click');E.again.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.equal(goals(),5);
});

test('result screen runs the celebration after the three replays, including skip and repeated replay; all buttons remain usable',async()=>{
 const {map:E,frame}=await boot(390,480,'celebration-ui');E.start.fire('click');
 E.aimSlider.value=-7;E.aimSlider.fire('input');E.pitchSlider.value=23;E.pitchSlider.fire('input');E.aimOk.fire('click');const z=E.disc.getBoundingClientRect().width;
 E.disc.fire('pointerdown',{clientX:z*.5,clientY:z*(.5-.46*.85)});E.disc.fire('pointerup');E.contactOk.fire('click');
 for(let i=0;i<160&&parseInt(E.powerValue.textContent)<64;i++)frame();E.shoot.fire('click');
 for(let i=0;i<600&&E.app.dataset.phase!=='replay';i++)frame();assert.equal(E.app.dataset.celebrating,'false');
 E.nextReplay.fire('click');E.nextReplay.fire('click');
 for(let i=0;i<1000&&E.app.dataset.phase==='replay';i++)frame();
 assert.equal(E.app.dataset.phase,'result');assert.equal(E.app.dataset.celebrating,'true');assert.match(E.sceneName.textContent,/GOAL CELEBRATION/);
 assert.equal(E.resultTitle.textContent,'ゴール！');assert.ok(!E.replayAgain.hidden&&!E.outcome.hidden);
 E.replayAgain.fire('click');assert.equal(E.app.dataset.celebrating,'false');assert.equal(E.app.dataset.phase,'replay');
 E.skipReplay.fire('click');assert.equal(E.app.dataset.celebrating,'true');assert.equal(E.app.dataset.phase,'result');frame(90);E.again.fire('click');assert.equal(E.app.dataset.celebrating,'false');assert.equal(E.app.dataset.phase,'aim');
});

test('desktop Shift drag is discoverable and can be enabled mid-drag without moving aim or elevation',async()=>{
 const {map:E,frame,n,listeners}=await boot(1000,530,'mouse-shift-switch');E.start.fire('click');frame();
 const move=(kind,x,y,shiftKey=false)=>E.field.fire(kind,{pointerType:'mouse',pointerId:34,clientX:x,clientY:y,shiftKey});
 const key=(kind,shiftKey)=>listeners[kind]({key:'Shift',target:E.field,shiftKey,preventDefault(){}});
 const base=n.board;const oldAim=E.aimOut.textContent,oldPitch=E.pitchOut.textContent;
 key('keydown',true);assert.equal(E.app.dataset.viewMode,'ready');assert.equal(E.cameraMode.hidden,false);
 move('pointerdown',100,110,true);move('pointermove',190,60,true);frame();assert.notDeepEqual(n.board,base);
 assert.equal(E.aimOut.textContent,oldAim);assert.equal(E.pitchOut.textContent,oldPitch);assert.equal(E.app.dataset.viewMode,'drag');
 key('keyup',false);move('pointermove',235,85,false);frame();assert.equal(E.aimOut.textContent,oldAim);assert.equal(E.pitchOut.textContent,oldPitch);move('pointerup',235,85);assert.equal(E.app.dataset.viewMode,'off');assert.ok(E.cameraMode.hidden);
 E.viewHome.fire('click');frame();assert.deepEqual(n.board,base);
 move('pointerdown',100,110);move('pointermove',160,70);frame();assert.notEqual(E.aimOut.textContent,oldAim);assert.notEqual(E.pitchOut.textContent,oldPitch);
 const afterAim=E.aimOut.textContent,afterPitch=E.pitchOut.textContent;
 key('keydown',true);frame();assert.deepEqual(n.board,base,'pressing Shift without moving cannot jump the view');
 move('pointermove',240,170,true);frame();assert.notDeepEqual(n.board,base);assert.equal(E.aimOut.textContent,afterAim);assert.equal(E.pitchOut.textContent,afterPitch);
 key('keyup',false);move('pointerup',240,170);E.viewHome.fire('click');frame();assert.deepEqual(n.board,base);
 move('pointerdown',100,100);move('pointermove',150,100);move('pointerup',150,100);assert.notEqual(E.aimOut.textContent,afterAim,'normal drag resumes after release');
 assert.ok(html.includes('Shift＋ドラッグで視点移動。'));
});

test('official UI: third miss ends the match; totals, restart, and unlimited fixed-stage practice',async()=>{
 const {map:E,frame}=await boot(390,480,'official-summary');E.start.fire('click');
 assert.equal(E.stageHud.textContent,'STAGE 01 / 10');assert.match(E.livesHud.textContent,/残り 3/);
 const bad=()=>{E.pitchSlider.value=3;E.pitchSlider.fire('input');E.aimOk.fire('click');E.contactOk.fire('click');E.shoot.fire('click');for(let i=0;i<600&&E.app.dataset.phase==='flight';i++)frame()};
 const layout=E.situation.textContent;
 for(let i=0;i<3;i++){bad();assert.equal(E.app.dataset.phase,i===2?'summary':'result');if(i<2){assert.match(E.livesHud.textContent,new RegExp('残り '+(2-i)));E.again.fire('click');assert.equal(E.situation.textContent,layout)}}
 assert.equal(E.summary.hidden,false);assert.equal(E.summaryTitle.textContent,'ゲームオーバー');assert.equal(E.summaryGoals.textContent,'0/10');assert.equal(E.summaryShots.textContent,'3本');assert.equal(E.summaryRate.textContent,'0%');assert.equal(E.stageMark0.textContent,'×××');assert.equal(E.stageResult0.disabled,true);
 E.restartOfficial.fire('click');assert.equal(E.summary.hidden,true);assert.match(E.livesHud.textContent,/残り 3/);assert.equal(E.situation.textContent,layout);
 for(let i=0;i<3;i++){bad();if(i<2)E.again.fire('click')}E.summaryMenu.fire('click');assert.equal(E.app.dataset.phase,'title');
 E.practiceChoice.value='9';E.practiceStart.fire('click');assert.match(E.counter.textContent,/練習/);assert.equal(E.matchHud.hidden,true);let practice=E.situation.textContent;
 for(let i=0;i<4;i++){bad();assert.equal(E.app.dataset.phase,'result');E.again.fire('click');assert.equal(E.situation.textContent,practice)}
 E.menu.fire('click');assert.equal(E.app.dataset.phase,'title');E.start.fire('click');assert.equal(E.situation.textContent,layout);assert.match(E.livesHud.textContent,/残り 3/);
});

test('visible title button exits practice from aim, contact, power, shot, replay and result; official selection remains available',async()=>{
 const {map:E,frame}=await boot(320,340,'title-practice-exit');
 const practice=()=>{E.practiceChoice.value='0';E.practiceStart.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.equal(E.menu.hidden,false)};
 const exit=()=>{E.menu.fire('click');assert.equal(E.app.dataset.phase,'title');assert.equal(E.intro.hidden,false);assert.equal(E.quitDialog.hidden,true);assert.equal(E.menu.hidden,true)};
 practice();exit();
 practice();E.aimOk.fire('click');exit();
 practice();E.aimOk.fire('click');E.contactOk.fire('click');exit();
 practice();E.aimOk.fire('click');E.contactOk.fire('click');E.shoot.fire('click');assert.equal(E.app.dataset.phase,'flight');exit();frame(240);assert.equal(E.app.dataset.phase,'title');
 const goal=()=>{practice();E.aimSlider.value=-7;E.aimSlider.fire('input');E.pitchSlider.value=23;E.pitchSlider.fire('input');E.aimOk.fire('click');const z=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:z*.5,clientY:z*(.5-.46*.85)});E.disc.fire('pointerup');E.contactOk.fire('click');for(let i=0;i<160&&parseInt(E.powerValue.textContent)<64;i++)frame();E.shoot.fire('click');for(let i=0;i<600&&E.app.dataset.phase!=='replay';i++)frame();assert.equal(E.app.dataset.phase,'replay')};
 goal();exit();goal();E.skipReplay.fire('click');assert.equal(E.app.dataset.phase,'result');exit();
 E.start.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.match(E.counter.textContent,/公式戦/);assert.match(E.livesHud.textContent,/残り 3/);assert.equal(E.stageHud.textContent,'STAGE 01 / 10');
 assert.ok(html.includes('タイトルへ</button>'));
});
test('official title confirmation pauses moving gauge, cancellation keeps attempt, confirmation resets safely',async()=>{
 const {map:E,frame,keys}=await boot(390,480,'title-official-exit');E.start.fire('click');E.right.fire('click');E.aimOk.fire('click');E.contactOk.fire('click');frame(20);
 const val=E.powerValue.textContent;E.menu.fire('click');assert.equal(E.quitDialog.hidden,false);frame(30);assert.equal(E.powerValue.textContent,val);assert.equal(E.app.dataset.phase,'power');
 E.quitCancel.fire('click');assert.equal(E.quitDialog.hidden,true);frame(30);assert.notEqual(E.powerValue.textContent,val);assert.equal(E.app.dataset.phase,'power');
 E.menu.fire('click');keys('Escape');assert.equal(E.quitDialog.hidden,true);assert.equal(E.app.dataset.phase,'power');
 E.menu.fire('click');E.quitConfirm.fire('click');assert.equal(E.app.dataset.phase,'title');assert.equal(E.quitDialog.hidden,true);assert.ok(!E.intro.hidden);
 E.start.fire('click');assert.equal(E.aimOut.textContent,'正面 0°');assert.equal(E.stageHud.textContent,'STAGE 01 / 10');assert.match(E.livesHud.textContent,/残り 3/);
});

test('legacy drive link can leave dedicated drill and start official mode',async()=>{
 const {map:E}=await boot(390,480,'title-from-drive',false,'#drive');
 assert.equal(E.start.textContent,'壁越え練習を始める');E.start.fire('click');assert.match(E.counter.textContent,/練習/);assert.equal(E.practiceTip.hidden,false);
 E.menu.fire('click');assert.equal(E.app.dataset.phase,'title');assert.equal(E.start.textContent,'公式戦を始める ⚽');E.start.fire('click');assert.match(E.counter.textContent,/公式戦/);assert.equal(E.practiceTip.hidden,true);
});

test('title auto-demo renders moving game footage without beginning a match, pause and mode selection still work',async()=>{
 const {map:E,frame,n}=await boot(390,480,'attract-loop');
 frame(1);const board=n.board;assert.equal(E.app.dataset.phase,'title');assert.equal(E.app.dataset.demoPlaying,'true');assert.equal(E.intro.hidden,false);
 frame(400);assert.notDeepEqual(n.board,board,'the actual camera follows the ball in a title-only replay');assert.equal(E.app.dataset.phase,'title');assert.equal(E.outcome.hidden,true);
 E.demoToggle.fire('click');frame();const count=n.draw;frame(100);assert.equal(n.draw,count,'manual pause freezes demo rendering');assert.equal(E.app.dataset.demoPlaying,'false');
 E.demoToggle.fire('click');frame(30);assert.ok(n.draw>count);
 E.practiceChoice.value='9';E.practiceStart.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.match(E.counter.textContent,/練習/);assert.match(E.sceneName.textContent,/10/);
 E.menu.fire('click');assert.equal(E.app.dataset.phase,'title');E.start.fire('click');assert.equal(E.stageHud.textContent,'STAGE 01 / 10');assert.match(E.livesHud.textContent,/残り 3/);
 assert.ok(html.includes('id="practiceHeading">練習モード'));assert.ok(html.indexOf('id="practiceStart"')<html.indexOf('id="practiceChoice"'));
});

test('third official miss displays conspicuous game-over reason and continuously orbits the defeated player',async()=>{
 const {map:E,frame,n}=await boot(390,480,'defeat-cinematic');E.start.fire('click');
 for(let i=0;i<3;i++){E.pitchSlider.value=3;E.pitchSlider.fire('input');E.aimOk.fire('click');E.contactOk.fire('click');E.shoot.fire('click');for(let j=0;j<600&&E.app.dataset.phase==='flight';j++)frame();
  assert.equal(E.defeatBanner.hidden,i!==2);if(i<2)E.again.fire('click')
 }
 assert.equal(E.app.dataset.phase,'summary');assert.equal(E.app.dataset.defeated,'true');assert.match(E.defeatStage.textContent,/ステージ 1 で3回ミス/);assert.equal(E.summaryShots.textContent,'3本');
 frame(1);let draw=n.draw,board=n.board;frame(360);assert.ok(n.draw>draw+10);assert.notDeepEqual(n.board,board,'camera really revolves in the result view');
 E.restartOfficial.fire('click');assert.equal(E.defeatBanner.hidden,true);assert.equal(E.app.dataset.defeated,'false');assert.equal(E.livesHud.textContent,'残り 3 / 3 回');
});

test('official continue from stage 2 preserves stage 1 goal and replay, total shots and continuation count',async()=>{
 const {map:E,frame}=await boot(390,480,'official-continue');E.start.fire('click');
 const good=(aim,cy)=>{E.aimSlider.value=aim;E.aimSlider.fire('input');E.pitchSlider.value=23;E.pitchSlider.fire('input');E.aimOk.fire('click');const z=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:z*.5,clientY:z*(.5-.46*cy)});E.disc.fire('pointerup');E.contactOk.fire('click');for(let i=0;i<160&&parseInt(E.powerValue.textContent)<64;i++)frame();E.shoot.fire('click');for(let i=0;i<600&&E.app.dataset.phase==='flight';i++)frame();assert.equal(E.app.dataset.phase,'replay');E.skipReplay.fire('click');E.again.fire('click')};
 const miss=()=>{E.pitchSlider.value=3;E.pitchSlider.fire('input');E.aimOk.fire('click');E.contactOk.fire('click');E.shoot.fire('click');for(let i=0;i<600&&E.app.dataset.phase==='flight';i++)frame()};
 good(-7,.85);assert.equal(E.stageHud.textContent,'STAGE 02 / 10');const layout=E.situation.textContent;
 for(let n=0;n<2;n++){
  for(let i=0;i<3;i++){miss();if(i<2)E.again.fire('click')}
  assert.equal(E.app.dataset.phase,'summary');assert.equal(E.summaryGoals.textContent,'1/10');assert.equal(E.summaryShots.textContent,(4+3*n)+'本');assert.equal(E.summaryContinues.textContent,n+'回');
  assert.equal(E.restartOfficial.textContent,'同じステージから再開');assert.equal(E.stageMark0.textContent,'○');assert.equal(E.stageResult0.disabled,false);
  E.stageResult0.fire('click');assert.equal(E.app.dataset.phase,'replay');E.skipReplay.fire('click');assert.equal(E.app.dataset.phase,'summary');assert.equal(E.summaryContinues.textContent,n+'回');
  if(n===0){E.restartOfficial.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.equal(E.stageHud.textContent,'STAGE 02 / 10');assert.equal(E.livesHud.textContent,'残り 3 / 3 回');assert.equal(E.situation.textContent,layout);assert.equal(E.defeatBanner.hidden,true)}
 }
 assert.equal(E.stageMark1.textContent,'× 6本');assert.equal(E.summaryRate.textContent,'14.3%');
 E.restartOfficial.fire('click');assert.equal(E.app.dataset.phase,'aim');assert.equal(E.stageHud.textContent,'STAGE 02 / 10');good(8,.8);
 assert.equal(E.stageHud.textContent,'STAGE 03 / 10');
});

test('stage title: shown big at each official stage start, controls wait, retry does not repeat it, keys and exit clear it',async()=>{
 const {map:E,frame,keys}=await boot(390,480,'stage-intro');
 E.start.fire('click');assert.equal(E.stageIntro.hidden,false);assert.equal(E.stageIntroNumber.textContent,'STAGE 1');assert.match(E.stageIntroInfo.textContent,/18\.5 m.*壁 3 人/);assert.equal(E.deck.inert,true);
 keys('ArrowRight');assert.equal(E.aimOut.textContent,'正面 0°','arrow keys wait for the title');
 E.help.fire('click');frame(600);assert.equal(E.stageIntro.hidden,false,'help pauses it');E.dismiss.fire('click');
 frame(200);assert.equal(E.stageIntro.hidden,false);frame(80);assert.equal(E.stageIntro.hidden,true);assert.equal(E.deck.inert,false);
 const shoot=(aim,pitch,cx,cy,power)=>{E.aimSlider.value=aim;E.aimSlider.fire('input');E.pitchSlider.value=pitch;E.pitchSlider.fire('input');E.aimOk.fire('click');const z=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:z*(.5+.46*cx),clientY:z*(.5-.46*cy)});E.disc.fire('pointerup');E.contactOk.fire('click');for(let i=0;i<160&&parseInt(E.powerValue.textContent)<power;i++)frame();E.shoot.fire('click');for(let i=0;i<600&&E.app.dataset.phase==='flight';i++)frame()};
 shoot(0,3,0,0,5);assert.equal(E.app.dataset.phase,'result');E.again.fire('click');assert.equal(E.stageIntro.hidden,true,'same-stage retry goes straight to aiming');
 shoot(-7,23,0,.85,64);E.skipReplay.fire('click');E.again.fire('click');assert.equal(E.stageIntro.hidden,false);assert.equal(E.stageIntroNumber.textContent,'STAGE 2');
 keys(' ');assert.equal(E.stageIntro.hidden,true);assert.equal(E.app.dataset.phase,'aim','Space only skips the title');
 for(let i=0;i<3;i++){shoot(0,3,0,0,5);if(i<2)E.again.fire('click')}E.restartOfficial.fire('click');assert.equal(E.stageIntro.hidden,false);assert.equal(E.stageIntroNumber.textContent,'STAGE 2');
 E.menu.fire('click');E.quitConfirm.fire('click');assert.equal(E.app.dataset.phase,'title');assert.equal(E.stageIntro.hidden,true);assert.equal(E.deck.inert,false);
 E.practiceChoice.value='4';E.practiceStart.fire('click');assert.equal(E.stageIntro.hidden,true,'practice starts immediately');
});

test('stage title HUD: a scoring kick looks like any other until the ball is in, then says クリア！',async()=>{
 const {map:E,frame}=await boot(390,480,'clear-timing');E.start.fire('click');
 const shoot=(aim,pitch,cy,power)=>{E.aimSlider.value=aim;E.aimSlider.fire('input');E.pitchSlider.value=pitch;E.pitchSlider.fire('input');E.aimOk.fire('click');const z=E.disc.getBoundingClientRect().width;E.disc.fire('pointerdown',{clientX:z*.5,clientY:z*(.5-.46*cy)});E.disc.fire('pointerup');E.contactOk.fire('click');for(let i=0;i<160&&parseInt(E.powerValue.textContent)<power;i++)frame();E.shoot.fire('click');
  const before=new Set(),after=new Set();for(let i=0;i<600&&E.app.dataset.phase==='flight';i++){(E.event.hidden?before:after).add(E.livesHud.textContent);frame()}return [[...before],[...after]]};
 assert.deepEqual(shoot(0,3,0,5),[['残り 2 / 3 回'],['残り 2 / 3 回']]);E.again.fire('click');
 assert.deepEqual(shoot(-7,23,.85,64),[['残り 1 / 3 回'],['クリア！']]);
 assert.equal(E.app.dataset.phase,'replay');frame(5);assert.equal(E.livesHud.textContent,'クリア！');
 E.skipReplay.fire('click');assert.equal(E.livesHud.textContent,'クリア！');E.again.fire('click');assert.equal(E.livesHud.textContent,'残り 3 / 3 回');
});
