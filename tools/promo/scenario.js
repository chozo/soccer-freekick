// 告知動画の台本。BGMや派手な演出は使わず、実際のプレイをそのまま見せて最後にタイトルを出す。

export const config={
 slug:'soccer-freekick',url:'https://game.chozo.net/soccer-freekick/',
 game:{width:390,height:693},
 serveDir:'dist/soccer-freekick',gamePath:'/__promo/game.html',
 targetLufs:-26, // 音は控えめに（標準の -14 では大きすぎた）
 duration:[28,38],
 music:false // BGMなし。スタジアムの声援・キック音・ゴール歓声だけ
};

const ease=x=>x*x*(3-2*x);

export default async function(p){
 const call=p.call,frames=async(sec,f)=>{const n=Math.round(sec*30);for(let i=1;i<=n;i++){await f(ease(i/n));await p.wait(1/30)}};
 const tap=async id=>{await call('point',id);await p.wait(.2);await call('click',id);await p.wait(.1);await call('release')};
 const slide=async(id,to,sec)=>{const from=await call('value',id);await frames(sec,u=>call('slide',id,from+(to-from)*u))};

 // 1本のフリーキックを見せる。expect は結果の表示（SAVED など）で、違う結果になったら止める。
 async function play([aim,elevation,cx,cy,power],expect,pace=1,slow=false){
  await slide('aimSlider',aim,.7*pace);await slide('pitchSlider',elevation,.5*pace);await call('release');await p.wait(.15);await tap('aimOk');
  const [x,y]=spot;await p.wait(.15);await call('disc',x,y,'pointerdown');
  await frames(.5*pace,u=>call('disc',x+(cx-x)*u,y+(cy-y)*u,'pointermove'));await call('disc',cx,cy,'pointerup');spot=[cx,cy];
  await p.wait(.15);await call('release');await p.wait(.15);await tap('contactOk');
  await call('point','shoot');await call('arm',power);
  await p.until(s=>s.phase==='flight',{max:4});await p.wait(.1);await call('release');
  if(slow){await p.wait(1.05);p.speed(.45,{badge:false})} // 蹴った直後から、跳ね返るまでをゆっくり見せる
  await p.until(s=>s.ended,{max:8});const {result}=await p.state();
  if(!result.startsWith(expect))throw new Error(expect+' のはずが '+result);
  console.log(' ',expect,p.time.toFixed(2));
  if(slow){await p.wait(.9);p.speed(1)}
  await p.until(s=>s.phase!=='flight',{max:3});
 }
 let spot=[0,0];

 // すべてステージ1。どの球も壁の上か横を越えてゴールを狙う。
 await p.seed(1);await call('step',1/60);await call('click','start');await call('audio.resync');
 await p.wait(1.4);await call('click','stageIntro');await p.wait(.2);
 await play([-6,17,.77,.46,66],'JUST WIDE');await p.wait(.3);await tap('again');
 // 壁の上を越えるはずが、跳んだ選手の頭に当たる（跳ばなければゴールに入る球）。
 await play([3,17,.81,.2,61],'BLOCKED',.8,true);await p.wait(.3);
 // 公式戦は3本失敗で終わるため、撮らずに同じ球をもう1本蹴り、「同じステージから再開」で続ける。
 await call('click','again');await call('click','aimOk');await call('click','contactOk');await call('arm',61);
 if(!await p.until(s=>s.phase==='summary',{max:10,record:false}))throw new Error('再開できませんでした');
 await call('click','restartOfficial');await call('click','stageIntro');await call('audio.resync');
 await p.wait(.2);
 // 横っ飛びでセーブされる → 横っ飛びの先を抜けて決まる
 await play([-4,21,.09,.44,52],'SAVED',.8);await p.wait(.3);await tap('again');
 await play([0,19,.86,.14,49],'GOAL!',.8);
 await p.skip(2.2);await call('audio.resync');await p.wait(2.4); // ゴール裏のリプレイ（助走は省く）
 await call('click','skipReplay');await p.wait(1);
 console.log('end',p.time);
 await call('audio.fadeOut',3);
 p.endCard({logo:'/favicon.svg',title:'フリーキックを\n決めろ！',sub:'全10ステージの3Dフリーキック',cta:'ブラウザで無料で遊べます',dur:3.5});
 await p.wait(3.5);
}
