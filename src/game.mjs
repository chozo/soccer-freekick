import{KICK_TIME}from'./kinematics.mjs';
import {scenario,clamp,contact,powerAt,simulate,RESULT,MIN_ELEVATION,MAX_ELEVATION,START_ELEVATION} from './physics.mjs';
import {OFFICIAL_STAGES,stageScenario} from './stages.mjs';
export {OFFICIAL_STAGES,stageScenario};
export const REPLAY_SPEED=.55;
export const MAX_TRIES=3;
export const REPLAY_ANGLES=[
 {id:'goal',label:'ゴール裏',description:'ゴール裏の寄り映像で、飛びつきとネットの揺れを。'},
 {id:'kicker',label:'キッカー側',description:'足元のキックからボールを追いかける。'},
 {id:'side',label:'サイド',description:'ピッチの低い位置から、壁越えと落下を追う。'}
];
export class Game{
 constructor(seed){this.initialSeed=seed>>>0;this.seed=this.initialSeed;this.mode='practice';this.practiceStage=null;this.shots=0;this.continues=0;this.records=[];this.summaryReplay=null;this.round=1;this.goals=0;this.tries=1;this.s=scenario(this.seed);this.phase='title';this.clearAim();this.prev=null;this.shot=null;this.age=0;this.replayAge=0;this.replayIndex=0;this.celebrationAge=0;this.defeatAge=0;this.championAge=0;this.clock=0;this.modal=false;this.trace=true}
 clearAim(){this.aim=0;this.cx=0;this.cy=0;this.elevation=START_ELEVATION;this.power=0}
 start(){if(this.phase==='title')this.phase='aim'}
 resetRun(mode,stage=null){
  this.mode=mode;this.practiceStage=stage;this.round=1;this.goals=0;this.shots=0;this.continues=0;this.records=[];this.summaryReplay=null;
  this.seed=this.initialSeed;
  this.s=mode==='official'?stageScenario(0):stage===null?scenario(this.seed):stageScenario(stage);this.tries=1;this.prev=null;this.resetShot();this.clearAim();this.phase='aim';
 }
 beginOfficial(){this.resetRun('official')}
 beginPractice(stage=null){this.resetRun('practice',stage)}
 resetShot(){this.age=0;this.replayAge=0;this.replayIndex=0;this.celebrationAge=0;this.defeatAge=0;this.championAge=0;this.shot=null;this.kick=null;this.clock=0;this.power=0}
 menu(){this.resetRun('practice');this.phase='title'}
 get official(){return this.mode==='official'}
 get remaining(){return this.official?Math.max(0,MAX_TRIES-this.tries+(this.phase==='aim'||this.phase==='contact'||this.phase==='power'?1:0)):Infinity}
 get complete(){return this.official&&this.goals===OFFICIAL_STAGES.length}
 get champion(){return this.phase==='summary'&&this.complete}
 get defeated(){return this.phase==='summary'&&this.official&&!this.complete&&!!this.shot&&!this.shot.goal&&this.tries>=MAX_TRIES}
 // A continuation replenishes only the current stage's three-shot allowance.
 // Preserve the entire match history and the last failed trajectory for correction.
 continueOfficial(){
  if(this.modal||!this.defeated)return false;
  const record=this.records[this.round-1];record.continues=(record.continues||0)+1;this.continues++;
  this.prev={shot:this.shot,kick:{...this.kick}};this.tries=1;this.resetShot();this.phase='aim';return true
 }
 get accuracy(){return this.shots?Math.round(1000*this.goals/this.shots)/10:0}
 get terminal(){return this.official&&(this.complete||(!this.shot?.goal&&this.tries>=MAX_TRIES))}
 repeatPractice(){if(this.official||this.modal||this.phase!=='result')return false;
  this.prev={shot:this.shot,kick:{...this.kick}};this.tries++;this.resetShot();this.phase='aim';return true
 }
 replayRecorded(index){
  if(this.modal||this.phase!=='summary')return false;
  const r=this.records[index]?.goal;if(!r)return false;
  this.summaryReplay={s:this.s,shot:this.shot,kick:this.kick,age:this.age,round:this.round,tries:this.tries,aim:this.aim,elevation:this.elevation,cx:this.cx,cy:this.cy,power:this.power,celebrationAge:this.celebrationAge};
  this.s=r.s;this.shot=r.shot;this.kick=r.kick;Object.assign(this,r.kick);this.round=index+1;this.tries=(this.records[index].attempts.length-1)%MAX_TRIES+1;this.startReplay();return true
 }
 recordShot(){
  this.shots++;if(this.shot.goal)this.goals++;
  if(this.official){const i=this.round-1,r=this.records[i]??(this.records[i]={attempts:[],goal:null,continues:0});
   r.attempts.push(this.shot.kind);if(this.shot.goal)r.goal={s:this.s,shot:this.shot,kick:{...this.kick}};
  }
 }
 turn(angle){if(this.phase==='aim'&&!this.modal)this.aim=Math.round(clamp(angle,-29,29)*2)/2}
 pitch(angle){if(this.phase==='aim'&&!this.modal)this.elevation=Math.round(clamp(angle,MIN_ELEVATION,MAX_ELEVATION)*2)/2}
 hit(x,y){if(this.phase==='contact'&&!this.modal){let q=contact(x,y);this.cx=q.x;this.cy=q.y}}
 advance(){if(this.modal)return false;
 if(this.phase==='title')this.start();
 else if(this.phase==='aim')this.phase='contact';
 else if(this.phase==='contact'){this.clock=0;this.power=0;this.phase='power'}
 else if(this.phase==='power'){this.kick={aim:this.aim,elevation:this.elevation,cx:this.cx,cy:this.cy,power:this.power};this.shot=simulate(this.s,this.kick);this.phase='flight';this.age=0;this.replayAge=0;this.replayIndex=0;this.celebrationAge=0}
 else if(this.phase==='replay')this.showResult();
 else if(this.phase==='result'){
  if(this.terminal){this.phase='summary';return true}
  if(this.shot.goal){
   if(!this.official&&this.practiceStage!==null)return this.repeatPractice();
   if(this.official)this.round++;
   else if(this.practiceStage===null){this.round++;this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0}
   this.s=this.official?stageScenario(this.round-1):scenario(this.seed);this.tries=1;this.prev=null;this.clearAim()
  }
  else{this.prev={shot:this.shot,kick:{...this.kick}};this.tries++;this.power=0}
  this.resetShot();this.phase='aim'
 }else return false;return true
 }
 showResult(){
  if(this.summaryReplay){Object.assign(this,this.summaryReplay);this.summaryReplay=null;this.phase='summary';return}
  this.celebrationAge=0;this.phase='result'
 }
 startReplay(){this.replayIndex=0;this.replayAge=0;this.celebrationAge=0;this.phase='replay'}
 replayAgain(){if(this.modal||this.phase!=='result'||!this.shot?.goal)return false;this.startReplay();return true}
 nextReplayAngle(){if(this.modal||this.phase!=='replay')return false;
  if(this.replayIndex+1>=REPLAY_ANGLES.length){this.showResult()}else{this.replayIndex++;this.replayAge=0}return true
 }
 get replayDuration(){return KICK_TIME+(this.shot?.end.t||0)+.94}
 back(){if(this.modal)return;if(this.phase==='power')this.phase='contact';else if(this.phase==='contact')this.phase='aim'}
 tick(dt){if(this.modal)return;dt=clamp(dt,0,.06);
 if(this.phase==='power'){this.clock+=dt;this.power=powerAt(this.clock)}
 if(this.phase==='flight'){this.age=Math.min(this.age+dt,KICK_TIME+this.shot.end.t+1.13);if(this.age>=KICK_TIME+this.shot.end.t+1.13){
  this.recordShot();if(this.shot.goal)this.startReplay();else if(this.terminal){this.defeatAge=0;this.phase='summary'}else this.showResult();
 }}else if(this.phase==='replay'){this.replayAge=Math.min(this.replayAge+dt*REPLAY_SPEED,this.replayDuration);if(this.replayAge>=this.replayDuration)this.nextReplayAngle()}else if(this.phase==='result'&&this.shot?.goal){this.celebrationAge+=dt}else if(this.defeated){this.defeatAge+=dt}else if(this.champion){this.championAge+=dt}
 }
 get displayAge(){return this.phase==='replay'?this.replayAge:this.age}
}
export const describeAim=a=>Math.abs(a)<.25?'正面 0°':(a<0?'左 ':'右 ')+Math.abs(a)+'°';
export function describeContact(x,y){
 const parts=[];if(Math.abs(y)>.12)parts.push(y>0?'ドライブ（落ちる）':'バックスピン（伸びる）');
 if(Math.abs(x)>.12)parts.push((x<0?'右':'左')+(Math.abs(x)>.60?'に強く曲がる':'に曲がる'));
 return parts.length?parts.join(' ＋ '):'ほぼ無回転';
}
// Arrows express the visible bend, not the off-centre contact direction.
export const bendArrow=(x,y)=>{const h=Math.abs(x)>.12?Math.sign(-x):0,v=Math.abs(y)>.12?Math.sign(-y):0;return (v>0?['↖','↑','↗']:v<0?['↙','↓','↘']:['←','・','→'])[h+1]};
