// A silent attract loop using the exact simulation, motion rig and replay camera.
// This state never touches the playable Game, tally, selected practice or audio.
import{scenario,simulate,clamp}from'./physics.mjs';
import{KICK_TIME}from'./kinematics.mjs';
const shots=Object.freeze([
 {seed:0,aim:-7,elevation:23,cx:0,cy:.85,power:.64,angle:1},
 {seed:22,aim:2,elevation:19,cx:-.6,cy:.4,power:.64,angle:2},
 {seed:57,aim:8,elevation:23,cx:0,cy:.8,power:.64,angle:0},
 {seed:11,aim:8,elevation:23,cx:0,cy:.8,power:.64,angle:1}
]);
export class TitleDemo{
 constructor(){this.clips=shots.map(({seed,angle,...kick})=>{const s=scenario(seed),shot=simulate(s,kick);return{...kick,s,shot,phase:'replay',replayIndex:angle,duration:KICK_TIME+shot.end.t+.90}});this.reset()}
 reset(){this.index=0;this.age=0}
 tick(dt){this.age+=clamp(dt,0,.06)*.82;let changed=false;
  while(this.age>=this.clips[this.index].duration){this.age-=this.clips[this.index].duration;this.index=(this.index+1)%this.clips.length;changed=true}
  return changed
 }
 get state(){return {...this.clips[this.index],age:this.age,displayAge:this.age,prev:null,trace:false}}
}
