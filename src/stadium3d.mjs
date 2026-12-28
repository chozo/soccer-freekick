// Original, offline WebGL 2 renderer. World coordinates are shared with the
// deterministic game: the camera, surface geometry and keeper collision rig
// never need a separate playback simulation.
import{add,sub,mul,norm,cross,dot,len}from'./motion.mjs';
import{R,W,H,TAU,clamp,lerp,rng,direction,pointAt}from'./physics.mjs';
import{netDeflect,netHit}from'./goal-net.mjs';
import{paintAthlete,torsoTransform}from'./athlete.mjs';
import{trophyMesh,confetti}from'./victory.mjs';

const rgbCache=new Map();
function color(hex,alpha=1){
 if(Array.isArray(hex))return hex.length===4?hex:[...hex,alpha];
 let k=hex+'/'+alpha;if(rgbCache.has(k))return rgbCache.get(k);
 let n=parseInt(hex.replace('#',''),16),c=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,alpha];rgbCache.set(k,c);return c;
}
const M={matte:0,grass:1,cloth:2,skin:3,metal:4,emit:5,shadow:6,hair:7,ball:8,sky:9,ballPatch:10,mark:11};
export class Mesh{
 constructor(cap=4096){this.v=new Float32Array(cap*11);this.i=new Uint32Array(cap*6);this.n=0;this.ni=0}
 reset(){this.n=0;this.ni=0}
 vertex(p,n,c,m=0){
  const i=this.n++,o=i*11;if(o+11>this.v.length){const x=new Float32Array(this.v.length*2);x.set(this.v);this.v=x}
  const q=this.v;q[o]=p[0];q[o+1]=p[1];q[o+2]=p[2];q[o+3]=n[0];q[o+4]=n[1];q[o+5]=n[2];q[o+6]=c[0];q[o+7]=c[1];q[o+8]=c[2];q[o+9]=c[3];q[o+10]=m;return i
 }
 tri(a,b,c){if(this.ni+3>=this.i.length){const x=new Uint32Array(this.i.length*2);x.set(this.i);this.i=x}this.i[this.ni++]=a;this.i[this.ni++]=b;this.i[this.ni++]=c}
 quad(a,b,c,d,paint,kind=M.matte,n=null){
  const v=n||norm(cross(sub(b,a),sub(c,a))),co=color(paint);let i=this.vertex(a,v,co,kind);
  this.vertex(b,v,co,kind);this.vertex(c,v,co,kind);this.vertex(d,v,co,kind);this.tri(i,i+1,i+2);this.tri(i,i+2,i+3);
 }
 patch(points,paint,kind=0,n=null){
  if(points.length<3)return;const normal=n||norm(cross(sub(points[1],points[0]),sub(points[2],points[0]))),co=color(paint),first=this.n;
  for(const p of points)this.vertex(p,normal,co,kind);for(let i=1;i<points.length-1;i++)this.tri(first,first+i,first+i+1);
 }
 box(c,size,paint,kind=0){
  const [x,y,z]=c,[a,b,d]=size.map(v=>v/2),p=(i,j,k)=>[x+i*a,y+j*b,z+k*d];
  for(const [v,n]of [[[[1,-1,-1],[1,-1,1],[1,1,1],[1,1,-1]],[1,0,0]],[[[-1,-1,1],[-1,-1,-1],[-1,1,-1],[-1,1,1]],[-1,0,0]],[[[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]],[0,1,0]],[[[-1,-1,1],[1,-1,1],[1,-1,-1],[-1,-1,-1]],[0,-1,0]],[[[-1,-1,1],[-1,1,1],[1,1,1],[1,-1,1]],[0,0,1]],[[[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,-1]],[0,0,-1]]])this.quad(...v.map(v=>p(...v)),paint,kind,n)
 }
 tube(a,b,r,paint,kind=0,segments=8,r2=r){
  const d=norm(sub(b,a)),u=norm(cross(d,Math.abs(d[1])>.85?[1,0,0]:[0,1,0])),v=cross(d,u),co=color(paint),start=this.n;
  for(let j=0;j<2;j++)for(let i=0;i<segments;i++){const theta=i*TAU/segments,n=add(mul(u,Math.cos(theta)),mul(v,Math.sin(theta)));this.vertex(add(j?b:a,mul(n,j?r2:r)),n,co,kind)}
  for(let i=0;i<segments;i++){const j=(i+1)%segments;this.tri(start+i,start+j,start+segments+j);this.tri(start+i,start+segments+j,start+segments+i)}
 }
 ellipse(x,z,rx,rz,paint,y=.009,alpha=.45){
  const n=[0,1,0],c=color(paint,alpha),i=this.vertex([x,y,z],n,c,M.shadow);
  for(let k=0;k<24;k++){let a=k*TAU/24;this.vertex([x+rx*Math.cos(a),y,z+rz*Math.sin(a)],n,[c[0],c[1],c[2],0],M.shadow)}
  for(let k=0;k<24;k++)this.tri(i,i+1+k,i+1+(k+1)%24)
 }
}
function strips(mesh,points,width,c,kind=0,y=.014){
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],n=Math.hypot(dx,dz)||1,off=[-dz/n*width/2,0,dx/n*width/2];mesh.quad(add(a,off),sub(a,off),sub(b,off),add(b,off),c,kind,[0,1,0])}
}
export function stadium(){
 let m=new Mesh(95000),rd=rng(6612);
 // Closed sky volume with a world-space evening gradient; rendered behind all stands.
 const sky='#233b56',skyY=82;
 for(const [a,b,c,d]of [[[-96,-.04,-110],[96,-.04,-110],[96,skyY,-110],[-96,skyY,-110]],[[96,-.04,42],[-96,-.04,42],[-96,skyY,42],[96,skyY,42]],[[-96,-.04,42],[-96,-.04,-110],[-96,skyY,-110],[-96,skyY,42]],[[96,-.04,-110],[96,-.04,42],[96,skyY,42],[96,skyY,-110]],[[-96,skyY,-110],[96,skyY,-110],[96,skyY,42],[-96,skyY,42]]])m.quad(a,b,c,d,sky,M.sky);

 // Entire playable area, symmetrical real stadium: no empty pink corners.
 m.quad([-57,-.025,18],[57,-.025,18],[57,-.025,-86],[-57,-.025,-86],'#32443b',0,[0,1,0]);
 m.quad([-37,0,5.2],[37,0,5.2],[37,0,-73.2],[-37,0,-73.2],'#48873b',M.grass,[0,1,0]);
 const chalk=(a,b)=>strips(m,[a,b],.104,'#edf2dc',M.mark),pt=(x,z)=>[x,.024,z],arc=(x,z,r,start=0,end=TAU)=>Array.from({length:65},(_,i)=>{let a=lerp(start,end,i/64);return pt(x+r*Math.sin(a),z+r*Math.cos(a))});
 chalk(pt(-34,0),pt(34,0));chalk(pt(-34,-68),pt(34,-68));chalk(pt(-34,0),pt(-34,-68));chalk(pt(34,0),pt(34,-68));chalk(pt(-34,-34),pt(34,-34));
 strips(m,arc(0,-34,9.15),.087,'#edf2dc',M.mark);
 for(const x of [-34,34])for(const z of [-68,0])strips(m,arc(x,z,1,(x<0?0:Math.PI)+(z===0?Math.PI/2:0),(x<0?0:Math.PI)+(z===0?Math.PI/2:0)+Math.PI/2),.085,'#edf2dc',M.mark);
 for(let end of [0,-68]){
  const sign=end===0?-1:1;
  for(const [x,d]of [[20.16,16.5],[9.16,5.5]]){const z=end+sign*d;chalk(pt(-x,end),pt(-x,z));chalk(pt(-x,z),pt(x,z));chalk(pt(x,z),pt(x,end))}
  const z=end+sign*11;strips(m,arc(0,z,9.15,end===0?Math.PI-.916:-.916,end===0?Math.PI+.916:.916),.085,'#edf2dc',M.mark);
  for(const q of [[0,z],[0,-34]]){const [x,z]=q;const p=arc(x,z,.085);m.patch(p,'#f3f2da',M.mark,[0,1,0])}
 }
 const crowdColors=['#d9d8cf','#d0c3a1','#395769','#315d73','#9d4345','#b67760','#7e858c','#244557','#7d959d','#b6af97','#bdc3bd','#46585b','#294273','#9c975c'];
 // sides and ends built in the actual world; stands have faceted sleepers,
 // seats, spectators, stair aisles, ad boards, visible roof and floodlight banks.
 const sections=[
  {length:75,map:(x,y,z)=>[38+z,y,x-34],front:[-1,0,0]},
  {length:75,map:(x,y,z)=>[-38-z,y,-x-34],front:[1,0,0]},
  {length:74,map:(x,y,z)=>[x,y,7+z],front:[0,0,-1]},
  {length:74,map:(x,y,z)=>[-x,y,-75-z],front:[0,0,1]}
 ];
 for(const sx of [-1,1])for(const sz of [-1,1])sections.push({length:18,map:(x,y,z)=>[sx*(38+.707*z+.707*x),y,(sz>0?6:-74)+sz*(.707*z-.707*x)],front:[-sx*.707,0,-sz*.707]});
 for(const {length,map,front} of sections){
  const mid=length/2,q=(x,y,z)=>map(x,y,z),T=(a,b,c,d,c0,k=0,n=null)=>m.quad(q(...a),q(...b),q(...c),q(...d),c0,k,n);
  T([-mid,0,0],[mid,0,0],[mid,1.14,0],[-mid,1.14,0],'#222d34',0,front);
  for(let x=-mid;x<mid;x+=4.8){
   const c=['#193c4c','#b7c93e','#d5dfd6','#442e55','#365b61'][Math.floor(rd()*5)];
   T([x,.23,-.03],[Math.min(x+4.65,mid),.23,-.03],[Math.min(x+4.65,mid),.94,-.03],[x,.94,-.03],c,0,front);
   const k=Math.min(x+4.24,mid);for(let j=0;j<6;j++){let xx=x+.32+j*.59;if(xx+.26>k)break;const ink=c==='#b7c93e'?'#26382a':'#d5e0d5';T([xx,.43,-.048],[xx+.07,.43,-.048],[xx+.07,.70,-.048],[xx,.70,-.048],ink,M.emit,front);if(j%3!==1)T([xx,.64,-.048],[xx+.29,.64,-.048],[xx+.29,.70,-.048],[xx,.70,-.048],ink,M.emit,front);if(j%2===0)T([xx,.54,-.048],[xx+.22,.54,-.048],[xx+.22,.59,-.048],[xx,.59,-.048],ink,M.emit,front)}
  }
  for(let row=0;row<15;row++){
   const y=1.28+row*.395,z=.70+row*.72;
   T([-mid,y,z],[mid,y,z],[mid,y,z+.72],[-mid,y,z+.72],row%3?'#3a464e':'#49545a',0,[0,1,0]);
   T([-mid,y,z],[mid,y,z],[mid,y-.395,z],[-mid,y-.395,z],'#25313a',0,front);
   for(let j=0,x=-mid+.33;x<mid-.2;x+=.64,j++){
    if(j%17===0||j%17===1||rd()<.12)continue;
    const c=crowdColors[Math.floor(rd()*crowdColors.length)],skin=['#a07759','#b58e71','#d2b293','#745a49'][Math.floor(rd()*4)],off=(rd()-.5)*.16,xx=x+off,hh=.42+rd()*.11,zz=z+.31;
    T([xx-.21,y+.03,zz],[xx+.21,y+.03,zz],[xx+.19,y+hh*.72,zz],[xx-.19,y+hh*.72,zz],c,0,front);
    T([xx-.085,y+hh*.70,zz-.01],[xx+.085,y+hh*.70,zz-.01],[xx+.075,y+hh,zz-.01],[xx-.075,y+hh,zz-.01],skin,0,front);
    if(row%2===0)T([xx-.24,y+.01,zz+.13],[xx+.25,y+.01,zz+.13],[xx+.25,y+.26,zz+.13],[xx-.24,y+.26,zz+.13],'#27373f',0,front);
   }
   for(let x=-mid+1.1;x<mid;x+=10.88)T([x,y+.005,z],[x+1.10,y+.005,z],[x+1.10,y+.005,z+.70],[x,y+.005,z+.70],'#737d80',0,[0,1,0]);
  }
  for(let x=-mid+1;x<mid;x+=9.8){m.tube(q(x,1.4,.4),q(x,8.2,11.7),.065,'#77898b',M.metal,5);m.tube(q(x,8.3,11.7),q(x,11.2,3.0),.085,'#829197',M.metal,5);m.tube(q(x,11.2,3.0),q(Math.min(mid,x+6.4),8.3,11.7),.047,'#6c7d85',M.metal,5)}
  T([-mid,8.1,12.4],[mid,8.1,12.4],[mid,11.35,2.7],[-mid,11.35,2.7],'#263741',0,[0,-1,0]);
  T([-mid,11.22,2.65],[mid,11.22,2.65],[mid,11.43,2.65],[-mid,11.43,2.65],'#91a4a4',M.metal,front);
  for(let x=-mid+4;x<mid-1;x+=11.4){
   T([x-1.15,10.15,3.0],[x+1.15,10.15,3.0],[x+1.15,10.9,3.0],[x-1.15,10.9,3.0],'#53656b',M.metal,front);
   for(let i=0;i<7;i++)for(let j=0;j<2;j++){let xx=x-.96+i*.32,yy=10.25+j*.31;T([xx-.115,yy-.10,2.97],[xx+.115,yy-.10,2.97],[xx+.115,yy+.10,2.97],[xx-.115,yy+.10,2.97],'#e4faff',M.emit,front)}
  }
 }
 // Far goal provides spatial continuity in the goal-back and lateral shots.
 for(let x of [-W/2,W/2])m.tube([x,0,-68],[x,H,-68],.054,'#e8ecde',M.metal);
 m.tube([-W/2,H,-68],[W/2,H,-68],.054,'#e8ecde',M.metal);
 return m
}
let terrain;
// The identical lofts used by the fallback renderer are full depth-tested
// meshes here, lit by real surface normals and material roughness.
export function meshPainter(mesh,cam,detail){
 const N=detail?24:12;
 function surface(fn,rows,mat,extra=null){
  const base=mesh.n,co=color(mat[2]||mat[1]||mat[0]),kind=mat.material??M.cloth;
  const p0=fn([0,0,0]),X=sub(fn([1,0,0]),p0),Y=sub(fn([0,1,0]),p0),Z=sub(fn([0,0,1]),p0),t=(x,y,z)=>[p0[0]+X[0]*x+Y[0]*y+Z[0]*z,p0[1]+X[1]*x+Y[1]*y+Z[1]*z,p0[2]+X[2]*x+Y[2]*y+Z[2]*z];
  for(let j=0;j<rows.length;j++){
   const [y,rx,rz,x=0,z=0]=rows[j],prev=rows[Math.max(0,j-1)],next=rows[Math.min(rows.length-1,j+1)];
   for(let i=0;i<N;i++){
    const a=i*TAU/N,c=Math.cos(a),s=Math.sin(a),ey=extra?extra(j,c,s):0,p=t(x+c*rx,y+ey,z+s*rz);
    const tangent=add(mul(X,-rx*s),mul(Z,rz*c)),long=sub(t((next[3]||0)+c*next[1],next[0],(next[4]||0)+s*next[2]),t((prev[3]||0)+c*prev[1],prev[0],(prev[4]||0)+s*prev[2]));
    let n=norm(cross(long,tangent));const outward=add(mul(X,c),mul(Z,s));if(dot(n,outward)<0)n=mul(n,-1);
    mesh.vertex(p,n,co,kind);
   }
  }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<N;i++){const n=(i+1)%N,a=base+j*N+i,b=base+j*N+n;mesh.tri(a,b,b+N);mesh.tri(a,b+N,a+N)}
  const [y,rx,rz,x=0,z=0]=rows[0],last=rows.at(-1),bottom=mesh.vertex(t(x,y,z),norm(mul(Y,-1)),co,kind),top=mesh.vertex(t(last[3]||0,last[0],last[4]||0),norm(Y),co,kind);
  for(let i=0;i<N;i++){mesh.tri(bottom,base+(i+1)%N,base+i);mesh.tri(top,base+(rows.length-1)*N+i,base+(rows.length-1)*N+(i+1)%N)}
 }
 function bone(a,b,rows,mat){const h=sub(b,a),f=norm(h),ref=Math.abs(dot(f,[0,0,1]))>.90?[0,1,0]:[0,0,1],u=norm(cross(f,ref)),v=norm(cross(u,f));const at=p=>add(add(add(a,mul(h,p[1])),mul(u,p[0])),mul(v,p[2]));surface(at,rows,mat);return at}
 // A detail is raised very slightly off its underlying physical mesh.
 function patch(pts,c,bias=0){const mid=pts.reduce((a,p)=>add(a,mul(p,1/pts.length)),[0,0,0]),v=mul(norm(sub(cam.at,mid)),Math.min(.012,Math.abs(bias)*.43+.002));mesh.patch(pts.map(p=>add(p,v)),c,M.cloth)}
 function line(pts,c,width,bias=0){if(width<.0065)return;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(len(sub(a,b))<.0001)continue;let v=mul(norm(sub(cam.at,a)),Math.min(.018,Math.abs(bias)*.75+.005));mesh.tube(add(a,v),add(b,v),Math.max(.0015,width*.46),c,M.cloth,5)}}
 return{surface,bone,patch,line,finish(){}}
}
const phi=(1+Math.sqrt(5))/2,ico=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(norm);
export function soccerBall(mesh,p,t,omega){
 const mag=Math.hypot(...omega),k=mag?mul(omega,1/mag):[1,0,0],a=t*mag,c=Math.cos(a),sn=Math.sin(a);
 const rot=n=>add(add(mul(n,c),mul(cross(k,n),sn)),mul(k,dot(k,n)*(1-c)));
 const nLat=24,nLon=48,start=mesh.n;
 for(let j=0;j<=nLat;j++){const q=Math.PI*j/nLat;for(let i=0;i<nLon;i++){const u=TAU*i/nLon,n=rot([Math.sin(q)*Math.cos(u),Math.cos(q),Math.sin(q)*Math.sin(u)]);mesh.vertex(add(p,mul(n,R)),n,color('#f3f1e2'),M.ball)}}
 for(let j=0;j<nLat;j++)for(let i=0;i<nLon;i++){const a=start+j*nLon+i,b=start+j*nLon+(i+1)%nLon;mesh.tri(a,b,b+nLon);mesh.tri(a,b+nLon,a+nLon)}
 for(const center of ico){
  const U=norm(cross(center,Math.abs(center[1])>.9?[1,0,0]:[0,1,0])),V=cross(center,U),points=ico.filter(q=>dot(q,center)>.4&&dot(q,center)<.9).map(q=>norm(add(mul(center,.67),mul(q,.33)))).sort((a,b)=>Math.atan2(dot(a,V),dot(a,U))-Math.atan2(dot(b,V),dot(b,U)));
  const q=rot(center),black=color('#18252c'),rr=R+.0016,ci=mesh.vertex(add(p,mul(q,rr)),q,black,M.ballPatch),base=mesh.n,S=20;
  const edge=[];for(let i=0;i<points.length;i++)for(let j=0;j<4;j++){const u=j/4;edge.push(norm(add(mul(points[i],1-u),mul(points[(i+1)%points.length],u))))}
  for(let j=1;j<=4;j++)for(let i=0;i<S;i++){const u=j/4,n=rot(norm(add(mul(center,1-u),mul(edge[i],u))));mesh.vertex(add(p,mul(n,rr)),n,black,M.ballPatch)}
  for(let i=0;i<S;i++){const k=(i+1)%S;mesh.tri(ci,base+i,base+k);for(let j=0;j<3;j++){const a=base+j*S+i,b=base+j*S+k;mesh.tri(a,b,b+S);mesh.tri(a,b+S,a+S)}}
 }
}
const digitPaths={0:[[-.026,-.065],[-.026,.065],[.026,.065],[.026,-.065],[-.026,-.065]],1:[[-.021,.043],[.007,.065],[.007,-.065]],2:[[-.026,.065],[.026,.065],[.026,0],[-.026,-.065],[.029,-.065]],3:[[-.027,.065],[.027,.065],[.027,0],[-.015,0],[.027,0],[.027,-.065],[-.027,-.065]],4:[[-.027,.065],[-.027,0],[.027,0],[.027,.065],[.027,-.065]],5:[[.027,.065],[-.027,.065],[-.027,0],[.027,0],[.027,-.065],[-.027,-.065]],6:[[.027,.065],[-.027,.065],[-.027,-.065],[.027,-.065],[.027,0],[-.027,0]],7:[[-.027,.065],[.027,.065],[.004,-.065]],8:[[-.027,0],[-.027,.065],[.027,.065],[.027,-.065],[-.027,-.065],[-.027,0],[.027,0]],9:[[.027,0],[-.027,0],[-.027,.065],[.027,.065],[.027,-.065]]};
function number(mesh,r,digits){
 const s=String(digits),B=torsoTransform(r),map=(x,y)=>{const yy=.32+y,rx=lerp(.182,.222,clamp((yy-.23)/.17,0,1)),rz=lerp(.124,.147,clamp((yy-.23)/.11,0,1));return B([x,yy,-rz*Math.sqrt(Math.max(.0,1-x*x/(rx*rx)))-.012])};
 for(let i=0;i<s.length;i++){const points=digitPaths[s[i]],x=(i-(s.length-1)/2)*.079;for(let j=1;j<points.length;j++){const a=points[j-1],b=points[j];if(a[0]===b[0]&&a[1]===b[1])continue;const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),offset=[-dy/l*.010,dx/l*.010];for(let k=0;k<3;k++){
   const u=k/3,v=(k+1)/3,p=[lerp(a[0],b[0],u)+x,lerp(a[1],b[1],u)],q=[lerp(a[0],b[0],v)+x,lerp(a[1],b[1],v)];
   mesh.quad(map(p[0]+offset[0],p[1]+offset[1]),map(q[0]+offset[0],q[1]+offset[1]),map(q[0]-offset[0],q[1]-offset[1]),map(p[0]-offset[0],p[1]-offset[1]),'#e8eadc',M.cloth,norm(sub(r.body([0,.32,-.2]),r.body([0,.32,0]))));
 }}}}
function net(mesh,trans,shot,t){
 const deform=netDeflect(shot,t),back=1.54,post=W/2,roof=z=>H*(1-.11*z/back);
 for(const x of [-post,post])mesh.tube([x,0,0],[x,H,0],.057,'#e6ebdf',M.metal,12);
 mesh.tube([-post,H,0],[post,H,0],.057,'#e6ebdf',M.metal,12);
 for(const x of [-post,post]){mesh.tube([x,.02,0],[x,.02,back],.028,'#c8d5c9',M.metal,8);mesh.tube([x,.02,back],[x,roof(back),back],.017,'#a9bab3',M.metal,6)}
 const active=shot?.goal&&t>=netHit(shot).time&&t<netHit(shot).time+1.0,c=[.89,.94,.90,.34],thread=(fn,n)=>{let last=deform(fn(0));n=active?n:1;for(let i=1;i<=n;i++){let v=deform(fn(i/n));trans.tube(last,v,.0037,c,0,4);last=v}};
 for(let i=0;i<=34;i++){const x=lerp(-post,post,i/34);thread(u=>[x,u*roof(back),back],12);thread(u=>[x,roof(u*back),u*back],8)}
 for(let j=0;j<=12;j++){const y=j/12;thread(u=>[lerp(-post,post,u),y*roof(back),back],34);for(let x of [-post,post])thread(u=>[x,y*roof(u*back),u*back],8)}
 for(let j=0;j<=8;j++){const z=back*j/8;thread(u=>[lerp(-post,post,u),roof(z),z],34);for(let x of [-post,post])thread(u=>[x,u*roof(z),z],12)}
}
export const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 color;layout(location=3) in float kind;
uniform vec3 at,right,up,forward;uniform vec4 lens;
out vec3 pos,normal;out vec4 base;flat out int mat;out float depth;
void main(){vec3 q=p-at;float z=dot(q,forward);gl_Position=vec4(dot(q,right)*lens.x,dot(q,up)*lens.y+lens.z*z,1.0016*z-.2402-(kind>10.5?z*.000018:0.),z);pos=p;normal=n;base=color;mat=int(kind+.1);depth=z;}`;
export const FS=`#version 300 es
precision highp float;
in vec3 pos,normal;in vec4 base;flat in int mat;in float depth;uniform vec3 at;out vec4 frag;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
 vec3 N=normalize(normal),V=normalize(at-pos),b=base.rgb;
 if(mat==6){frag=base;return;}
 if(mat==9){float h=clamp(pos.y/56.,0.,1.);vec3 sky=mix(vec3(.24,.32,.43),vec3(.038,.075,.165),pow(h,.65));frag=vec4(sky,1.);return;}
 if(mat==1){
  vec2 xy=pos.xz;float stripe=mod(floor((xy.y+68.)/3.1),2.);
  float coarse=noise(xy*1.35),mid=noise(xy*11.),fine=noise(xy*115.);
  float aa=clamp(1.-max(length(dFdx(xy*115.)),length(dFdy(xy*115.)))*.58,0.,1.);
  float g=coarse*.25+mid*.15+(fine-.5)*aa*.25;
  b=mix(vec3(.18,.38,.145),vec3(.27,.48,.205),stripe)*(.84+g);
  N=normalize(vec3((noise(xy*29.)-.5)*.19,1.,(noise(xy*29.+18.)-.5)*.19));
 }
 if(mat==2){float grain=noise(pos.xy*245.+pos.z*12.);float weave=sin(pos.y*430.)*sin(pos.x*430.+pos.z*80.);b*=.985+.035*grain+.012*weave;}
 if(mat==3)b*=.985+.032*noise(pos.xy*165.+pos.z*12.);
 if(mat==7)b*=.82+.22*noise(pos.xz*260.+pos.y*36.);
 if(mat==11){frag=vec4(b,base.a);return;}
 if(mat==5){frag=vec4(min(vec3(1.),b*1.28),base.a);return;}
 vec3 L=normalize(vec3(-.48,.85,-.24)),L2=normalize(vec3(.64,.70,.32)),L3=normalize(vec3(.04,.71,.70));
 float diffuse=.39+.53*max(0.,dot(N,L))+.31*max(0.,dot(N,L2))+.19*max(0.,dot(N,L3));
 float rough=mat==4?48.:(mat==8||mat==10)?42.:mat==3?22.:12.;
 float sp=pow(max(0.,dot(N,normalize(V+L))),rough)*.34+pow(max(0.,dot(N,normalize(V+L2))),rough)*.17;
 float rim=pow(1.-max(0.,dot(N,V)),3.)*.075;
 vec3 lin=pow(max(b,vec3(.001)),vec3(2.2))*(diffuse*vec3(1.04,1.04,.99))+(sp*(mat==1?.10:mat==4?.58:mat==3?.22:(mat==8||mat==10)?.30:.12)+rim)*vec3(.73,.84,1.);
 vec3 lit=pow(max(lin,vec3(0.)),vec3(1./2.2));
 float fog=clamp((depth-36.)/100.,0.,.54);lit=mix(lit,vec3(.15,.21,.28),fog);
 frag=vec4(clamp(lit,0.,1.),base.a);
}`;
function compile(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
class GPUMesh{
 constructor(gl){this.gl=gl;this.vao=gl.createVertexArray();this.v=gl.createBuffer();this.i=gl.createBuffer();gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.v);let offset=0;for(const [index,size]of [[0,3],[1,3],[2,4],[3,1]]){gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,44,offset);offset+=size*4}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.i);gl.bindVertexArray(null);this.count=0}
 upload(m,usage){const gl=this.gl;gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.v);gl.bufferData(gl.ARRAY_BUFFER,m.v.subarray(0,m.n*11),usage);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.i.subarray(0,m.ni),usage);this.count=m.ni}
 draw(){if(!this.count)return;const gl=this.gl;gl.bindVertexArray(this.vao);gl.drawElements(gl.TRIANGLES,this.count,gl.UNSIGNED_INT,0)}
}
// Pure geometry construction is independently testable, including the same pose and
// goal-contact geometry that the browser uploads to its GPU. Buffers can be reused.
export function buildFrameMeshes(cam,state,actors,phys,shotTime,isFlight,w=new Mesh(50000),shade=new Mesh(2048),trans=new Mesh(9000)){
 w.reset();shade.reset();trans.reset();
  const s=state.s,shot=state.shot;
  for(const {r,variation}of actors){
   const p=cam.p(r.pelvis);if(!p||p[0]<-cam.w*.3||p[0]>cam.w*1.3||p[1]<-cam.h*.4||p[1]>cam.h*1.4)continue;
   const [x,y,z]=r.pelvis;
   shade.ellipse(x+y*.36,z+y*.23,.47+y*.12,.33+y*.08,[.015,.035,.018],.012,.37);
   for(const l of r.legs){for(const p of [l.knee,add(mul(l.hip,.55),mul(l.knee,.45))])shade.ellipse(p[0]+p[1]*.36,p[2]+p[1]*.23,.13+p[1]*.07,.16+p[1]*.08,[.012,.028,.017],.0125,.12);const [a,b,c]=l.ankle;shade.ellipse(a+b*.28,c+b*.21,.14+b*.15,.115+b*.10,[.012,.025,.015],.013,Math.max(.08,.49-b*.56))}
   // Shading is produced by vertex normals, not flat painted silhouettes.
   const detail=cam.focal/p[2]>41;paintAthlete(cam,null,r,variation,meshPainter(w,cam,detail));number(w,r,r.role==='kicker'?10:r.role==='keeper'?1:r.id+4);
  }
  const winner=actors.find(a=>a.r.trophy)?.r;
  if(winner){
   trophyMesh(w,winner.trophy,M.metal);
   for(const o of confetti(state.championAge||0)){if(len(sub(o.center,cam.at))<.75)continue;
    // Paper catches the floodlights as it turns; brightness follows its tilt.
    const c=color(o.paint),k=.55+.32*Math.abs(o.normal[1]);w.patch(o.points,[c[0]*k,c[1]*k,c[2]*k,1],M.emit,o.normal)}
  }
  shade.ellipse(phys.x+phys.y*.35,phys.z+phys.y*.23,.15+phys.y*.10,.11+phys.y*.07,[.012,.027,.016],.014,Math.max(.10,.49-phys.y*.105));
  soccerBall(w,[phys.x,phys.y,phys.z],shotTime,shot?.rotation||[0,0,0]);
  net(w,trans,isFlight?shot:null,shotTime);
  if(state.prev&&['aim','contact','power'].includes(state.phase)&&state.trace!==false){let pts=state.prev.shot.points;for(let i=4;i<pts.length;i+=5){const a=pts[i-4],b=pts[i-2];w.tube([a.x,a.y,a.z],[b.x,b.y,b.z],.014,'#bddece',M.emit,4)}}
  if(!isFlight&&state.phase!=='title'){
   const v=direction(s,state.aim),a=[s.bx,R,s.bz],d=4.2,slope=Math.tan((state.elevation??13)*Math.PI/180),b=[a[0]+v.x*d,R+d*slope,a[2]+v.z*d],off=[v.z*.06,0,-v.x*.06],big=[v.z*.22,0,-v.x*.22];
   w.quad(add(a,off),sub(a,off),sub(b,off),add(b,off),'#cce86d',M.emit,[0,1,0]);w.patch([add(b,big),sub(b,big),[b[0]+v.x*.65,b[1]+.65*slope,b[2]+v.z*.65]],'#dff586',M.emit,[0,1,0]);
   strips(w,[[s.bx,.025,s.bz],[b[0],.025,b[2]]],.045,'#a5d191',M.emit);
  }
  // Preserve trajectory readability without painting the ball over a defender.
  if(isFlight&&shot&&shotTime>.025&&shotTime<shot.end.t+.06){for(let i=1;i<=12;i++){const a=pointAt(shot,lerp(Math.max(0,shotTime-.10),Math.min(shotTime,shot.end.t),(i-1)/12)),b=pointAt(shot,lerp(Math.max(0,shotTime-.10),Math.min(shotTime,shot.end.t),i/12));if(len(sub([a.x,a.y,a.z],[b.x,b.y,b.z]))>.002)trans.tube([a.x,a.y,a.z],[b.x,b.y,b.z],.014,[.89,.96,.67,.10+.36*i/12],M.emit,4)}}
 return {world:w,shadows:shade,transparent:trans};
}
export class Stadium3D{
 static create(){if(typeof WebGL2RenderingContext==='undefined')return null;try{return new Stadium3D()}catch(e){console.warn('WebGL unavailable, using compatible renderer',e);return null}}
 constructor(){
  this.canvas=document.createElement('canvas');const gl=this.gl=this.canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});if(!gl)throw Error('no WebGL 2');
  const p=this.program=gl.createProgram();gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,VS));gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,FS));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  this.u=Object.fromEntries(['at','right','up','forward','lens'].map(k=>[k,gl.getUniformLocation(p,k)]));
  this.static=new GPUMesh(gl);terrain??=stadium();this.static.upload(terrain,gl.STATIC_DRAW);
  this.worldBuf=new GPUMesh(gl);this.shadowBuf=new GPUMesh(gl);this.netBuf=new GPUMesh(gl);this.world=new Mesh(50000);this.shadow=new Mesh(2048);this.trans=new Mesh(9000);
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
 }
 render(cam,state,actors,phys,shotTime,isFlight){
  if(this.lost)return false;const gl=this.gl,w=this.world,shade=this.shadow,trans=this.trans;w.reset();shade.reset();trans.reset();
  if(this.canvas.width!==cam.w||this.canvas.height!==cam.h){this.canvas.width=cam.w;this.canvas.height=cam.h}
  gl.viewport(0,0,cam.w,cam.h);gl.clearColor(.075,.115,.183,1);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);
  for(let key of ['at','right','up','forward'])gl.uniform3fv(this.u[key],key==='forward'?cam.f:cam[key]);
  gl.uniform4f(this.u.lens,cam.focal*2/cam.w,cam.focal*2/cam.h,1-2*cam.cy/cam.h,0);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);this.static.draw();
  buildFrameMeshes(cam,state,actors,phys,shotTime,isFlight,w,shade,trans);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);this.shadowBuf.upload(shade,gl.DYNAMIC_DRAW);this.shadowBuf.draw();
  gl.disable(gl.BLEND);gl.depthMask(true);this.worldBuf.upload(w,gl.DYNAMIC_DRAW);this.worldBuf.draw();
  gl.enable(gl.BLEND);gl.depthMask(false);this.netBuf.upload(trans,gl.DYNAMIC_DRAW);this.netBuf.draw();gl.depthMask(true);gl.disable(gl.BLEND);
  return true
 }
}
