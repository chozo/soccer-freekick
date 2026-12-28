import{CrowdAudio}from'./crowd-audio.mjs';
import{KICK_TIME}from'./kinematics.mjs';
import{Inspection}from'./inspection.mjs';
import{TitleDemo}from'./title-demo.mjs';
import {Game,describeAim,describeContact,bendArrow,REPLAY_ANGLES,OFFICIAL_STAGES,MAX_TRIES} from './game.mjs';import{clamp,RESULT}from'./physics.mjs';import{Scene,KeeperMonitor}from'./scene.mjs';
const get=id=>document.getElementById(id);
// Optional shareable drill: same physics, keeper and controls as any random kick.
let driveDrill=globalThis.location?.hash==='#drive';
let seed=driveDrill?0:crypto.getRandomValues(new Uint32Array(1))[0];
const g=new Game(seed),scene=new Scene(get('field')),monitor=new KeeperMonitor(get('keeperView'),get('keeperStatus'));
let dirty=true,last=performance.now(),lastPaint=-Infinity,lastKick=false,lastHit=false,paused=false,focusBack=null,shiftHeld=false,quitPending=false;
const view=new Inspection(),crowd=new CrowdAudio(),titleDemo=new TitleDemo();
let demoPlaying=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
function demoLabel(){get('demoToggle').textContent=demoPlaying?'デモを一時停止':'デモを再生';get('app').dataset.demoPlaying=String(demoPlaying)}
get('demoToggle').addEventListener('click',()=>{if(g.phase!=='title'||g.modal)return;demoPlaying=!demoPlaying;demoLabel();dirty=true;last=performance.now()});
demoLabel();
let sound=true;
try{sound=localStorage.getItem('free-kick.sound')!=='off'}catch{}
if(!sound)crowd.setEnabled(false);
function soundLabel(){get('sound').setAttribute('aria-label','声援・効果音を'+(sound?'オフ':'オン')+'にする');get('sound').setAttribute('aria-pressed',String(sound))}
soundLabel();
if(driveDrill){get('start').textContent='壁越え練習を始める';get('officialNote').textContent='固定18.5m ／ 回数無制限';get('practiceChoice').value='0'}
for(let i=0;i<OFFICIAL_STAGES.length;i++){
 get('stageResult'+i).addEventListener('click',()=>{crowd.unlock();if(g.replayRecorded(i)){resetAudioCut();show()}});
}
function showSummary(){
 get('summaryTitle').textContent=g.complete?'全ステージクリア！':'ゲームオーバー';
 get('summaryReason').textContent=g.complete?'10ステージをすべて突破！':'ステージ '+g.round+' で3回ミス（'+RESULT[g.shot.kind][1]+'）';
 if(g.defeated)get('defeatStage').textContent='ステージ '+g.round+' で3回ミス';
 get('summaryGoals').textContent=g.goals+'/'+OFFICIAL_STAGES.length;
 get('summaryShots').textContent=g.shots+'本';
 get('summaryRate').textContent=g.accuracy+'%';
 get('summaryContinues').textContent=g.continues+'回';
 hidden('summaryContinueNote',g.continues===0);
 get('restartOfficial').textContent=g.defeated?'同じステージから再開':'もう一度公式戦';
 for(let i=0;i<OFFICIAL_STAGES.length;i++){
  const r=g.records[i],b=get('stageResult'+i),m=get('stageMark'+i);
  m.textContent=r?(r.attempts.length<=MAX_TRIES?r.attempts.map(k=>k==='goal'?'○':'×').join(''):(r.goal?'○ ':'× ')+r.attempts.length+'本'):'－';
  b.dataset.status=r?(r.goal?'goal':'miss'):'unplayed';b.disabled=!r?.goal;
  b.setAttribute('aria-label','ステージ '+(i+1)+'：'+(r?r.attempts.length+'回挑戦、コンティニュー '+(r.continues||0)+'回、'+(r.goal?'クリア。リプレイ再生':'失敗'):'未挑戦'));
 }
 get('announce').textContent=get('summaryTitle').textContent+'。'+(g.defeated?'ステージ '+g.round+' で3回ミス。':'')+g.goals+'ゴール、成功率 '+g.accuracy+'%、コンティニュー '+g.continues+'回';
}
function begin(official,stage=null){if(g.modal)return;crowd.unlock();if(official)g.beginOfficial();else g.beginPractice(stage);view.reset();resetAudioCut();beep('click');show();get('announce').textContent=official?'公式戦を開始。蹴る方向を決める':'練習を開始。蹴る方向を決める';if(official)startStageIntro();else endStageIntro()}
// Large stage title over the pitch before each official stage. The kick controls stay
// inert until it finishes; a tap or Space/Enter skips it. Same-stage retries do not repeat it.
const STAGE_INTRO=2.1,STAGE_INTRO_EXIT=.3;let introLeft=0;
function startStageIntro(){
 const last=g.round===OFFICIAL_STAGES.length;introLeft=STAGE_INTRO;
 get('stageIntroNumber').textContent='STAGE '+g.round;get('stageIntroLabel').textContent=last?'FINAL STAGE':'OFFICIAL MATCH';
 get('stageIntroInfo').textContent='ゴールまで '+g.s.distance.toFixed(1)+' m　／　壁 '+g.s.wall.length+' 人';
 get('stageIntro').dataset.leaving='false';get('stageIntro').dataset.final=String(last);hidden('stageIntro',false);get('app').dataset.intro='true';get('deck').inert=true;
 get('announce').textContent='ステージ '+g.round+(last?'、最終ステージ':'');
}
function endStageIntro(){
 if(!introLeft&&get('stageIntro').hidden)return;
 introLeft=0;hidden('stageIntro',true);get('app').dataset.intro='false';get('deck').inert=false;
}
function tickStageIntro(dt){
 if(!introLeft||g.modal)return;introLeft=Math.max(0,introLeft-Math.min(dt,.1));
 if(introLeft<=STAGE_INTRO_EXIT)get('stageIntro').dataset.leaving='true';
 if(!introLeft)endStageIntro();
}
get('stageIntro').addEventListener('click',endStageIntro);
function startMode(){begin(!driveDrill,driveDrill?0:null)}
function startPractice(){const v=get('practiceChoice').value;begin(false,v==='random'||v===''?null:Number(v))}
function goToTitle(){
 endStageIntro();
 stopTouches();view.reset();touchDisc=null;shiftHeld=false;quitPending=false;g.modal=false;hidden('quitDialog',true);hidden('modal',true);
 if(driveDrill){
  driveDrill=false;get('start').textContent='公式戦を始める ⚽';get('officialNote').textContent='固定10ステージ ／ 各ステージ3回まで';
  try{globalThis.history?.replaceState(null,'',location.pathname+location.search)}catch{}
 }
 g.menu();titleDemo.reset();resetAudioCut();last=performance.now();show();get('announce').textContent='タイトル画面。公式戦と練習モードを選べます。';get('start').focus();
}
function confirmQuit(open){
 if(open){stopTouches();touchDisc=null;quitPending=true;g.modal=true;focusBack=document.activeElement;hidden('quitDialog',false);get('quitCancel').focus()}
 else{quitPending=false;g.modal=false;hidden('quitDialog',true);last=performance.now();focusBack?.focus()}
 syncCameraMode();dirty=true
}
function returnMenu(){
 if(g.modal||g.phase==='title')return;
 if(g.official&&g.phase!=='summary'&&!g.summaryReplay){confirmQuit(true);return}
 goToTitle()
}
get('quitCancel').addEventListener('click',()=>confirmQuit(false));
get('quitConfirm').addEventListener('click',()=>{if(quitPending)goToTitle()});
get('start').addEventListener('click',startMode);get('practiceStart').addEventListener('click',startPractice);
get('restartOfficial').addEventListener('click',()=>{
 if(g.phase!=='summary'||g.modal)return;
 if(g.defeated){if(g.continueOfficial()){crowd.unlock();view.reset();resetAudioCut();beep('click');show();get('announce').textContent='ステージ '+g.round+' から再開。残り3回、コンティニュー '+g.continues+'回。';startStageIntro()}}
 else if(g.complete)begin(true)
});get('summaryMenu').addEventListener('click',returnMenu);get('menu').addEventListener('click',returnMenu);
get('practiceRepeat').addEventListener('click',()=>{if(g.repeatPractice()){resetAudioCut();beep('click');show()}});
function beep(type){crowd.effect(type)}
function resetAudioCut(){lastKick=false;lastHit=false;crowd.setPhase(g.phase,true)}
function hidden(id,val){get(id).hidden=val}
function show(){const p=g.phase,celebrating=p==='result'&&!!g.shot?.goal;crowd.setPhase(celebrating||g.champion?'celebration':p);get('app').dataset.champion=String(g.champion);get('app').dataset.celebrating=String(celebrating);get('app').dataset.defeated=String(g.defeated);hidden('defeatBanner',!g.defeated);if(p!=='aim'){stopTouches();view.reset()}syncCameraMode();hidden('viewHome',p!=='aim'||!view.moved);get('app').dataset.phase=p;hidden('practiceTip',!driveDrill||g.official||g.practiceStage!==0||!['aim','contact','power'].includes(p));hidden('menu',p==='title'||p==='summary');hidden('summary',p!=='summary');hidden('matchHud',!g.official||p==='title'||p==='summary');
 hidden('intro',p!=='title');hidden('controls',!['aim','contact','power'].includes(p));
 for(let [id,ph] of [['aimPanel','aim'],['contactPanel','contact'],['powerPanel','power'],['watch','flight'],['replayPanel','replay'],['replayFlag','replay'],['outcome','result']])hidden(id,p!==ph);
 document.querySelectorAll('.steps span').forEach((e,i)=>{e.classList.toggle('live',i===['aim','contact','power'].indexOf(p));e.setAttribute('aria-current',i===['aim','contact','power'].indexOf(p)?'step':'false')});
 get('sceneName').textContent=p==='summary'?'FINAL RESULT':celebrating?'GOAL CELEBRATION · '+String(g.round).padStart(2,'0'):p==='replay'?'GOAL REPLAY':p==='title'?'NIGHT SESSION':'CHALLENGE '+String(g.official?g.round:g.practiceStage!==null?g.practiceStage+1:g.round).padStart(2,'0');
 get('counter').textContent=p==='title'?'DIRECT FK':p==='summary'?'公式戦終了':g.official?'公式戦 · '+g.tries+' 回目':'練習 · '+g.tries+' 回目';
 if(g.official){get('stageHud').textContent='STAGE '+String(g.round).padStart(2,'0')+' / '+OFFICIAL_STAGES.length;updateLives()}
 if(p==='summary')showSummary();
 get('situation').textContent='ゴールまで '+g.s.distance.toFixed(1)+' m　／　壁 '+g.s.wall.length+' 人';
 get('aimOut').textContent=describeAim(g.aim);get('aimSlider').value=g.aim;get('pitchOut').textContent='高さ '+g.elevation+'°';get('pitchSlider').value=g.elevation;get('spinArrow').textContent=bendArrow(g.cx,g.cy);
 get('contactOut').textContent=describeContact(g.cx,g.cy);get('contactMark').style.left=(50+g.cx*46)+'%';get('contactMark').style.top=(50-g.cy*46)+'%';
 hidden('lastPower',!g.prev);if(g.prev)get('lastPower').style.left=(g.prev.kick.power*100)+'%';
 get('info').textContent=g.prev&&['aim','contact','power'].includes(p)?'点線＝前回の軌道':g.official?'OFFICIAL MATCH':'NIGHT PITCH / TRAINING';
 if(p==='flight'){get('watchStats').textContent=describeAim(g.aim)+' ／ 仰角 '+g.elevation+'°　·　'+describeContact(g.cx,g.cy)+'　·　パワー '+Math.round(g.power*100)+'%'}
 hidden('replayAgain',p!=='result'||!g.shot?.goal);hidden('practiceRepeat',p!=='result'||g.official||!g.shot?.goal||g.practiceStage!==null);if(p==='result'){let [en,title,hint]=RESULT[g.shot.kind];get('resultEn').textContent=en;get('resultTitle').textContent=title;get('resultHint').textContent=hint+(g.complete?' 全10ステージクリア！':g.official&&!g.shot.goal?' 残り '+g.remaining+' 回。':'');get('resultData').textContent=describeAim(g.kick.aim)+' ／ 仰角 '+g.kick.elevation+'°　·　'+describeContact(g.kick.cx,g.kick.cy)+'　·　パワー '+Math.round(g.kick.power*100)+'%';get('again').textContent=g.shot.goal?(g.complete?'最終結果を見る':g.official?'次のステージ':g.practiceStage!==null?'同じ配置でもう一度':'次のフリーキック'):'再挑戦';get('announce').textContent=title+'。'+hint}
 if(p==='replay'){const angle=REPLAY_ANGLES[g.replayIndex];get('replayLabel').textContent=(g.replayIndex+1)+'/'+REPLAY_ANGLES.length+' '+angle.label+' ・ スロー';get('replayCount').textContent='ANGLE 0'+(g.replayIndex+1)+' / 0'+REPLAY_ANGLES.length+' · 0.55×';get('replayTitle').textContent=angle.label+'リプレイ';get('replayHint').textContent=angle.description;hidden('nextReplay',g.replayIndex===REPLAY_ANGLES.length-1);get('announce').textContent=angle.label+'からリプレイ '+(g.replayIndex+1)+'回目。';updateReplay()}
 updatePower();impact();dirty=true}
// 結果が先に分からないよう、「クリア！」はボールがゴールに入ってから出す。
function updateLives(){if(!g.official)return;const scored=g.shot?.goal&&(g.phase!=='flight'||g.displayAge>=KICK_TIME+g.shot.end.t);get('livesHud').textContent=scored?'クリア！':('残り '+g.remaining+' / '+MAX_TRIES+' 回')}
function impact(){updateLives();const live=(g.phase==='flight'||g.phase==='replay'||g.phase==='result')&&g.shot&&g.displayAge>=KICK_TIME+g.shot.end.t;
 hidden('event',!live);if(live){const e=RESULT[g.shot.kind];get('event').children[0].textContent=e[0];get('event').children[1].textContent=e[1]}}
function updateReplay(){if(g.phase!=='replay')return;get('replayFill').style.width=(100*g.replayAge/g.replayDuration)+'%'}
function updatePower(){if(g.phase!=='power')return;const n=Math.round(g.power*100);get('powerValue').textContent=n+'%';get('fill').style.width=n+'%';get('needle').style.left=n+'%'}
function advance(){if(g.phase==='title'){startMode();return}crowd.unlock();const old=g.phase,oldRound=g.round;if(!g.advance())return;if(g.phase==='flight'){resetAudioCut()}else{if(old==='replay'){crowd.cancelCheer()}beep('click')}show();if(old!==g.phase){get('announce').textContent=g.phase==='aim'?'蹴る方向を決める':g.phase==='contact'?'打点を選ぶ':g.phase==='power'?'パワーを止める':g.phase==='flight'?'シュート！':get('announce').textContent}
 if(old==='result'&&g.phase==='aim'&&g.official&&g.round!==oldRound)startStageIntro();
 if(old==='result'&&g.champion)beep('goal')}
for(const id of ['aimOk','contactOk','shoot','again','skipReplay'])get(id).addEventListener('click',advance);
function nextReplay(){crowd.unlock();if(g.nextReplayAngle()){resetAudioCut();show()}}
function replayAgain(){crowd.unlock();if(g.replayAgain()){resetAudioCut();show()}}
get('nextReplay').addEventListener('click',nextReplay);get('replayAgain').addEventListener('click',replayAgain);
for(const id of ['backAim','backContact'])get(id).addEventListener('click',()=>{g.back();show()});
get('aimSlider').addEventListener('input',e=>{g.turn(Number(e.target.value));show()});for(const [id,d] of [['left',-1],['right',1]])get(id).addEventListener('click',()=>{g.turn(g.aim+d);show()});
get('pitchSlider').addEventListener('input',e=>{g.pitch(Number(e.target.value));show()});
for(const [id,d] of [['downPitch',-1],['upPitch',1]])get(id).addEventListener('click',()=>{g.pitch(g.elevation+d);show()});
const field=get('field'),disc=get('disc');
function syncCameraMode(){
 const active=g.phase==='aim'&&!g.modal&&!paused,mode=active?(view.mouseView?'drag':shiftHeld?'ready':'off'):'off';
 get('app').dataset.viewMode=mode;hidden('cameraMode',mode==='off');
}
function changeView(){syncCameraMode();hidden('viewHome',!view.moved||g.phase!=='aim');dirty=true}
function stopTouches(){const ids=[...view.points.keys()];view.clear();for(const i of ids){if(field.hasPointerCapture?.(i))field.releasePointerCapture(i)}syncCameraMode()}
const canInspect=()=>g.phase==='aim'&&!g.modal&&!paused;
field.addEventListener('pointerdown',e=>{if(!canInspect()||!view.down(e,g.aim,g.elevation))return;try{field.setPointerCapture?.(e.pointerId)}catch{/* synthetic events or interrupted capture */}syncCameraMode()});
field.addEventListener('pointermove',e=>{if(!canInspect()||!view.points.has(e.pointerId))return;let r=field.getBoundingClientRect(),v=view.move(e,r.width,r.height);
 if(v==='view')changeView();else if(v){g.turn(v.angle);g.pitch(v.elevation);show()}});
for(const key of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(key,e=>{view.up(e.pointerId);syncCameraMode()});
field.addEventListener('wheel',e=>{if(!canInspect()||view.points.size||e.ctrlKey||e.metaKey)return;
 const r=field.getBoundingClientRect(),m=e.deltaMode===1?16:e.deltaMode===2?r.height:1;e.preventDefault();view.scroll(e.deltaX*m,e.deltaY*m,r.width,r.height);changeView()},{passive:false});
get('viewHome').addEventListener('click',()=>{if(!canInspect())return;stopTouches();view.reset();changeView()});
let touchDisc=null;
function place(e){let r=disc.getBoundingClientRect();g.hit((e.clientX-r.left-r.width/2)/(r.width*.46),-(e.clientY-r.top-r.height/2)/(r.height*.46));show()}
disc.addEventListener('pointerdown',e=>{touchDisc=e.pointerId;disc.setPointerCapture?.(e.pointerId);place(e)});disc.addEventListener('pointermove',e=>{if(e.pointerId===touchDisc)place(e)});for(const key of ['pointerup','pointercancel','lostpointercapture'])disc.addEventListener(key,()=>touchDisc=null);
function help(open){if(open)stopTouches();g.modal=open;syncCameraMode();get('modal').hidden=!open;if(open){focusBack=document.activeElement;get('dismiss').focus()}else{focusBack?.focus();last=performance.now()}dirty=true}
get('help').addEventListener('click',()=>help(true));get('dismiss').addEventListener('click',()=>help(false));get('sound').addEventListener('click',()=>{sound=!sound;crowd.setEnabled(sound);soundLabel();try{localStorage.setItem('free-kick.sound',sound?'on':'off')}catch{}beep('click')});
document.addEventListener('keydown',e=>{if(e.key==='Shift'){shiftHeld=true;if(canInspect())view.startMouseView();syncCameraMode();return}if(e.metaKey||e.altKey||e.ctrlKey)return;if(g.modal){
  if(quitPending){
   if(e.key==='Escape'){e.preventDefault();confirmQuit(false)}
   else if(e.key==='Tab'){e.preventDefault();(document.activeElement===get('quitCancel')?get('quitConfirm'):get('quitCancel')).focus()}
   else if(['Enter',' '].includes(e.key)&&!['quitCancel','quitConfirm'].includes(e.target?.id)){e.preventDefault();confirmQuit(false)}
  }else if(['Escape','Enter',' '].includes(e.key)){e.preventDefault();help(false)}
  return
 }
 if(introLeft){if(['Escape','Enter',' '].includes(e.key)&&e.target?.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)endStageIntro()}return}
 if(['SELECT','INPUT'].includes(e.target?.tagName))return;if(e.key===' '&&e.target?.tagName==='BUTTON')return;
 if(e.key===' '){e.preventDefault();if(!e.repeat){if(e.target?.id==='replayAgain')replayAgain();else if(e.target?.id==='nextReplay')nextReplay();else advance()}return}
 if(e.key==='Enter'&&e.target?.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)advance();return}
 if(e.key==='Escape'){if(g.phase==='replay'){e.preventDefault();advance()}else{g.back();show()}return}
 const [dx,dy]=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]})[e.key]||[0,0];
 if(dx||dy){if(g.phase==='aim'){e.preventDefault();g.turn(g.aim+dx);g.pitch(g.elevation+dy);show()}if(g.phase==='contact'){e.preventDefault();g.hit(g.cx+dx*.08,g.cy+dy*.08);show()}}
});
document.addEventListener('keyup',e=>{if(e.key==='Shift'){shiftHeld=!!e.shiftKey;syncCameraMode()}});
function frame(ms){const dt=Math.max(0,(ms-last)/1000),orig=g.phase,oldReplay=g.replayIndex;last=ms;if(!paused){tickStageIntro(dt);g.tick(dt);if(g.phase!==orig||(g.phase==='replay'&&g.replayIndex!==oldReplay)){if(g.phase==='replay')resetAudioCut();show()}
 if(g.phase==='replay'){updateReplay();impact()}if(g.phase==='power')updatePower();if(g.phase==='flight'||g.phase==='replay'){if(!lastKick&&g.displayAge>=KICK_TIME){lastKick=true;beep('kick')}if(!lastHit&&g.displayAge>=KICK_TIME+g.shot.end.t){lastHit=true;beep(g.shot.goal?'goal':'miss');impact()}}
 const title=g.phase==='title';if(title&&demoPlaying&&!g.modal)titleDemo.tick(dt);
 const celebrating=g.phase==='result'&&!!g.shot?.goal,cinematic=g.defeated||g.champion,livePose=(title?demoPlaying:!['result','summary'].includes(g.phase)||celebrating||cinematic)&&!g.modal;const interval=title?1000/(scene.gpu?45:30):(g.phase==='flight'||g.phase==='replay'||((celebrating||cinematic)&&scene.gpu))?1000/60:(celebrating||cinematic)?1000/30:1000/24;if(dirty||(livePose&&ms-lastPaint>=interval-.75)){scene.render(title?titleDemo.state:g,ms/1000,view);monitor.draw(g);dirty=false;lastPaint=ms}}
 requestAnimationFrame(frame)}
document.addEventListener('visibilitychange',()=>{paused=document.hidden;crowd.setVisible(!paused);if(paused){shiftHeld=false;stopTouches()}last=performance.now();dirty=true});
window.addEventListener('blur',()=>{shiftHeld=false;stopTouches()});window.addEventListener('resize',()=>{stopTouches();dirty=true});if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>dirty=true).observe(field);show();requestAnimationFrame(frame);
