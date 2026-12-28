// dist/ を /soccer-freekick/ のパスで配信し、インストール済みの Chrome で操作を確認する。
// 環境変数 E2E_URL を指定すると、起動中のサーバーに対して同じ確認をする。
// スクリーンショットは引数のフォルダに保存する（省略時は保存しない）。
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdirSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {extname,join} from 'node:path';
import {chromium} from 'playwright-core';

const base='/soccer-freekick/',dist=new URL('../dist/',import.meta.url),shots=process.argv[2];
if(shots)mkdirSync(shots,{recursive:true});
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.wav':'audio/wav'};
const server=createServer(async(req,res)=>{
 try{
  let {pathname}=new URL(req.url,'http://localhost');
  if(!/^\/[\w./-]*$/.test(pathname))throw new Error('bad path');
  if(pathname===base)pathname+='index.html';
  const body=await readFile(new URL(pathname.slice(1),dist));
  res.writeHead(200,{'content-type':types[extname(pathname)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const url=process.env.E2E_URL||`http://127.0.0.1:${server.address().port}${base}`;
const sizes=[['phone',390,844],['small',360,640],['pc',1280,800]];

async function check(browser,[name,width,height]){
 const page=await browser.newPage({viewport:{width,height}}),errors=[],loaded=new Set();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());else loaded.add(r.url().slice(url.length));});
 const shot=label=>shots&&page.screenshot({path:join(shots,`${name}-${label}.png`)});
 const phase=p=>page.waitForFunction(p=>document.getElementById('app').dataset.phase===p,p,{timeout:30000});
 const fits=async(...ids)=>{for(const id of ids){
  const b=await page.locator('#'+id).boundingBox();
  assert.ok(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width+1&&b.y+b.height<=height+1,`${name}: #${id} が画面外 ${JSON.stringify(b)}`);
 }};

 await page.goto(url,{waitUntil:'networkidle'});
 await phase('title');await fits('start','practiceStart','practiceChoice','help');await shot('title');
 await page.click('#help');await page.click('#dismiss');

 // 練習ステージ1で、方向 → 打点 → パワー → 結果 → 再挑戦 → タイトルまで進める。
 await page.selectOption('#practiceChoice','0');await page.click('#practiceStart');
 await phase('aim');await fits('aimOk','aimSlider','pitchSlider','menu');await shot('aim');
 await page.click('#aimOk');await phase('contact');await fits('disc','contactOk');
 await page.click('#contactOk');await phase('power');await fits('shoot');
 await page.click('#shoot');await phase('flight');
 // ゴールした場合はリプレイを飛ばす。
 await page.waitForFunction(()=>['replay','result'].includes(document.getElementById('app').dataset.phase),null,{timeout:40000});
 if(await page.locator('#skipReplay').isVisible())await page.click('#skipReplay');
 await phase('result');await fits('again');await shot('result');
 const result=(await page.locator('#resultTitle').textContent()).trim();assert.ok(result,'結果が空');
 await page.click('#again');await phase('aim');
 await page.click('#menu');await phase('title');

 // 公式戦は中断の確認を挟んでタイトルへ戻る。
 await page.click('#start');await phase('aim');assert.ok(await page.locator('#matchHud').isVisible());
 await page.click('#menu');await page.click('#quitConfirm');await phase('title');

 for(const f of ['favicon.svg','ogp.png','assets/sounds/stadium.wav','assets/sounds/goal-cheer-v15.wav'])assert.equal((await page.request.get(url+f)).status(),200,f);
 for(const f of ['src/style.css','src/main.mjs','assets/sounds/stadium.wav'])assert.ok(loaded.has(f),f+' を読み込んでいない');
 assert.deepEqual(errors,[],name);
 await page.close();console.log(`OK ${name} ${width}x${height} 結果「${result}」`);
}

const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try{await Promise.all(sizes.map(s=>check(browser,s)));}
finally{await browser.close();server.close();}
