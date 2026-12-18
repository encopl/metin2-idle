/**
 * Kalibracja krzywej EXP (narzędzie, nie część buildu). Decyzja E1 (18.12.2026): postać z dobrym ekwipunkiem
 * (scenariusz R w scripts/progression-sim.ts) ≈ 150 h do poziomu 75; od 75 cel D6 ≈ 8 h na poziom.
 *
 * Użycie:
 *   npx tsx scripts/progression-sim.ts --scenarios R --json /tmp/ref.json
 *   npx tsx scripts/calibrate-exp-curve.ts /tmp/ref.json [--band 1.0,1.0,1.0,1.0] [--write]
 * Koszt poziomu = wygładzona mediana EXP/h scenariusza R (8 specjalizacji) × docelowe godziny na poziom ÷ (1 − udział
 * EXP z misji w przedziale). Docelowe godziny: 1–49 rosną liniowo (szybki start, ≈ 52,5 h łącznie), 50–74 stałe
 * (≈ 97,5 h), razem ≈ 150 h do 75. Od 75 koszt = koszt(74) × (1 + 1% × (poziom − 74)) — ta sama reguła wzrostu co
 * wcześniej; stałe 8 h/poziom nie jest możliwe przy ściśle rosnącej krzywej, bo EXP/h od 105 spada ≈ 4×.
 * `--band` to korekty przedziałów 1–49 i 50–74 po kolejnej iteracji.
 * `--write` zapisuje src/game/expCurve.ts i przelicza nagrody EXP misji (saga, poboczne, kampania) proporcjonalnie
 * do zmiany kosztu ich poziomu, zachowując widełki z questExpRewards.test.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { expNeededFor } from '../src/engine/idle';

type Run = { spec: string; rows: { level: number; expPerHour: number; huntExp: number; questExp: number }[] };
const runs: Run[] = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const bandArg = process.argv.indexOf('--band');
const corrections = bandArg > 0 ? process.argv[bandArg + 1].split(',').map(Number) : [1, 1];
const write = process.argv.includes('--write');

export const TARGET_HOURS = { to50: 52.5, from50to75: 97.5, firstLevel: 0.07 };
const band = (l: number) => l < 30 ? 0 : l < 50 ? 1 : l < 75 ? 2 : 3;
// 1–49: h(L) = h1 + slope·(L−1), suma = to50.
const slope = (TARGET_HOURS.to50 - 49 * TARGET_HOURS.firstLevel) / (48 * 49 / 2);
const targetHours = (l: number) => l < 50 ? (TARGET_HOURS.firstLevel + slope * (l - 1)) * corrections[0] : (TARGET_HOURS.from50to75 / 25) * corrections[1];
const median = (v: number[]) => { const a = [...v].sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; };

const expH: number[] = [];
for (let l = 1; l < 120; l++) expH[l] = median(runs.map(r => r.rows[l - 1].expPerHour));
// Wygładzenie w skali logarytmicznej (okno 7 poziomów, bez przekraczania granic przedziałów).
const smooth: number[] = [];
for (let l = 1; l < 120; l++) {
  const w: number[] = [];
  for (let k = l - 3; k <= l + 3; k++) if (k >= 1 && k < 120 && band(k) === band(l)) w.push(Math.log(Math.max(1, expH[k])));
  smooth[l] = Math.exp(w.reduce((s, x) => s + x, 0) / w.length);
}
const questShare = [0, 1, 2, 3].map(b => median(runs.map(r => {
  const rows = r.rows.filter(x => band(x.level) === b);
  const total = rows.reduce((s, x) => s + x.questExp + x.huntExp, 0);
  return total ? rows.reduce((s, x) => s + x.questExp, 0) / total : 0;
})));

const cost: number[] = [];
for (let l = 1; l < 120; l++) {
  if (l >= 75) { cost[l] = Math.floor(cost[74] * (1 + 0.01 * (l - 74))); continue; }
  const raw = smooth[l] * targetHours(l) / (1 - Math.min(0.9, questShare[band(l)]));
  const floor = l === 1 ? 0 : cost[l - 1] * 1.005;
  cost[l] = Math.max(Math.round(raw / 10) * 10, Math.ceil(floor / 10) * 10);
}

console.log('Udział EXP z misji w przedziałach:', questShare.map(x => (x * 100).toFixed(1) + '%').join(' / '));
console.log('| Poziom | Obecnie | Nowy koszt | Mnożnik | EXP/h R (wygł.) | h/poz. R |');
console.log('|---|---|---|---|---|---|');
for (const l of [1, 10, 20, 29, 30, 40, 49, 50, 60, 70, 74, 75, 80, 90, 100, 105, 110, 115, 119])
  console.log(`| ${l} | ${expNeededFor(l).toLocaleString('pl-PL')} | ${cost[l].toLocaleString('pl-PL')} | ×${(cost[l] / expNeededFor(l)).toFixed(2)} | ${Math.round(smooth[l]).toLocaleString('pl-PL')} | ${(cost[l] / Math.max(1, expH[l])).toFixed(2)} |`);

const estimate = (a: number, b: number) => median(runs.map(r => r.rows.filter(x => x.level >= a && x.level < b).reduce((t, x) => t + Math.max(0, cost[x.level] * (1 - questShare[band(x.level)])) / Math.max(1, x.expPerHour), 0)));
console.log(`Szacunek R (mediana): 1–30 ${estimate(1, 30).toFixed(1)} h, 30–50 ${estimate(30, 50).toFixed(1)} h, 50–75 ${estimate(50, 75).toFixed(1)} h, 75–120 ${estimate(75, 120).toFixed(0)} h`);

if (write) {
  const ratio = (l: number) => cost[l] / expNeededFor(l);
  const table = cost.slice(1);
  const lines: string[] = [];
  for (let i = 0; i < table.length; i += 10) lines.push('  ' + table.slice(i, i + 10).join(', ') + (i + 10 < table.length ? ',' : ''));
  writeFileSync('src/game/expCurve.ts', `// Autorski balans Idle — NIE są to dane z Metin2.
// Decyzja właściciela E1 (18.12.2026): postać z dobrym ekwipunkiem ≈ 150 h do poziomu 75; od 75 ≈ 8 h na poziom (cel D6).
// Kalibracja: scripts/progression-sim.ts (scenariusz R) + scripts/calibrate-exp-curve.ts — 8 specjalizacji, mediana.
// Scenariusz R: najlepsze wyposażenie ze źródłem w grze na swój poziom (+4, +7 od 40, +9 od 75), Kamienie Duszy +3 od 50
// i +4 od 90, rozdane umiejętności, automatyczne mikstury PE, saga/poboczne/kampania; bez alchemii, Biologa i chowańca.
// Uwzględnia decyzje P1 (atak magiczny broni) i P2 (szybkość ataku z przedmiotów).
// Podział do 75: 1→30 ≈ 25 h, 30→50 ≈ 27,5 h, 50→75 ≈ 97,5 h. Postać słabiej rozwinięta awansuje wolniej,
// postać z alchemią, Biologiem i chowańcem — szybciej. Nagrody EXP misji przeliczono proporcjonalnie (te same widełki).

/** EXP potrzebny na awans z poziomu N na N+1, dla N = 1..119. */
const EXP_TO_NEXT_LEVEL: readonly number[] = [
${lines.join('\n')}
];

export const CURVE_TABLE_LAST_LEVEL = ${table.length};
/** Powyżej tabeli koszt rośnie o 1% kosztu ostatniego poziomu tabeli na poziom (ściśle rosnący). */
export const EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE = 0.01;

export function expNeededForLevel(level: number): number {
  if (!Number.isFinite(level) || level < 1) return EXP_TO_NEXT_LEVEL[0];
  const whole = Math.floor(level);
  if (whole <= CURVE_TABLE_LAST_LEVEL) return EXP_TO_NEXT_LEVEL[whole - 1];
  const last = EXP_TO_NEXT_LEVEL[CURVE_TABLE_LAST_LEVEL - 1];
  return Math.floor(last * (1 + EXP_COST_GROWTH_PER_LEVEL_AFTER_TABLE * (whole - CURVE_TABLE_LAST_LEVEL)));
}
`);
  // Nagrody misji: rewardExp × (nowy koszt / obecny koszt) poziomu wymaganego.
  for (const file of ['src/game/storyQuests.ts', 'src/game/sideQuests.ts', 'src/game/campaign.ts']) {
    let src = readFileSync(file, 'utf8');
    let changed = 0;
    src = src.replace(/(levelRequired\s*:\s*(\d+)[^\n]*?rewardExp\s*:\s*)(\d+)/g, (_m, head: string, lvl: string, exp: string) => {
      changed++;
      return head + String(Math.round(Number(exp) * ratio(Number(lvl)) / 10) * 10);
    });
    writeFileSync(file, src);
    console.log(`${file}: przeliczono ${changed} nagród`);
  }
}
