export const R=.11,clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),lerp=(a,b,t)=>a+(b-a)*t;
// 壁の位置を通る高さ（ボールの中心、m）がこれより低い球には、壁は跳ばずに立ったまま塞ぐ。
// 跳んだときの足元より高く、立った選手の頭より十分低い値にする。
export const LOW_BALL=1.1;
export function wallRise(def,t,shot){if(shot?.wallStays)return 0;const k=clamp((t-.105)/.59,0,1);return def.jump*4*k*(1-k)}

// The pre-kick approach is separate from the unchanged aerodynamic clock.
export const KICK_TIME=1.10, RUNUP=KICK_TIME-.60;
