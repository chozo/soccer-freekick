// 公式戦の10ステージ。難しさはこの表だけで決まり、キーパーの能力・物理・ゲージの速さは全ステージ共通。
//   distance ボールからゴール中央まで（m）    angle  正面からの角度（度）。負は画面の左、正は右
//   heights  壁の選手の身長（m、左から順）。人数は配列の長さ
//   jump     壁のジャンプの高さ（m）
//   shift    壁を近い側のポスト寄りへずらす量（m）  keeper キーパーが遠い側へ寄る量（m）。負は近い側
// この物理では、遠いほど壁を越えてから球を落とす余裕ができて易しくなる。そのため後半ほど近づける。
// 低い球には壁が跳ばない（kinematics.mjs の LOW_BALL）ので、jump を上げても足元の抜け道はできない。
// ボールはペナルティエリア（ゴールラインから16.5m）の外に置く。変えたら tests/official.test.mjs で難しさの順を確かめる。
import {arrange} from './physics.mjs';
export const OFFICIAL_STAGES=Object.freeze([
 {distance:18.5,angle:-6,   heights:[1.70,1.73,1.68],                     jump:.18,shift:0, keeper:1.35},
 {distance:25,  angle:8,    heights:[1.74,1.77,1.72],                     jump:.20,shift:.6,keeper:1.2},
 {distance:24,  angle:-13,  heights:[1.76,1.79,1.74],                     jump:.21,shift:.6,keeper:.8},
 {distance:23,  angle:15,   heights:[1.78,1.81,1.76,1.80],                jump:.22,shift:.5,keeper:1.1},
 {distance:22.5,angle:-18,  heights:[1.80,1.83,1.78,1.82],                jump:.24,shift:.8,keeper:.4},
 {distance:21.5,angle:20,   heights:[1.83,1.86,1.81,1.85],                jump:.26,shift:.7,keeper:.5},
 {distance:21,  angle:-23,  heights:[1.86,1.89,1.84,1.88,1.83],           jump:.28,shift:.6,keeper:-.1},
 {distance:20,  angle:25.5, heights:[1.89,1.92,1.87,1.91,1.86],           jump:.30,shift:.6,keeper:.4},
 {distance:19.1,angle:-28,  heights:[1.96,1.99,1.94,1.98,1.93,1.97],      jump:.38,shift:.6,keeper:.1},
 {distance:19.4,angle:30,   heights:[2.04,2.07,2.02,2.06,2.01,2.05,2.06], jump:.50,shift:.3,keeper:.1}
]);
// 全員がそろって跳ぶと機械的に見えるので、少しだけ高さをばらす。
const JUMP_VARIATION=[0,.02,-.01,.015,-.02,.01,0];
// 描画の背景は seed ごとにキャッシュされるため、ステージごとに別の値にする。
const STAGE_SEED=0xf0000000;
export function stageScenario(index){
 const {distance,angle,heights,jump,shift,keeper}=OFFICIAL_STAGES[index],a=angle*Math.PI/180,side=Math.sign(angle);
 return arrange({seed:STAGE_SEED+index,bx:distance*Math.sin(a),bz:-distance*Math.cos(a),side,off:side*shift,keeperX:-side*keeper,
  people:heights.map((h,i)=>({h,jump:jump+JUMP_VARIATION[i],skin:i%4}))});
}
