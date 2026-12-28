// 撮影用の入口 window.__game。ゲームは画面のボタン・スライダーを通してだけ操作する。
import {CrowdAudio} from '/src/crowd-audio.mjs';
const el=id=>document.getElementById(id),clock=window.__clock;

// 音は鳴らさず、呼び出しを記録して書き出し時に鳴らし直す。音量などの値は crowd-audio.mjs と同じ。
let calls=[],phase='title';
const P=CrowdAudio.prototype,level=p=>P.level.call({phase:p});
P.unlock=()=>{};
P.setPhase=function(p,cut=false){if(cut||p!==phase){calls.push({name:'phase',args:[p,cut||['aim','replay','title'].includes(p)]});phase=p}};
P.cancelCheer=()=>calls.push({name:'cancel',args:[]});
P.effect=type=>calls.push({name:'effect',args:[type]});
const buffers={},decoder=new OfflineAudioContext(2,1,44100);
const ready=Promise.all([['stadium','stadium'],['goal','goal-cheer-v15']].map(async([k,f])=>{
 buffers[k]=await decoder.decodeAudioData(await(await fetch('/assets/sounds/'+f+'.wav')).arrayBuffer())}));

let mix=null;
const fade=(node,v,t,sec=.18)=>{node.gain.cancelScheduledValues(t);node.gain.setTargetAtTime(v,t,sec/3)};
function open(c){
 const master=c.createGain(),limit=c.createDynamicsCompressor(),bed=c.createGain(),loop=c.createBufferSource();
 master.gain.value=.94;limit.threshold.value=-5;limit.knee.value=5;limit.ratio.value=8;limit.attack.value=.003;limit.release.value=.2;
 bed.gain.value=level('aim');loop.buffer=buffers.stadium;loop.loop=true;loop.connect(bed).connect(master).connect(limit).connect(c.destination);loop.start(0);
 return {c,master,bed,cheer:null,phase:'aim'};
}
function stopCheer(t,sec=.2){const v=mix.cheer;if(!v)return;mix.cheer=null;fade(v.gain,0,t,sec);v.source.stop(t+sec+.04);fade(mix.bed,level(mix.phase),t,.48)}
function render(c,name,args,t){
 if(mix?.c!==c)mix=open(c);
 if(mix.cheer&&mix.cheer.end<=t)mix.cheer=null;
 if(name==='phase'){if(args[1])stopCheer(t);mix.phase=args[0];fade(mix.bed,level(mix.phase)*(mix.cheer?.2:1),t,.4);return}
 if(name==='cancel'){stopCheer(t,.32);return}
 if(name==='fadeOut'){fade(mix.master,0,t,args[0]);return}
 if(args[0]==='goal'){
  stopCheer(t,.09);const source=c.createBufferSource(),gain=c.createGain();source.buffer=buffers.goal;gain.gain.value=1.12;
  source.connect(gain).connect(mix.master);source.start(t);mix.cheer={source,gain,end:t+source.buffer.duration};fade(mix.bed,level(mix.phase)*.2,t,.08);return;
 }
 const kick=args[0]==='kick';
 (kick?[145,68]:args[0]==='miss'?[190,126]:[436]).forEach((hz,i)=>{
  const o=c.createOscillator(),v=c.createGain(),s=t+i*.028;o.type=kick?'triangle':'sine';o.frequency.setValueAtTime(hz,s);
  if(kick)o.frequency.exponentialRampToValueAtTime(42,s+.11);
  v.gain.setValueAtTime(.0001,s);v.gain.exponentialRampToValueAtTime(kick?.14:.048,s+.013);v.gain.exponentialRampToValueAtTime(.0001,s+.19);
  o.connect(v).connect(mix.master);o.start(s);o.stop(s+.21);
 });
}

// 指の位置を示す半透明の丸。操作している場所が分かるように、動画の中だけで出す。
const dot=document.createElement('div');
dot.style.cssText='position:fixed;z-index:9999;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;background:rgba(255,255,255,.42);border:2px solid rgba(255,255,255,.9);box-shadow:0 1px 6px rgba(0,0,0,.45);pointer-events:none';
dot.hidden=true;document.body.append(dot);
const show=(x,y)=>{dot.hidden=false;dot.style.left=x+'px';dot.style.top=y+'px'};
const center=id=>{const r=el(id).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
let armed=null;
const api={
 manual(){},
 step(dt){clock.advance(dt);
  if(armed!==null&&el('app').dataset.phase==='power'&&parseInt(el('powerValue').textContent)>=armed){armed=null;el('shoot').click()}},
 state:()=>({phase:el('app').dataset.phase,intro:!el('stageIntro').hidden,ended:!el('event').hidden,result:el('event').textContent,stage:el('stageHud').textContent}),
 click(id){el(id).click()},
 point(id){show(...center(id))},
 release(){dot.hidden=true},
 value:id=>Number(el(id).value),
 slide(id,v,finger=true){const e=el(id);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));
  if(finger){const r=e.getBoundingClientRect(),u=(v-e.min)/(e.max-e.min);show(r.left+10+(r.width-20)*u,r.top+r.height/2)}},
 disc(cx,cy,type,finger=true){const e=el('disc'),r=e.getBoundingClientRect(),x=r.left+r.width*(.5+.46*cx),y=r.top+r.height*(.5-.46*cy);
  e.setPointerCapture=()=>{};e.dispatchEvent(new PointerEvent(type,{pointerId:7,clientX:x,clientY:y,bubbles:true}));if(finger)show(x,y)},
 // パワーがこの値（%）に届いたコマで「蹴る！」を押す。
 arm(v){armed=v},
 audio:{capture(){},drain(){const c=calls;calls=[];return c},render,resync(){calls.push({name:'phase',args:[phase,true]})},fadeOut(s){calls.push({name:'fadeOut',args:[s]})}}
};
await ready;window.__game=api;
