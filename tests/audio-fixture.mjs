export class FakeAudioContext {
 static instances=[];
 constructor(){this.currentTime=0;this.state='suspended';this.sources=[];this.oscillators=[];this.gains=[];this.destination={};FakeAudioContext.instances.push(this)}
 param(value=0){return {value,events:[],cancelScheduledValues(){},setTargetAtTime(v){this.value=v;this.events.push(v)},setValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}}}
 node(){return {connect(){},disconnect(){}}}
 createGain(){let g={...this.node(),gain:this.param(1)};this.gains.push(g);return g}
 createDynamicsCompressor(){return {...this.node(),threshold:this.param(),knee:this.param(),ratio:this.param(),attack:this.param(),release:this.param()}}
 createBufferSource(){let n={...this.node(),loop:false,buffer:null,started:false,stopped:false,start(){this.started=true},stop(){this.stopped=true}};this.sources.push(n);return n}
 createOscillator(){let n={...this.node(),frequency:this.param(),start(){},stop(){}};this.oscillators.push(n);return n}
 async decodeAudioData(b){return {id:new Uint8Array(b)[0]}}
 async suspend(){this.state='suspended'}
 async resume(){this.state='running'}
}
export const soundBytes=url=>new Uint8Array([String(url).includes('stadium')?1:2]).buffer;
