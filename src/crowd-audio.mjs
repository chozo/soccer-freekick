// Non-musical stadium atmosphere. One loop + one replaceable goal cheer, mixed with SFX.
// Unlock the audio context only from a player gesture (including iOS Safari).
export class CrowdAudio {
 constructor({Context=globalThis.window?.AudioContext||globalThis.window?.webkitAudioContext,read=url=>fetch(url).then(r=>{if(!r.ok)throw Error('audio asset');return r.arrayBuffer()})}={}){
  this.Context=Context;this.enabled=true;this.visible=true;this.phase='title';this.ctx=null;this.loop=null;this.cheer=null;this.buffers={};this.pending=null;this.generation=0;
  // Fetch ahead of the first tap; decoding waits for a context. Failure leaves the game playable.
  this.assets=Context?Promise.allSettled(['stadium','goal'].map(async k=>[k,await read(new URL('../assets/sounds/'+(k==='goal'?'goal-cheer-v15':k)+'.wav',import.meta.url))])):null;
 }
 unlock(){
  if(!this.enabled||!this.visible||!this.Context)return;
  try{
   if(!this.ctx){
    const c=this.ctx=new this.Context();this.master=c.createGain();this.master.gain.value=.94;
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-5;limiter.knee.value=5;limiter.ratio.value=8;limiter.attack.value=.003;limiter.release.value=.20;this.master.connect(limiter);limiter.connect(c.destination);this.bed=c.createGain();this.bed.gain.value=this.level();this.bed.connect(this.master);
    this.pending=this.assets.then(async list=>{
     await Promise.allSettled(list.filter(x=>x.status==='fulfilled').map(async x=>{const [k,b]=x.value;this.buffers[k]=await c.decodeAudioData(b)}));
     if(this.enabled&&this.visible)this.startLoop();
    });
   }
   if(this.ctx.state==='suspended'||this.ctx.state==='interrupted')this.ctx.resume().catch(()=>{});
   this.fade(this.master,this.enabled ? .94 : 0,.06);this.startLoop();
  }catch{/* Sound never blocks the kick. */}
 }
 fade(node,value,seconds=.18){if(!node||!this.ctx)return;const p=node.gain,t=this.ctx.currentTime;p.cancelScheduledValues(t);p.setTargetAtTime(value,t,seconds/3)}
 level(){return ({title:.48,aim:.66,contact:.66,power:.76,flight:.92,replay:.60,result:.66,celebration:.85})[this.phase]??.66}
 startLoop(){
  if(this.loop||!this.enabled||!this.visible||!this.buffers.stadium||!this.ctx)return;
  try{let source=this.ctx.createBufferSource();source.buffer=this.buffers.stadium;source.loop=true;source.connect(this.bed);source.start();this.loop=source}catch{}
 }
 stopCheer(seconds=.20){
  const old=this.cheer;if(!old)return;this.cheer=null;this.fade(old.gain,0,seconds);this.fade(this.bed,this.level(),.48);
  try{old.source.stop(this.ctx.currentTime+seconds+.04)}catch{}
 }
 setPhase(phase,cut=false){if(cut||phase!==this.phase){if(cut||phase==='aim'||phase==='replay'||phase==='title'){this.generation++;this.stopCheer()}this.phase=phase;this.fade(this.bed,this.cheer?this.level()*.20:this.level(),.40)}}
 cancelCheer(){this.generation++;this.stopCheer(.32)}
 setEnabled(on){
  this.enabled=Boolean(on);this.generation++;if(!on){this.stopCheer(.09);this.fade(this.master,0,.06);
   if(this.loop){try{this.loop.stop(this.ctx.currentTime+.09)}catch{}this.loop=null}
  }else this.unlock();
 }
 setVisible(on){
  this.visible=Boolean(on);this.generation++;
  if(!this.ctx)return;
  if(!on){this.stopCheer(.05);this.ctx.suspend().catch(()=>{})}
  else if(this.enabled)this.unlock();
 }
 effect(type){
  if(!this.enabled||!this.visible||!this.ctx)return;
  if(type==='goal'){
   const generation=++this.generation;
   const play=()=>{
    if(generation!==this.generation||!this.enabled||!this.visible||!this.buffers.goal)return;
    this.stopCheer(.09);
    const c=this.ctx,source=c.createBufferSource(),gain=c.createGain();source.buffer=this.buffers.goal;gain.gain.value=1.12;source.connect(gain);gain.connect(this.master);
    const voice={source,gain};this.cheer=voice;this.fade(this.bed,this.level()*.20,.08);source.onended=()=>{if(this.cheer===voice){this.cheer=null;this.fade(this.bed,this.level(),.48)}source.disconnect();gain.disconnect()};source.start();
   };
   try{if(this.buffers.goal)play();else if(this.pending){const started=this.ctx.currentTime;this.pending.then(()=>{if(this.ctx.currentTime-started<.35)play()}).catch(()=>{})}}catch{}
   return;
  }
  try{const c=this.ctx;
   const notes=type==='kick'?[145,68]:type==='miss'?[190,126]:[436];
   notes.forEach((hz,i)=>{let o=c.createOscillator(),v=c.createGain(),t=c.currentTime+i*.028;o.type=type==='kick'?'triangle':'sine';o.frequency.setValueAtTime(hz,t);if(type==='kick')o.frequency.exponentialRampToValueAtTime(42,t+.11);v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(type==='kick'?.14:.048,t+.013);v.gain.exponentialRampToValueAtTime(.0001,t+.19);o.connect(v);v.connect(this.master);o.start(t);o.stop(t+.21);o.onended=()=>{o.disconnect();v.disconnect()}});
  }catch{}
 }
}
