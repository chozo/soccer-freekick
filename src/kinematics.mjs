export const R=.11,clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),lerp=(a,b,t)=>a+(b-a)*t;
export function wallRise(def,t){const k=clamp((t-.105)/.59,0,1);return def.jump*4*k*(1-k)}

// The pre-kick approach is separate from the unchanged aerodynamic clock.
export const KICK_TIME=1.10, RUNUP=KICK_TIME-.60;
