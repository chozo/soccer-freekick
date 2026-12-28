// 開発用サーバー。index.html・src/・assets/ に加え、public/ の中身をルートのパスで返す。
// PORT でポート、HOST で待ち受けアドレスを変えられる（同じLANのスマホで試すときは HOST=0.0.0.0）。
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';

const root=new URL('../',import.meta.url),port=Number(process.env.PORT)||8080,host=process.env.HOST||'127.0.0.1';
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.svg':'image/svg+xml','.png':'image/png','.wav':'audio/wav','.txt':'text/plain; charset=utf-8'};
createServer(async(req,res)=>{
 try{
  // URL の正規化後に残る %2f などの細工を避けるため、使う文字を限定する。
  const {pathname}=new URL(req.url,'http://localhost');
  if(!/^\/[\w./-]*$/.test(pathname))throw new Error('bad path');
  const file=pathname==='/'?'index.html':/^\/(?:index\.html$|src\/|assets\/)/.test(pathname)?pathname.slice(1):'public'+pathname;
  const body=await readFile(new URL(file,root));
  res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-store'});
  res.end(body);
 }catch{
  res.writeHead(404,{'content-type':'text/plain; charset=utf-8'});res.end('Not found');
 }
}).listen(port,host,()=>console.log(`http://${host==='0.0.0.0'?'<このMacのIPアドレス>':host}:${port}/`));
