import{KICK_TIME,RUNUP}from'./kinematics.mjs';
// Articulated motion (metres). A planted boot is anchored to pitch space, never simply swung around the actor origin.
import {keeperIntent} from './keeper-brain.mjs';
import {clamp,lerp,wallRise,R} from './kinematics.mjs';
export const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),len=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),norm=a=>mul(a,1/(len(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
// Kicker-only proportions; physical reach of defenders and keeper stays untouched.
export const KICKER_BUILD=Object.freeze({torsoWidth:.82,torsoDepth:.89,shoulder:.197*.82,upperArm:.78,forearm:.87,pelvisWidth:.95,shorts:.85,thigh:.84,calf:.85});
const sm=t=>(t=clamp(t,0,1))*t*(3-2*t),rise=(t,a,b)=>sm((t-a)/(b-a)),pulse=(t,a,b,c)=>rise(t,a,b)*(1-rise(t,b,c));
const rot=(p,yaw=0,pitch=0,roll=0)=>{const [x,y,z]=p,co=Math.cos,si=Math.sin;let yy=y*co(pitch)-z*si(pitch),zz=y*si(pitch)+z*co(pitch),xx=x*co(roll)-yy*si(roll);yy=x*si(roll)+yy*co(roll);return[xx*co(yaw)+zz*si(yaw),yy,zz*co(yaw)-xx*si(yaw)]};
export function sampleKeys(keys,t){
 if(t<=keys[0][0])return keys[0].slice(1);let i=1;while(i<keys.length&&t>keys[i][0])i++;if(i===keys.length)return keys.at(-1).slice(1);
 const a=keys[i-1],b=keys[i],p=keys[Math.max(0,i-2)],q=keys[Math.min(keys.length-1,i+1)],dt=b[0]-a[0],u=(t-a[0])/dt,u2=u*u,u3=u*u*u;
 function slope(v1,v2,d1,d2){return v1*v2<=0?0:2/(d1/v1+d2/v2)}
 return a.slice(1).map((v,j)=>{let n=j+1,d=b[n]-v,ma=p===a?0:slope(v-p[n],d,a[0]-p[0],dt),mb=q===b?0:slope(d,q[n]-b[n],dt,q[0]-b[0]);return (2*u3-3*u2+1)*v+(u3-2*u2+u)*dt*ma+(-2*u3+3*u2)*b[n]+(u3-u2)*dt*mb})
}
const rampWide=v=>sm((v-.12)/.48);
// Carry the centre of mass forward through the final plant and ball strike.
// The supporting foot still stays fixed; deceleration starts only after contact.
const hipKeys=[[-.50,-1.07,.876,-2.19],[-.39,-1.00,.842,-2.00],[-.28,-.88,.894,-1.83],[-.17,-.82,.852,-1.62],[-.08,-.74,.887,-1.43],[0,-.68,.892,-1.26],[.11,-.60,.852,-1.08],[.23,-.45,.878,-.78],[.36,-.32,.829,-.51],[.46,-.26,.849,-.30],[.60,-.20,.866,-.035],[.73,-.18,.881,.16],[.89,-.13,.856,.35],[1.10,-.10,.869,.46],[1.35,-.13,.896,.48]];
const leftBoot=[[-.50,-1.18,.088,-2.32],[-.43,-1.18,.088,-2.32],[-.35,-1.12,.19,-2.18],[-.25,-.94,.24,-1.70],[-.155,-.78,.088,-1.40],[0,-.78,.088,-1.40],[.10,-.78,.088,-1.40],[.20,-.65,.18,-1.16],[.29,-.48,.27,-.57],[.385,-.30,.146,-.14],[.445,-.248,.086,-.027],[.78,-.248,.086,-.027],[.90,-.24,.094,.001],[1.04,-.31,.16,.115],[1.22,-.35,.084,.26]];
const rightBoot=[[-.50,-.93,.085,-2.06],[-.25,-.93,.085,-2.06],[-.15,-.85,.24,-1.84],[-.08,-.63,.24,-1.32],[-.015,-.54,.085,-1.06],[0,-.54,.085,-1.06],[.20,-.54,.085,-1.06],[.31,-.51,.166,-1.01],[.40,-.31,.39,-.92],[.465,-.15,.46,-.86],[.53,-.063,.255,-.66],[.60,-.02,.115,-.246],[.68,-.085,.30,.16],[.755,-.19,.395,.35],[.88,-.08,.222,.45],[1.02,.005,.082,.46],[1.4,.005,.082,.46]];
export function solve(a,b,first,second,hint){
 const d=sub(b,a),l=Math.max(.0001,len(d)),f=mul(d,1/l),k=clamp(l,Math.abs(first-second)+.0001,first+second-.0001),proj=(first**2-second**2+k*k)/(2*k),bend=norm(sub(hint,mul(f,dot(hint,f))));
 return add(a,add(mul(f,proj),mul(bend,Math.sqrt(Math.max(0,first**2-proj**2)))));
}
export function skeleton(arg){
 const {role,id=0,t=0,age=0,active=false,s,shot,def,aim=0,idle=0}=arg;const impact=KICK_TIME,scale=role==='wall'?def.h/1.79:role==='keeper'?1.045:1.025;
 let yaw=role==='kicker'?s.yaw+aim*Math.PI/180:role==='keeper'?Math.PI:s.yaw+Math.PI;
 let origin=role==='kicker'?[s.bx,0,s.bz]:role==='wall'?[def.x,0,def.z]:[s.keeperX,0,s.keeperZ];
 let pelvis,feet,wrists,hipYaw=0,torsoYaw=0,pitch=0,roll=0,headPitch=0,headYaw=0,shoePitch=[0,0],shoeYaw=[0,0],armBend=.05,keeperLean=0,savePoint=null,decision=null;
 const idleWave=Math.sin(idle*2.28+(role==='kicker'?0:id*.9));
 let celebration=0,regret=0;
 if(role==='kicker'){
 const a=active?age-RUNUP:-RUNUP,phase=active?t-(shot?.end.t||0):-10;celebration=shot?.goal?rise(phase,.12,.7):0;regret=!shot?.goal?rise(phase,.14,.81):0;
 pelvis=sampleKeys(hipKeys,a);feet=[sampleKeys(leftBoot,a),sampleKeys(rightBoot,a)];pelvis[1]+=.005*idleWave*(active?0:1);
 const approach=pulse(a,-.43,-.21,0),counterSwing=pulse(a,-.50,-.30,-.08)-pulse(a,-.26,-.12,0);
 hipYaw=.13+.19*counterSwing-.54*pulse(a,.17,.45,.64)+.64*pulse(a,.45,.68,1.12);
 torsoYaw=.26-.23*counterSwing+.38*pulse(a,.18,.46,.70)-.55*pulse(a,.45,.71,1.20);
 pitch=.09+.13*approach+.29*pulse(a,.02,.41,.76)-.13*pulse(a,.52,.74,1.18)+.1*regret;
 roll=.06+.08*counterSwing+.16*pulse(a,.33,.58,.9);headPitch=.16+.11*pulse(a,.26,.55,.76)-.18*rise(a,.61,.9)+regret*.14;headYaw=-.22-.26*rise(a,.61,.95);
 const flare=pulse(a,.13,.56,.95),rev=pulse(a,.48,.78,1.19);
 wrists=[add(pelvis,[-.235-.52*flare-.15*celebration,.057+.39*flare+.22*celebration,.14-.17*flare+.12*rev-.23*counterSwing]),add(pelvis,[.245+.21*flare+.21*rev,.041+.24*rev+.60*celebration,.14-.27*flare+.37*rev+.24*counterSwing])];
 shoePitch=[.34*pulse(a,-.43,-.34,-.155)+.29*pulse(a,.09,.22,.43)-.20*pulse(a,.76,.94,1.19),.36*pulse(a,-.25,-.15,-.015)+.96*pulse(a,.23,.45,.60)-.39*pulse(a,.59,.74,.96)];shoeYaw=[-.10,-.24*pulse(a,.43,.62,.89)];
 if(shot?.rotation&&a>.60){const curl=clamp(shot.rotation[1]/38,-1,1),drive=clamp(shot.rotation[0]/42,-1,1),follow=pulse(a,.60,.78,1.02);feet[1][0]+=.11*curl*follow;feet[1][1]+=.055*drive*follow;shoeYaw[1]+=.24*curl*follow;pitch+=.07*drive*follow;}
 const win=celebration;torsoYaw-=.18*win;pitch-=.10*win;roll+=.045*win;
 // The planted boot is an anchor. Adjust pelvis height to the actual anatomic
 // leg reach before solving the knees, rather than dragging a planted ankle.
 let maxHipY=pelvis[1];for(let i=0;i<2;i++){const o=rot([i===0?-.10:.10,0,0],hipYaw,0,roll*.36),foot=feet[i],dx=pelvis[0]+o[0]-foot[0],dz=pelvis[2]+o[2]-foot[2],limit=.8488;
  const h2=limit*limit-dx*dx-dz*dz;if(h2>0)maxHipY=Math.min(maxHipY,foot[1]+Math.sqrt(h2)-o[1]);
 }const crouch=maxHipY-pelvis[1];pelvis[1]+=crouch;wrists=wrists.map(p=>[p[0],p[1]+crouch,p[2]]);

 }else if(role==='wall'){
 const j=active?wallRise(def,t,shot)/scale:0,prep=active?pulse(age-RUNUP,.28,.66,.78):0,land=active&&!shot?.wallStays?pulse(t,.59,.715,.99):0;
 const elapsed=shot?.kind==='wall'&&shot.wallId===def.id&&active?t-shot.end.t:-1,flinch=elapsed>=0?pulse(elapsed,-.012,.085,.49):0;
 const set=active?pulse(age-RUNUP,.17,.48,.68):0;
 pelvis=[.015*Math.sin(id*4)+.018*Math.sin(id*1.9)*set,.895-prep*.115-land*.129+j+.003*idleWave,-flinch*.066];pitch=.075+prep*.17+land*.19-flinch*.21;roll=flinch*(id%2?1:-1)*.22;
 feet=[[-.132,.084+j,-.004],[.144,.084+j,-.020]];torsoYaw=.06*Math.sin(id*1.4)+flinch*.18+.06*Math.sin(id*2.7)*set;headPitch=.025+flinch*.35+prep*.13;headYaw=.12*Math.sin(id+2);
 wrists=[add(pelvis,[-.035,.085+flinch*.32+set*.07,.191+.02*set]),add(pelvis,[.067,.135+flinch*.36+set*.045,.195+.02*set])];
 shoePitch=[j*.86,j*.63];armBend=.105;
 }else{
 // Before an event, T equals the current ball clock. Only after actual contact/line
 // crossing do we freeze the decision and transition into a landing.
 const T=active?Math.min(t,shot?.end?.t??t):0,after=active?Math.max(0,t-T):0;
 const K=decision=keeperIntent(s,shot?.points,T),fade=1-rise(after,.53,1.12),f=K.flight*fade,sg=-K.sign,d=K.wide;
 const brace=pulse(after,.09,.32,.86)*d,land=rise(after,.08,.55),load=K.preload*.98,down=K.low,up=K.lift;
 const plantLocal=-clamp((K.first.x-s.keeperX)/1.2,-1,1);
 const postReach=(1-land);
 origin=[s.keeperX+K.dx,0,s.keeperZ+K.recoverDepth];
 // The pelvis leads and shoulders/arms extend in the same direction, never mirrored in world space.
 keeperLean=sg*d*f;roll=-keeperLean*(1.04+.20*down)+.09*plantLocal*load;
 pitch=.29+.16*load+.39*down*f-.19*up*f-.11*d*f;
 const hop=(.10*d+.55*up+.09*up*(1-d)-.30*d*up)*f*postReach*(1-.85*rise(K.run,.39,.73));
 pelvis=[plantLocal*.045*load,.805-.14*load+hop-.31*down*f-.13*d*f-.41*d*land*fade-.08*brace+.005*idleWave,-.052+.054*load];
 const localShoulder=side=>add(pelvis,rot([side*.197,.491,.009],0,pitch,roll));
 feet=[-1,1].map(side=>{
  const stepLength=Math.min(Math.abs(K.delta)*.65,K.stepTime*2.05+.014),clock=K.stepTime,lead=side===sg;
  const travelStep=lead?rise(clock,0,.15):rise(clock,.14,.31);
  const bootDx=sg*(stepLength*travelStep-Math.abs(K.dx))/scale;
  const initial=[side*.256+bootDx,.084+(lead?pulse(clock,0,.075,.15):pulse(clock,.14,.22,.31))*.063,.062*side];const trailing=-sg*(.38+.29*d)+(side===sg?.11:-.03)*sg;
  const air=[trailing+.08*side,.092+hop+(side===sg?.095:.20)*d*postReach*(1-down*.52),-.12+side*.096];
  // A planted boot stays anchored through the push-off. After the save/goal,
  // land around the displaced pelvis, not back at the pre-dive take-off point.
  // This prevents the trailing leg being pulled a metre behind the keeper.
  const settled=[side*.225-sg*.095*d*(1-rise(after,.50,1.12)),.084,.062*side];
  const ground=mix(initial,settled,rise(after,.10,.62));
  const out=mix(ground,air,f);out[1]+=brace*(side===sg?.04:.11);out[2]-=brace*.11;return out
 });
 const reach=K.ext*fade,leader=sg>0?1:0;
 wrists=[-1,1].map((side,i)=>{
  const neutral=add(pelvis,[side*(.356+.09*load),.22-.07*load,.27+.045*load]);
  if(reach<=0)return neutral;
  const sh=localShoulder(side),aim=i===leader?K.target:K.coverTarget,x=-(aim.x-origin[0])/scale,y=aim.y/scale;
  const target=[x+(i===leader?0:-sg*.13*(1-K.coverRetraction)),y+(i===leader?-.014:-.10*(1-K.coverRetraction)),.30+(i===leader?.025:0)-(i===leader?K.handRetraction:K.coverRetraction)];
  const delta=sub(target,sh),arm=i===leader?.557:.535;
  const pointing=add(sh,mul(norm(delta),Math.min(arm,len(delta))));
  const wrist=mix(neutral,pointing,reach);if(brace>0){const settle=add(pelvis,[side*.31,-.07,.23]);return mix(wrist,settle,brace*.64)}return wrist
 });
 // Track the observed ball rather than the hand or a precomputed crossing coordinate.
 const headBase=add(origin,mul(rot(add(pelvis,rot([0,.587,.020],0,pitch,roll)),yaw),scale)),watch=K.gaze;
 const rel=[headBase[0]-watch.x,watch.y-headBase[1],headBase[2]-watch.z],hz=Math.max(.10,rel[2]);
 headYaw=clamp(Math.atan2(rel[0],hz),-.85,.85);
 headPitch=clamp(-Math.atan2(rel[1],Math.max(.14,Math.hypot(rel[0],hz))),-.64,.65)-pitch*.3;
 armBend=.115;

 }
 const world=p=>add(origin,mul(rot(p,yaw),scale));const spine=(p)=>add(pelvis,rot(p,torsoYaw,pitch,roll));const hipframe=p=>add(pelvis,rot(p,hipYaw,0,roll*.36));
 const legs=feet.map((desired,i)=>{let side=i*2-1,hip=hipframe([side*.10,0,0]),ankle=desired;
 // IK must constrain the endpoint itself, not only calculate a clamped knee.
 // Preserve actual lower/upper leg lengths, with a little flex at full reach.
 if(role==='keeper'||role==='kicker'){const reach=role==='keeper'?.836:.849,delta=sub(desired,hip),distance=len(delta);if(distance>reach)ankle=add(hip,mul(delta,reach/distance));}
 let knee=solve(hip,ankle,.424,.427,[side*.16,.06,1]);
 return {hip:world(hip),knee:world(knee),ankle:world(ankle),shoe:p=>world(add(ankle,rot(p,shoeYaw[i],shoePitch[i],keeperLean*.24)))}
 });
 const arms=wrists.map((desired,i)=>{
 let side=i*2-1,shoulder=spine([side*(role==='kicker'?KICKER_BUILD.shoulder:.197),.491,.009]),wrist=desired;
 // The slimmer kicker still has anatomically fixed arm segments during the full swing.
 if(role==='kicker'||role==='keeper'){const d=sub(desired,shoulder),reach=.588;if(len(d)>reach)wrist=add(shoulder,mul(d,reach/len(d)))}
 const elbow=solve(shoulder,wrist,.307,.283,[side*((role==='kicker'?.37:.52)+armBend),-.37,-.68]);return{shoulder:world(shoulder),elbow:world(elbow),wrist:world(wrist),...(role==='keeper'?{gloveOpen:decision.ext*rampWide(decision.wide)*(1-rise(Math.max(0,t-(shot?.end?.t??t)),.14,.85))}:{})}
 });
 const body=p=>world(spine(p)),head=p=>world(add(spine([0,.587,.020]),rot(p,torsoYaw+headYaw,pitch*.3+headPitch,roll*.62)));
 return{role,id,scale,body,head,legs,arms,decision,localWorld:world,pelvis:world(pelvis),torsoYaw,yaw,impact,celebration,regret,savePoint:savePoint&&world(savePoint)};
}

// Goal-only victory lap. This rig is never passed to the shot/keeper physics.
// Follow a continuous curved run; stance boots are anchored to world space,
// including their direction, and the swing foot flies towards its next plant.
export function celebrationRig(s,seconds=0){
 const t=Math.max(0,seconds),scale=1.025,side=s.bx<0?-1:1,radius=5.35,speed=3.35,rate=side*speed/radius,yaw0=s.yaw+side*1.32;
 const origin=[s.bx-.20*s.nx,0,s.bz-.20*s.nz];
 const course=u=>{const yaw=yaw0+rate*u;return{yaw,p:[origin[0]+speed/rate*(Math.cos(yaw0)-Math.cos(yaw)),0,origin[2]+speed/rate*(Math.sin(yaw)-Math.sin(yaw0))]}};
 // Short, quick strides: spent less time bearing weight and more time in flight.
 // Landing is on the ball of the foot, then the heel lifts around the planted toe.
 const root=course(t),yaw=root.yaw,period=.58,stance=.35*period,step=t/period*2*Math.PI,contact=stance/(period*.5);
 const toeLocal=[0,-.078,.157],toeOff=.36;
 const place=(u,v)=>{const p=course(u+stance*.5),heel=add(p.p,rot([v*.105,.080,0],p.yaw)),anchor=add(heel,rot(mul(toeLocal,scale),p.yaw));return{heel,anchor,yaw:p.yaw}};
 const pivot=(p,ang)=>sub(p.anchor,rot(mul(toeLocal,scale),p.yaw,ang));
 const feet=[-1,1].map((v,i)=>{
  const offset=i*period*.5,cycle=Math.floor((t-offset)/period),start=offset+cycle*period,age=t-start;
  const a=place(start,v),b=place(start+period,v);
  if(age<=stance){const p=toeOff*sm((age/stance-.60)/.40);return{ankle:pivot(a,p),yaw:a.yaw,pitch:p,planted:true,support:a.anchor}};
  const f=clamp((age-stance)/(period-stance),0,1),u=sm(f),ankle=mix(pivot(a,toeOff),b.heel,u);
  // Heel recovers smoothly beneath the hip, shin then swings forward into landing.
  ankle[1]+=.215*Math.sin(Math.PI*f)**1.35;
  return{ankle,yaw:lerp(a.yaw,b.yaw,u),pitch:toeOff*(1-u)-.22*Math.sin(Math.PI*f),planted:false,support:null};
 });
 const halfStep=(t/(period*.5))%1,air=halfStep>contact;
 // Lowest just after the foot takes the weight, highest mid-flight. This reverses
 // the old heavy bob, which lifted the hips during the planted portion of the step.
 const flightPeak=(1+contact)*.5,wave=Math.cos(2*Math.PI*(halfStep-flightPeak));
 let pelvis=[root.p[0]+.012*Math.sin(step)*Math.cos(yaw),.86+.044*wave,root.p[2]-.012*Math.sin(step)*Math.sin(yaw)];
 const hipYaw=yaw+.072*Math.sin(step),roll=side*.045+.026*Math.sin(step),pitch=.065+.020*Math.cos(step*2);
 // Adjust pelvis above support instead of moving or stretching the planted foot.
 for(let i=0;i<2;i++){
  const off=rot([(i*2-1)*.10*scale,0,0],hipYaw,0,roll*.4),a=feet[i].ankle,dx=pelvis[0]+off[0]-a[0],dz=pelvis[2]+off[2]-a[2],limit=.8488*scale;
  const h2=limit*limit-dx*dx-dz*dz;if(h2>0)pelvis[1]=Math.min(pelvis[1],a[1]+Math.sqrt(h2)-off[1]);
 }
 const spine=p=>add(pelvis,rot(mul(p,scale),yaw-.066*Math.sin(step),pitch,roll)),hipFrame=p=>add(pelvis,rot(mul(p,scale),hipYaw,0,roll*.4));
 const legs=feet.map((f,i)=>{
  const hip=hipFrame([(i*2-1)*.10,0,0]),d=sub(f.ankle,hip),ankle=len(d)>.849*scale?add(hip,mul(d,.849*scale/len(d))):f.ankle;
  const knee=solve(hip,ankle,.424*scale,.427*scale,rot([(i*2-1)*.10,.06,1],yaw));
  return{hip,knee,ankle,planted:f.planted,support:f.support,toeLocal,shoe:p=>add(ankle,rot(mul(p,scale),f.yaw,f.pitch,0))};
 });
 // Relax the shoulders and elbows instead of holding a rigid airplane pose.
 // A compact alternating arm swing runs underneath the open-arm and fist-pump gestures.
 const beat=t*2*Math.PI/3.1,wide=.5+.5*Math.cos(beat),arms=[-1,1].map((v,i)=>{
  const pump=(1+v*Math.sin(beat))*.5,raise=(1-wide)*(.48+.52*pump);
  const shoulder=spine([v*KICKER_BUILD.shoulder,.491,.009]);
  const wristTarget=spine([v*(.565-.24*raise+.028*Math.sin(step+i*Math.PI)),.40+.59*raise+.043*Math.sin(step*2+i*Math.PI),.14+.16*Math.cos(step+i*Math.PI)*(1-.40*wide)]);
  const d=sub(wristTarget,shoulder),wrist=add(shoulder,mul(d,Math.min(1,.568*scale/(len(d)||1))));
  const elbow=solve(shoulder,wrist,.307*scale,.283*scale,rot([v*.37,-.46,-.58],yaw));
  return{shoulder,elbow,wrist};
 });
 const head=p=>add(spine([0,.587,.020]),rot(mul(p,scale),yaw-.22*side+.15*Math.sin(beat),-.085+.022*Math.sin(step),roll*.5));
 return{role:'kicker',id:0,scale,body:spine,head,legs,arms,pelvis,yaw,celebration:1,celebratingRun:true,celebrationSide:side,air,regret:0};
}

// End-of-match disappointment. Feet are planted; knees bend and both hands
// make contact with the knee caps. The only motion after settling is breathing.
export function defeatRig(s,seconds=0,aim=0){
 const t=Math.max(0,seconds),u=.28+.72*rise(t,0,.68),breath=rise(t,.60,1.10)*Math.sin(t*2.65),scale=1.025;
 const yaw=s.yaw+aim*Math.PI/180,origin=[s.bx,0,s.bz],world=p=>add(origin,mul(rot(p,yaw),scale));
 const pelvisLocal=[-.13,.875-.078*u+.006*breath,.47-.085*u],pitch=.12+.92*u+.012*breath,roll=.012*Math.sin(t*1.5)*u;
 const spine=p=>world(add(pelvisLocal,rot(p,0,pitch,roll))),hipFrame=p=>add(pelvisLocal,rot(p,0,0,roll*.3));
 const legs=[-1,1].map((side,i)=>{
  const hip=hipFrame([side*.10,0,0]),ankle=[-.13+side*.155,.084,.46+side*.038],knee=solve(hip,ankle,.424,.427,[side*.10,.03,1]);
  return {hip:world(hip),knee:world(knee),ankle:world(ankle),shoe:p=>world(add(ankle,rot(p,side*.13)))}
 });
 const arms=legs.map((l,i)=>{
  const side=i*2-1,a=spine([side*KICKER_BUILD.shoulder,.491,.009]),up=[0,1,0],forward=rot([0,0,1],yaw),lateral=rot([side,0,0],yaw);
  // Wrist a little above and in front of the knee; the hand extends down onto it.
  const kneeTarget=add(l.knee,add(mul(up,.074*scale),add(mul(forward,.049*scale),mul(lateral,.017*scale))));
  const initial=world(add(pelvisLocal,[side*.245,.095,.12])),want=mix(initial,kneeTarget,rise(t,0,.50));
  const delta=sub(want,a),wrist=add(a,mul(delta,Math.min(1,.587*scale/(len(delta)||1))));
  const elbow=solve(a,wrist,.307*scale,.283*scale,rot([side*.65,.13,-.7],yaw));
  return{shoulder:a,elbow,wrist}
 });
 const headBase=spine([0,.587,.020]),head=p=>add(headBase,mul(rot(p,yaw,.24+.92*u+.012*breath,roll*.5),scale));
 return{role:'kicker',id:0,scale,body:spine,head,legs,arms,pelvis:world(pelvisLocal),yaw,defeated:true,celebration:0,regret:u};
}
