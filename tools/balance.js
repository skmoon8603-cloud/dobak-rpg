// 배포 전 밸런스 검사: 경험치가 너무 많은 몬스터, 최대 레벨 규칙 위반이 있으면 배포를 멈춘다.
// 사용: node tools/balance.js index.html
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const grab = (start) => {
  const i = src.indexOf(start); if (i < 0) throw new Error('찾을 수 없음: ' + start);
  let j = src.indexOf('{', i), d = 0, k = j;
  for (; k < src.length; k++) { const c = src[k]; if (c === '{') d++; else if (c === '}') { d--; if (!d) break; } }
  return src.slice(j, k + 1);
};
const ctx = vm.createContext({ Math });
const ENEMIES = vm.runInContext('(' + grab('const ENEMIES=') + ')', ctx);
const ELV = vm.runInContext('(' + grab('const ELV=') + ')', ctx);
// 관리자만 갈 수 있는 행성의 몹은 최대 레벨 규칙에서 뺀다 (경험치 검사는 그대로)
const ADM = new Set(); { const m = src.match(/const ADMPLANET=new Set\(\[([^\]]*)\]\)/); const pl = m ? m[1].match(/[a-z]+/g) || [] : [];
  for (const p of pl) for (const f of src.matchAll(new RegExp("key:'" + p + "'[\\s\\S]*?start:", 'g'))) for (const t of f[0].matchAll(/type:'([a-z0-9]+)'/g)) ADM.add(t[1]); }
const CAP = +(src.match(/const CAP=(\d+)/) || [])[1];
const need = (lv) => Math.floor(30 * Math.pow(lv, 1.6));
const MIN_KILLS = 7;      // 일반 몹: 같은 레벨에서 1레벨 올리는 데 최소 7마리
const MIN_KILLS_BOSS = 0.6; // 보스: 1마리에 최대 약 1.5레벨 (일부러 크게 준 보스는 xpBig:1)
const bad = []; let top = 0, topName = '';
for (const [k, b] of Object.entries(ENEMIES)) {
  const lv = ELV[k] || b.lv || 0; if (!lv || !(b.exp > 0)) continue;
  if (lv > top && !b.raid && !ADM.has(k)) { top = lv; topName = b.name; }
  if (lv < 100 || b.xpBig) continue; // 저렙 구간은 검사 안 함 (초반은 빨라도 됨)
  const kills = need(lv) / b.exp, min = b.boss ? MIN_KILLS_BOSS : MIN_KILLS;
  if (kills < min) bad.push(`${b.name}(${k}) Lv${lv}: 경험치 ${b.exp} → ${kills.toFixed(1)}마리에 1레벨 (최소 ${min})`);
}
if (CAP !== top + 10) bad.push(`최대 레벨 ${CAP} ≠ 가장 높은 몹 ${topName} Lv${top} + 10`);
if (bad.length) { console.error('밸런스 검사 실패:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log(`밸런스 검사 통과 (최고 몹 Lv${top}, 최대 레벨 ${CAP})`);
