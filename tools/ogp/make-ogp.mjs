// OGP画像（public/ogp.png、1200×630）を作る。
// 背景はゲーム本体の描画（src/）をそのまま使う。タイトルデモの1本目を決まった時刻で描くので、毎回同じ場面になる。
// インストール済みの Google Chrome と、macOS のヒラギノ書体を使う。
// 使い方: npm run ogp   （場面を変えて試す: OGP_AT=0.8 OGP_OUT=/tmp/a.png node tools/ogp/make-ogp.mjs）
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root=new URL('../../',import.meta.url),origin='http://ogp.local/';
const out=process.env.OGP_OUT||fileURLToPath(new URL('public/ogp.png',root));
const at=Number(process.env.OGP_AT)||1.02; // キックから球の到達までを1とした時刻
const types={'.mjs':'text/javascript','.svg':'image/svg+xml'};

const html=`<!doctype html><html lang="ja"><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;color:#fff;font-family:"Hiragino Sans","Hiragino Kaku Gothic ProN",sans-serif}
canvas{position:absolute;left:0;top:0;width:1740px;height:630px}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,22,16,.88),rgba(6,26,19,.66) 38%,rgba(6,26,19,0) 62%)}
.copy{position:absolute;left:56px;top:0;height:630px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
.copy img{width:108px;height:108px}
h1{font-weight:900;font-size:76px;line-height:1.12;letter-spacing:-.05em;margin:20px 0 18px -4px;white-space:nowrap;text-shadow:0 5px 0 #08201788,0 10px 30px #000a}
h1 b{display:block;color:#c7f565;font-size:122px;font-weight:900;letter-spacing:-.02em}
p{font-weight:800;font-size:31px;line-height:1.45;text-shadow:0 2px 10px #000c}
.url{margin-top:22px;font-weight:700;font-size:24px;letter-spacing:.02em;color:#10251b;background:#c7f565;padding:9px 20px;border-radius:7px}
</style><canvas id="c"></canvas><div class="shade"></div><div class="copy"><img src="/public/favicon.svg" alt=""><h1>フリーキックを<b>決めろ！</b></h1><p>壁を越えて、曲げて、落とす。<br>狙いと回転でゴールの隅へ！</p><div class="url">game.chozo.net/soccer-freekick</div></div></html>`;

const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:1200,height:630}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(origin+'**',async r=>{
  const {pathname}=new URL(r.request().url());
  if(pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(!/^\/(src|public)\/[\w.-]+$/.test(pathname))return r.fulfill({status:404});
  return r.fulfill({contentType:types[extname(pathname)]||'application/octet-stream',body:await readFile(new URL('.'+pathname,root))});
 });
 await page.goto(origin);
 const renderer=await page.evaluate(async at=>{
  const [{Scene},{TitleDemo},{KICK_TIME}]=await Promise.all(['scene','title-demo','kinematics'].map(m=>import(`/src/${m}.mjs`)));
  const canvas=document.getElementById('c'),clip=new TitleDemo().clips[0],age=KICK_TIME+clip.shot.end.t*at;
  await document.fonts.ready;
  new Scene(canvas).render({...clip,replayIndex:0,age,replayAge:age,displayAge:age,prev:null,trace:false},0);
  return canvas.dataset.renderer;
 },at);
 if(errors.length)throw new Error(errors.join('\n'));
 if(renderer!=='webgl2')throw new Error('WebGL2 で描画できていない');
 await page.screenshot({path:out});
}finally{await browser.close();}
console.log(out+' を作りました');
