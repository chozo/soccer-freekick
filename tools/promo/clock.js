// ゲームの requestAnimationFrame と performance.now を撮影用の時計に置き換える。main.mjs より先に読む。
(()=>{
 let now=1000,queue=[],id=0;
 performance.now=()=>now;
 window.requestAnimationFrame=f=>{queue.push(f);return ++id};
 window.__clock={advance(dt){now+=dt*1000;const q=queue;queue=[];for(const f of q)f(now)}};
})();
