// 配信用ファイルを dist/soccer-freekick/ に生成する。dist/ は毎回空にするので直接編集しない。
import {cpSync,mkdirSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=new URL('../',import.meta.url),at=p=>fileURLToPath(new URL(p,root));
const out='dist/soccer-freekick/',filter=src=>!src.endsWith('.DS_Store');
rmSync(at('dist'),{recursive:true,force:true});
mkdirSync(at(out),{recursive:true});
cpSync(at('index.html'),at(out+'index.html'));
for(const dir of ['src','assets'])cpSync(at(dir),at(out+dir),{recursive:true,filter});
// favicon などは public/ が原本。出力フォルダの直下に置く。
cpSync(at('public'),at(out),{recursive:true,filter});
console.log(out+' を作りました');
