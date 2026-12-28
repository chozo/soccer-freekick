// Pure input state. The camera is local to the view: nothing here can change ball physics.
// A multi-touch owns the whole contact sequence until every finger is up.
import{clamp}from'./kinematics.mjs';
export class Inspection{
 constructor(){this.points=new Map();this.reset()}
 reset(){this.clear();this.x=0;this.y=0}
 clear(){this.points.clear();this.multi=false;this.base=null}
 get mouseView(){return this.multi&&[...this.points.values()].some(p=>p.type==='mouse')}
 // Shift may be pressed after the mouse was already down. Claim the rest of
 // that gesture for the camera, using the last position as its new origin.
 startMouseView(){if(this.multi||this.points.size!==1||[...this.points.values()][0].type!=='mouse')return false;this.multi=true;this.rebase();return true}
 get moved(){return Math.abs(this.x)+Math.abs(this.y)>.0001}
 center(){let x=0,y=0;for(const v of this.points.values()){x+=v.x;y+=v.y}let n=this.points.size;return{x:x/n,y:y/n}}
 rebase(){if(!this.points.size)return;this.base={...this.center(),vX:this.x,vY:this.y}}
 down(e,angle,elevation){let type=e.pointerType||'mouse';if(type==='mouse'&&(e.button??0)!==0)return false;
  if(this.points.has(e.pointerId)||[...this.points.values()].some(v=>v.type!==type))return false;
  this.points.set(e.pointerId,{x:e.clientX,y:e.clientY||0,type});if(this.points.size===1){this.multi=type==='mouse'&&!!e.shiftKey;this.angle=angle;this.elevation=elevation}
  else this.multi=true;this.rebase();return true}
 move(e,w,h){let p=this.points.get(e.pointerId);if(!p)return null;if(e.shiftKey&&p.type==='mouse')this.startMouseView();p.x=e.clientX;p.y=e.clientY||0;
  const c=this.center(),b=this.base,dx=c.x-b.x,dy=c.y-b.y;
  if(this.multi){if(this.points.size<2&&p.type!=='mouse')return null;
   this.x=clamp(b.vX+dx/(w*.37),-1,1);this.y=clamp(b.vY-dy/(h*.34),-1,1);return 'view'}
  if(p.type==='touch'&&Math.hypot(dx,dy)<4)return null;
  return {angle:this.angle+dx*59/w,elevation:this.elevation-dy*48/h}}
 up(id){if(!this.points.delete(id))return;if(this.points.size)this.rebase();else this.clear()}
 scroll(dx,dy,w,h){this.x=clamp(this.x-dx/(w*.37),-1,1);this.y=clamp(this.y+dy/(h*.34),-1,1)}
}
