import test from'node:test';import assert from'node:assert/strict';
import{readFileSync}from'node:fs';import{CrowdAudio}from'../src/crowd-audio.mjs';import{FakeAudioContext,soundBytes}from'./audio-fixture.mjs';
test('crowd is gesture-unlocked; one loop, stronger independent goal voice, cuts and mute stop old sounds',async()=>{
 const a=new CrowdAudio({Context:FakeAudioContext,read:async u=>soundBytes(u)});
 assert.equal(a.ctx,null);a.setPhase('aim');a.unlock();await a.pending;const c=a.ctx;
 assert.equal(c.state,'running');assert.equal(c.sources.length,1);assert.equal(c.sources[0].loop,true);assert.equal(c.sources[0].buffer.id,1);
 a.unlock();a.setPhase('flight');assert.equal(c.sources.length,1);assert.ok(a.bed.gain.value>.8);
 a.effect('goal');assert.equal(c.sources.length,2);assert.equal(c.sources[1].buffer.id,2);assert.equal(c.sources[1].loop,false);assert.ok(a.cheer.gain.gain.value>1);assert.ok(a.bed.gain.value<.25,'duck synthetic crowd under recorded goal roar');
 const first=a.cheer;a.setPhase('replay',true);assert.equal(first.source.stopped,true);assert.equal(a.cheer,null);assert.equal(a.loop.stopped,false);assert.ok(a.bed.gain.value>.5,'ambient crowd returns after replay cut');
 a.effect('goal');const next=a.cheer;a.effect('goal');assert.equal(next.source.stopped,true);
 a.cancelCheer();assert.equal(a.cheer,null);
 a.setEnabled(false);assert.equal(c.sources[0].stopped,true);assert.equal(a.master.gain.value,0);const n=c.sources.length;a.effect('goal');assert.equal(c.sources.length,n);
 a.setEnabled(true);assert.equal(c.sources.length,n+1);assert.equal(a.loop.loop,true);
 a.effect('goal');a.setVisible(false);assert.equal(c.state,'suspended');assert.equal(a.cheer,null);a.setVisible(true);assert.equal(c.state,'running');assert.equal(c.sources.filter(s=>s.loop&&!s.stopped).length,1);
});
test('a muted or skipped pending goal is not played late, missing assets do not interrupt gameplay',async()=>{
 let resolve;const wait=new Promise(r=>resolve=r);
 const a=new CrowdAudio({Context:FakeAudioContext,read:async u=>{await wait;return soundBytes(u)}});
 a.unlock();a.effect('goal');a.setPhase('replay',true);resolve();await a.pending;
 assert.equal(a.ctx.sources.length,1);assert.equal(a.cheer,null);
 const broken=new CrowdAudio({Context:FakeAudioContext,read:async()=>{throw Error('unavailable')}});broken.unlock();await broken.pending;broken.effect('goal');broken.effect('kick');assert.equal(broken.ctx.sources.length,0);assert.equal(broken.ctx.oscillators.length,2);
});
function analyze(name){
 const b=readFileSync(new URL('../assets/sounds/'+name+'.wav',import.meta.url));
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');assert.equal(b.readUInt16LE(22),2);assert.equal(b.readUInt32LE(24),24000);
 let sum=0,peak=0,n=0;for(let i=44;i<b.length;i+=2){let x=b.readInt16LE(i)/32768;sum+=x*x;peak=Math.max(peak,Math.abs(x));n++}
 return{rms:Math.sqrt(sum/n),peak,duration:n/48000,b};
}
test('PCM asset checks: continuous stereo bed, goal roar over 6 dB louder with fade-in and fade-out',()=>{
 const a=analyze('stadium'),b=analyze('goal-cheer-v15');assert.ok(a.duration>20);assert.ok(b.duration>5);assert.ok(b.rms/a.rms>2);assert.ok(b.peak<.94);
 for(let c=0;c<2;c++){assert.ok(Math.abs(a.b.readInt16LE(44+c*2)-a.b.readInt16LE(a.b.length-4+c*2))<5000,'loop seam');assert.ok(Math.abs(b.b.readInt16LE(44+c*2))<100);assert.ok(Math.abs(b.b.readInt16LE(b.b.length-4+c*2))<100)}
});

test('recorded goal cue has a sustained roar instead of isolated percussion transients',()=>{
 const {b}=analyze('goal-cheer-v15');
 function section(from,to){let sum=0,peak=0,n=0;for(let i=44+Math.floor(from*24000)*4;i<44+Math.floor(to*24000)*4;i+=2){const x=b.readInt16LE(i)/32768;sum+=x*x;peak=Math.max(peak,Math.abs(x));n++}return {rms:Math.sqrt(sum/n),peak}}
 const first=section(.1,1.1),tail=section(5.9,6.1);
 assert.ok(first.rms>.21);assert.ok(first.peak/first.rms<4.1,'sustained voice, low crest factor');assert.ok(tail.rms<first.rms*.25);
});
