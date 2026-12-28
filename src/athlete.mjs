import {gloveTip,thumbSegment,gloveSize} from './save.mjs';
// Continuous, tapered 3D anatomical surfaces. Project a loft's silhouette and shade it
// with a smooth field instead of filling each face as a flat low-poly tile. Garment,
// face and boot details are fixed to the same 3D surface as the animated skeleton.
import {add,sub,mul,norm,cross,dot,mix,len,KICKER_BUILD}from'./motion.mjs';
const tau=2*Math.PI,cs=Math.cos,sn=Math.sin;
const COLORS=[['#6c4138','#a36f55','#ca9675','#e4b793'],['#422b24','#684a36','#916345','#b08765'],['#785142','#b28065','#d7a582','#eac6a8'],['#523a31','#87604a','#b78667','#d1a282']];
const kits={kicker:['#102937','#134b79','#1b6ca4','#76a8c3'],wall:['#421f27','#843236','#b64242','#e07867'],keeper:['#4b471e','#8f7629','#c0a841','#f1d879']},
 navy=['#142631','#243746','#364b58','#52666d'],ice=['#849b94','#b7c6b8','#e0e7d7','#f5f5e7'],black=['#172924','#25372f','#465548','#64705e'];
for(const c of COLORS)c.material=3;
const M=(a,b,t)=>a+(b-a)*t;const circle=Array.from({length:18},(_,i)=>[cs(i*tau/18),sn(i*tau/18)]);
function painter(cam,ctx,detail){let list=[];
 const rgba=(c,alpha)=>c;
 function path(q,close,soft){
  ctx.beginPath();if(soft&&q.length>4){ctx.moveTo((q[0][0]+q.at(-1)[0])*.5,(q[0][1]+q.at(-1)[1])*.5);for(let i=0;i<q.length;i++){let a=q[i],b=q[(i+1)%q.length];ctx.quadraticCurveTo(a[0],a[1],(a[0]+b[0])*.5,(a[1]+b[1])*.5)}}else{ctx.moveTo(q[0][0],q[0][1]);for(const v of q.slice(1))ctx.lineTo(v[0],v[1])}if(close)ctx.closePath()
 }
 function queue(q,fill,stroke,width,soft=false,bias=0){if(q.length<2||q.some(v=>!v))return;const z=q.reduce((s,v)=>s+v[2],0)/q.length;if(q.every(v=>v[0]<-6)||q.every(v=>v[0]>cam.w+6)||q.every(v=>v[1]<-6)||q.every(v=>v[1]>cam.h+6))return;list.push({q,z:z+bias,fill,stroke,width,soft})}
 const patch=(pts,c,bias=0)=>queue(pts.map(p=>cam.p(p)),c,null,0,false,bias);
 function line(pts,c,width,bias=0){let q=pts.map(p=>cam.p(p));if(q.some(v=>!v))return;queue(q,null,c,Math.max(.48,Math.min(4,width*cam.focal/q[0][2])),false,bias)}
 // Body surface is sampled in world coordinates. Camera-relative tangent stations keep
 // wrists, neck, calves and rolling shoulders smooth at any view angle.
 function surface(fn,rows,mat,extra=null,bias=0){
 // All skeletal part transforms are affine for a given pose. Compose pose->camera once,
 // not once per ring vertex; this keeps the articulated model practical without WebGL.
 const O=cam.cam(fn([0,0,0])),X=sub(cam.cam(fn([1,0,0])),O),Y=sub(cam.cam(fn([0,1,0])),O),Z=sub(cam.cam(fn([0,0,1])),O);
 const at=(x,y,z)=>[O[0]+X[0]*x+Y[0]*y+Z[0]*z,O[1]+X[1]*x+Y[1]*y+Z[1]*z,O[2]+X[2]*x+Y[2]*y+Z[2]*z];
 const centers=rows.map(([y,rx,rz,x=0,z=0])=>{let c=at(x,y,z);return c[2]>.12?cam.screen(c):null});if(centers.some(v=>!v))return;
 let a=centers[0],b=centers.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],dd=Math.hypot(dx,dy)||1,ux=-dy/dd,uy=dx/dd;if(ux<0){ux=-ux;uy=-uy}
 let left=[],right=[],xmin=1e4,xmax=-1e4;
 for(let j=0;j<rows.length;j++){const [y,rx,rz,x=0,z=0]=rows[j];let lo=Infinity,hi=-Infinity,l,h;const c0=at(x,y,z);
 for(let i=0;i<circle.length;i+=detail?1:2){const [c,s]=circle[i],u=c*rx,v=s*rz,ey=extra?extra(j,c,s):0;
  const dep=c0[2]+X[2]*u+Z[2]*v+Y[2]*ey;if(dep<=.12)return;const zf=cam.focal/dep,px=.5*cam.w+zf*(c0[0]+X[0]*u+Z[0]*v+Y[0]*ey),py=cam.cy-zf*(c0[1]+X[1]*u+Z[1]*v+Y[1]*ey),k=px*ux+py*uy;
  if(k<lo){lo=k;l=[px,py,dep]}if(k>hi){hi=k;h=[px,py,dep]}
 }left.push(l);right.push(h);xmin=Math.min(xmin,lo);xmax=Math.max(xmax,hi);}
 const points=left.concat(right.reverse());if(xmax-xmin<.25)return;let mid=centers[Math.floor(centers.length/2)],off=mid[0]*ux+mid[1]*uy;let g=ctx.createLinearGradient(mid[0]+(xmin-off)*ux,mid[1]+(xmin-off)*uy,mid[0]+(xmax-off)*ux,mid[1]+(xmax-off)*uy);
 const illum=dot(cam.right,norm([-.42,.72,-.39])),lit=illum<0?.28:.68;
 g.addColorStop(0,mat[0]);g.addColorStop(.11,mat[1]);g.addColorStop(Math.max(.16,lit-.17),mat[2]);g.addColorStop(lit,mat[3]);g.addColorStop(Math.min(.91,lit+.16),mat[2]);g.addColorStop(.95,mat[1]);g.addColorStop(1,mat[0]);
 queue(points,g,null,0,true,bias);
 }
 function bone(a,b,rows,mat,bias=0){const h=sub(b,a),f=norm(h),ref=Math.abs(dot(f,[0,0,1]))>.90?[0,1,0]:[0,0,1],u=norm(cross(f,ref)),v=norm(cross(u,f));const at=p=>add(add(add(a,mul(h,p[1])),mul(u,p[0])),mul(v,p[2]));surface(at,rows,mat,null,bias);return at}
 function finish(){list.sort((a,b)=>b.z-a.z);ctx.lineJoin='round';ctx.lineCap='round';for(const {q,fill,stroke,width,soft}of list){path(q,!!fill,soft);if(fill){ctx.fillStyle=fill;ctx.fill()}else{ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}}
 return{surface,bone,patch,line,finish};
}
const tm=(tr,x,y,z)=>p=>tr([p[0]+x,p[1]+y,p[2]+z]);
const tube=[[0,.01,.01],[.15,.62,.69],[.42,1,1],[.78,.85,.88],[1,.10,.11]];
const blob=(r,x,y,z,rx,ry,rz,material,p,bi=0)=>p.surface(tm(r,x,y,z),tube.map(([a,b,c])=>[(a-.5)*2*ry,b*rx,c*rz]),material,null,bi);
const shirtProfile=[[-.005,.139,.100,0,-.005],[.024,.178,.130],[.063,.183,.136],[.089,.166,.125,0,.008],[.16,.161,.117],[.24,.181,.124],[.319,.204,.151,0,.008],[.397,.218,.145],[.472,.232,.117,0,-.005],[.506,.206,.103],[.531,.124,.083],[.541,.08,.073]];
const headProfile=[[.030,.045,.057,0,.047],[.052,.071,.077,0,.032],[.083,.085,.088,0,.026],[.125,.102,.101,0,.016],[.154,.106,.110,0,.014],[.189,.102,.113,0,.010],[.233,.096,.104,0,.008],[.254,.073,.082,0,.007],[.27,.026,.038,0,0]];
// Shared by the Canvas and GPU garment/detail/number geometry. An affine
// transform keeps the jersey seams attached to the narrower anatomical surface.
export function torsoTransform(s){return s.role==='kicker'?p=>s.body([p[0]*KICKER_BUILD.torsoWidth,p[1],p[2]*KICKER_BUILD.torsoDepth]):s.body}
export function paintAthlete(cam,ctx,s,variation=0,mesh=null){
 const q=cam.p(s.pelvis);if(!q||q[2]<.52||q[0]<-cam.focal*.65/q[2]||q[0]>cam.w+cam.focal*.65/q[2]||q[1]>cam.h+cam.focal*1.0/q[2])return;
 const res=cam.focal/q[2],hi=res>47,close=res>72,p=mesh||painter(cam,ctx,hi);
 const {head:F,role,id,legs,arms}=s,B=torsoTransform(s),lean=role==='kicker',skin=COLORS[variation%4],shirt=kits[role],sock=role==='keeper'?black:role==='wall'?ice:['#abc3bf','#d5dfcf','#ecede0','#faf9ee'];
 const trim=role==='kicker'?'#d4ed96':role==='wall'?'#f3d4aa':'#1d393a',pip=role==='kicker'?'#a0ccd8':'#e9aa86',hair=[['#1a181a','#30221e','#392d26','#514139'],['#181a19','#252320','#3d322b','#514136'],['#29221c','#49372c','#5e4937','#77614d'],['#1a1a1c','#242326','#353237','#484347']][variation%4],facing=dot(norm(sub(cam.at,s.pelvis)),norm(sub(F([0,.15,.12]),F([0,.15,0]))));
 hair.material=7;
 const face=(tr,pts,c,bias)=>p.patch(pts.map(tr),c,bias),stroke=(tr,pts,c,width,bias)=>p.line(pts.map(tr),c,width,bias);
 const scaledBone=(a,b,rows,mat,factor)=>{const f=lean?factor:1,at=p.bone(a,b,rows.map(([y,rx,rz,x=0,z=0])=>[y,rx*f,rz*f,x*f,z*f]),mat);return v=>at([v[0]*f,v[1],v[2]*f])};
 // Separate pelvic volume with waistband and two shorts legs; deformation follows the thigh bones.
 p.surface(lean?v=>s.body([v[0]*KICKER_BUILD.pelvisWidth,v[1],v[2]*.96]):B,[[-.10,.123,.114],[0,.16,.134],[.043,.16,.129],[.059,.146,.116]],navy);
 for(let i=0;i<2;i++){
 const leg=legs[i],side=i?1:-1,k=leg.knee,a=leg.ankle,h=leg.hip;
 scaledBone(h,k,[[.555,.10,.099],[.63,.096,.098],[.74,.084,.089],[.90,.068,.078],[1.02,.061,.067]],skin,KICKER_BUILD.thigh);
 const shorts=scaledBone(h,k,[[-.08,.098,.114],[.04,.125,.138],[.26,.124,.139],[.44,.118,.128],[.589,.117,.124],[.615,.110,.120]],navy,KICKER_BUILD.shorts);
 // An actual hem and side tape remain visible from front and back and cover the hidden upper thigh.
 p.line([shorts([-.096,.585,-.062]),shorts([0,.592,-.124]),shorts([.094,.588,-.074])],pip,.011,-.017);
 p.line([shorts([-.093,.585,.066]),shorts([0,.592,.123]),shorts([.095,.588,.068])],pip,.011,-.017);
 if(hi){p.line([shorts([side*.10,.16,.084]),shorts([side*.095,.30,.095]),shorts([side*.101,.48,.075])],navy[1],.010,-.014);p.line([shorts([side*.05,.42,-.111]),shorts([side*.036,.55,-.119])],navy[2],.006,-.015)}
 if(hi)p.line([shorts([side*.121,.12,-.036]),shorts([side*.118,.42,-.032]),shorts([side*.114,.55,-.028])],trim,.013,-.011);
 const sh=scaledBone(k,a,[[-.10,.051,.052],[0,.065,.072],[.18,.075,.079],[.31,.078,.086],[.49,.062,.077],[.69,.044,.056],[.91,.038,.040],[1.04,.034,.041]],sock,KICKER_BUILD.calf);
 if(hi){for(let y of [.085,.113,.138]){p.line([sh([-.056,y,-.043]),sh([0,y,-.079]),sh([.062,y,-.049])],role==='kicker'?'#34758b':'#98785d',.006)}
  stroke(leg.shoe,[[-.044,-.045,-.076],[-.048,-.053,.055],[-.028,-.05,.162]],'#d7d0b4',.010)}
 let shoeMat=role==='kicker'?['#503719','#ad6d24','#d2a044','#e5c179']:role==='wall'?navy:black;
 if(role==='kicker')shoeMat.material=7;
 p.surface(leg.shoe,[[-.080,.040,.095,0,.045],[-.073,.058,.136,0,.051],[-.055,.063,.143,0,.056],[-.036,.062,.141,0,.053],[-.012,.055,.101,0,.017],[.018,.047,.069,0,-.016],[.043,.035,.043,0,-.011]],shoeMat);
 if(hi){for(let j=0;j<5;j++)stroke(leg.shoe,[[-.031,-.008-j*.005,.030+j*.026],[.019,-.001-j*.006,.044+j*.023]],'#eee0b9',.005,-.005);face(leg.shoe,[[side*.058,-.049,-.041],[side*.062,-.028,.078],[side*.061,-.048,.047]],'#eff2cd',-.014)}
 }
 p.surface(B,shirtProfile,shirt);
 if(hi){for(let v of [-1,1]){for(let j=0;j<3;j++){let y=.23+j*.06;stroke(B,[[v*.165,y,.084],[v*.12,y-.026,.111],[v*.081,y-.012,.123]],shirt[1],.004,-.011);stroke(B,[[v*.17,y,-.086],[v*.117,y-.028,-.114],[v*.085,y-.016,-.122]],shirt[1],.004,-.011)}
 stroke(B,[[v*.17,.45,.107],[v*.15,.37,.138],[v*.17,.315,.13]],shirt[2],.005,-.013)}}
 
 p.surface(B,[[.522,.115,.087],[.532,.105,.081],[.542,.087,.077],[.546,.082,.076]],role==='kicker'?navy:shirt);
 p.surface(B,[[.526,.057,.061],[.551,.079,.072],[.613,.067,.070,0,.005],[.659,.069,.069,0,.012]],skin);
 // Raglan sleeve panels and seams stay on the cloth as the shoulder rotates.
 // Scale both the loft and its detail coordinates (stitch lines and cuff).

 for(let i=0;i<2;i++){let side=i?1:-1,{shoulder:a,elbow:b,wrist:c}=arms[i];const upper=scaledBone(a,b,[[-.19,.037,.044],[-.05,.089,.097],[.20,.100,.100],[.44,.083,.087],[.59,.078,.079]],shirt,KICKER_BUILD.upperArm);
 scaledBone(a,b,[[.41,.070,.065],[.56,.077,.079],[.70,.076,.081],[.90,.059,.062],[1.02,.050,.052]],skin,KICKER_BUILD.upperArm);
 scaledBone(b,c,[[-.09,.049,.052],[.09,.061,.065],[.26,.061,.066],[.46,.055,.056],[.74,.039,.044],[1,.032,.036]],role==='keeper'?shirt:skin,KICKER_BUILD.forearm);
 if(hi){p.line([upper([0,.01,-.084]),upper([0,.25,-.101]),upper([0,.43,-.089])],pip,.014);p.line([upper([-.056,.56,-.051]),upper([0,.565,-.079]),upper([.052,.57,-.052])],trim,.012)}
 const fore=norm(sub(c,b)),tip=role==='keeper'?gloveTip(arms[i]):add(c,mul(fore,.119));let hand=role==='keeper'?['#798d73','#adbc9d','#e2e9c6','#f3f4de']:skin;
 const f=role==='keeper'?gloveSize(arms[i]):1,handAt=p.bone(c,tip,[[-.16,.031,.03],[.10,.041,.033],[.44,.047,.031],[.65,.045,.025],[.90,.035,.020],[1,.020,.016]].map(([y,rx,rz])=>[y,rx*f,rz*f]),hand),ha=v=>handAt([v[0]*f,v[1],v[2]*f]);
 const thumb=role==='keeper'?thumbSegment(arms[i],i):[ha([side*.031,.2,.002]),ha([side*.052,.67,.019])];p.bone(...thumb,[[0,.018,.019],[.45,.018,.018],[1,.010,.011]],hand);
 if(hi){for(let v of [-.017,0,.018])p.line([ha([v,.53,-.030]),ha([v*.86,.89,-.019])],role==='keeper'?'#6c876a':skin[1],.0035);if(role==='keeper')p.bone(c,tip,[[-.18,.036,.034],[.09,.043,.037],[.13,.039,.031]],navy)}
 }
 const side=facing>0?1:-1;
 // Side inserts, shoulder yoke, diagonal shirt creases & ventilation perforations.
 for(let v of [-1,1]){
 face(B,[[v*.146,.035,-.070],[v*.158,.16,-.043],[v*.195,.32,-.061],[v*.195,.24,-.016],[v*.165,.05,-.011]],shirt[0],-.012);
 stroke(B,[[v*.081,.529,-.056],[v*.15,.48,-.096],[v*.201,.431,-.094]],trim,.010,-.04);
 if(hi){stroke(B,[[v*.166,.331,-.083],[v*.128,.301,-.113],[v*.120,.288,-.110]],shirt[2],.005,-.006);stroke(B,[[v*.155,.082,-.065],[v*.085,.094,-.112],[v*.017,.08,-.128]],shirt[1],.009,-.011);stroke(B,[[v*.145,.057,-.081],[v*.060,.068,-.126]],shirt[0],.005,-.008)}
 }
 if(facing>.06){face(B,[[.080,.433,.126],[.120,.423,.119],[.112,.385,.132],[.096,.376,.142],[.083,.397,.141]],trim,-.023);stroke(B,[[-.135,.419,.109],[-.105,.435,.127],[-.080,.427,.137]],trim,.013,-.021)}
 p.surface(F,headProfile,skin);
 if(mesh||close){blob(F,0,.128,.103,.023,.041,.027,skin,p);blob(F,-.036,.132,.090,.038,.030,.024,skin,p);blob(F,.036,.132,.090,.038,.030,.024,skin,p);}
 for(let v of [-1,1]){blob(F,v*.101,.144,.014,.021,.036,.022,skin,p);if(hi)stroke(F,[[v*.114,.162,.02],[v*.12,.15,.029],[v*.117,.132,.02]],skin[1],.005,-.008)}
 // Sculpted crown, lower nape, temple fade. The hairline is higher above the brow than behind the ears.
 p.surface(F,[[.166,.108,.112,0,.005],[.201,.113,.121,0,.006],[.234,.111,.119,-.004,.007],[.251,.096,.115,-.008,.009],[.274,.066,.087,-.014,.009],[.281,.018,.036,-.023,.001]],hair,
 (j,c,z)=>j===0?.046*z+.009*Math.sin(3*c+id)*Math.abs(z):j===1?.011*z:0,-.060);
 if(hi){
 for(let i=0;i<10;i++){let angle=i*.59+variation*.55,c=cs(angle),z=sn(angle);if(dot(sub(F([c*.1,.19,z*.1]),F([0,.19,0])),sub(cam.at,F([0,.19,0])))<0)continue;
 stroke(F,[[c*.09,.244+.008*cs(i),z*.108],[c*.105,.218+.007*sn(i),z*.116],[c*.102,.178+z*.046,z*.105]],hair[i%3?1:2],.004,-.061)}
 }
 if(facing>-.09){
 // Eye sockets, brows, two-plane nose, lips rather than painted circular eyes.
 for(let v of [-1,1]){stroke(F,[[v*.024,.165,.118],[v*.046,.17,.116],[v*.065,.166,.102]],hair[1],.008,-.012);
 if(hi){if(mesh||close){blob(F,v*.044,.153,.110,.020,.008,.006,['#858e88','#a0aaa3','#eeeeDF','#f4efde'],p);blob(F,v*.043,.153,.117,.006,.006,.004,['#1b231e','#322f29','#34372f','#4d4d3b'],p)}stroke(F,[[v*.027,.152,.119],[v*.047,.155,.120],[v*.062,.151,.111]],skin[0],.008,-.012);stroke(F,[[v*.036,.151,.122],[v*.050,.150,.118]],'#63584d',.004,-.012)}}
 face(F,[[-.018,.132,.122],[.001,.165,.126],[.008,.118,.145],[-.023,.113,.123]],skin[2],-.018);face(F,[[.001,.164,.126],[.023,.114,.124],[.008,.118,.145]],skin[1],-.020);
 stroke(F,s.celebratingRun?[[-.028,.101,.114],[-.013,.092,.123],[.013,.092,.123],[.028,.101,.114]]:[[-.026,.094,.114],[0,.092,.123],[.026,.095,.116]],'#895a4c',.0055,-.015);
 if(s.celebratingRun&&hi)face(F,[[-.022,.098,.118],[.022,.098,.118],[.012,.091,.124],[-.012,.091,.124]],'#f3e9d4',-.016);
 }
 // A bowed back needs the print attached to the jersey, not an upright billboard.
 // On the compatible Canvas renderer, use projected surface quads like the GPU number.
 if(s.defeated&&!mesh){
  const centre=B([0,.32,-.148]),back=norm(sub(centre,B([0,.32,0])));
  if(dot(norm(sub(cam.at,centre)),back)>.20){
   const paths=[[[-.021,.043],[.007,.065],[.007,-.065]],[[-.026,-.065],[-.026,.065],[.026,.065],[.026,-.065],[-.026,-.065]]];
   const map=(x,y)=>{const yy=.32+y,rx=M(.182,.222,Math.max(0,Math.min(1,(yy-.23)/.17))),rz=M(.124,.147,Math.max(0,Math.min(1,(yy-.23)/.11)));return B([x,yy,-rz*Math.sqrt(Math.max(0,1-x*x/(rx*rx)))-.012])};
   for(let i=0;i<paths.length;i++){const path=paths[i],x=(i-.5)*.079;
    for(let j=1;j<path.length;j++){const a=path[j-1],b=path[j],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy),ox=-dy/l*.010,oy=dx/l*.010;
     p.patch([map(a[0]+x+ox,a[1]+oy),map(b[0]+x+ox,b[1]+oy),map(b[0]+x-ox,b[1]-oy),map(a[0]+x-ox,a[1]-oy)],'#e8eadc',-.028)
    }
   }
  }
 }
 p.finish();return {back:facing<-.34,pos:B([0,.321,-.146]),name:B([0,.445,-.135]),scale:s.scale};
}
