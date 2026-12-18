/**
 * Audyt B1 (decyzja właściciela 18.12.2026): boss ma być do pokonania „na styk” przy ekwipunku +7.
 * Postać na poziomie bossa, najlepsze dostępne wyposażenie na ten poziom z ulepszeniem +0/+4/+7/+9, umiejętności,
 * automatyczne mikstury PE; bez Kamieni Duszy, alchemii, Biologa, chowańca i mikstur PŻ.
 * Wynik: odsetek wygranych i średnie PŻ pozostałe po wygranej (% maks.).
 * Użycie: npx tsx scripts/boss-gear-audit.ts [--seeds 3] [--specs body,healer] [--refines 0,4,7,9] [--json plik]
 * Kalibracja mnożników mocy (src/game/bossPower.ts): --calibrate [--write] — dla każdego bossa najwyższy mnożnik,
 * przy którym najsłabsza z 8 specjalizacji z +7 wygrywa ≥ 2 z 3 walk, wyszukiwanie połówkowe w skali logarytmicznej.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { BOSS_POWER } from '../src/game/bossPower';
import { characterBonuses } from '../src/engine/idle';
import { simulateBossFight, startBossFight, isBossCombatDataValid } from '../src/engine/bosses';
import { bosses, withSeed } from './combat-audit-lib';
import { buildCharacter, profileCharacter } from './endgame-audit-lib';
import { BOSS_TARGET_HITS_BY_ID } from '../src/engine/bosses';
import type { CharacterSave } from '../src/database/db';

const arg = (name: string, fallback: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const SEEDS = Number(arg('--seeds', '3'));
const SPEC_CLASS: Record<string, CharacterSave['classId']> = { body: 'warrior', mental: 'warrior', weapon: 'sura', 'black-magic': 'sura', dragon: 'shaman', healer: 'shaman', blade: 'ninja', archer: 'ninja' };
const SPECS = arg('--specs', 'body,healer,archer,black-magic').split(',');
const REFINES = arg('--refines', '0,4,7,9').split(',').map(Number);

function fight(c0: CharacterSave, boss: (typeof bosses)[number], seed: number) {
  return withSeed(seed, () => {
    let c = startBossFight({ ...c0, lastSimulatedAt: 0 }, boss, 0);
    let seconds = 0;
    while (c.activeBossFight && seconds < 3600) { seconds++; c = simulateBossFight(c, boss, 1, seconds * 1000); }
    const won = (c.bossVictories?.[boss.id] ?? 0) > 0;
    const max = c.maxHp + characterBonuses(c, seconds * 1000).maxHp;
    return { won, timeout: !won && seconds >= 3600, seconds, hpLeftPct: won ? Math.round(100 * c.hp / max) : 0 };
  });
}

const ALL_SPECS = Object.keys(SPEC_CLASS);
const list = bosses.filter(b => isBossCombatDataValid(b) && b.level !== null && b.mobType === 'MONSTER' && (b.attack_max ?? 0) > 0).sort((a, b) => a.level! - b.level!);
const build = (spec: string, level: number, refine: number) => buildCharacter(SPEC_CLASS[spec], spec, level, { gearLevel: level, refine, stoneGrade: null, alchemyGrade: null, biologistUpTo: null, companion: null, potions: true, pool: 'obtainable' });
const power = BOSS_POWER as Record<string, number>;
if (process.argv.includes('--calibrate')) {
  const TARGET = 2 / 3 - 1e-9;
  const result: Record<string, number> = {};
  for (const boss of list) {
    const level = Math.max(5, Math.min(120, boss.level!));
    // Bossowie z wydłużoną walką (Beran-Setaou: 900 ciosów) mają wymagać pełnego endgame'u — profil D zamiast +7.
    const endgame = boss.id in BOSS_TARGET_HITS_BY_ID;
    const chars = ALL_SPECS.map(spec => endgame ? profileCharacter(SPEC_CLASS[spec], spec, level, 'D') : build(spec, level, 7));
    // Kryterium „na styk”: najsłabsza specjalizacja przy +7 wygrywa co najmniej 2 z 3 walk.
    const winRate = (p: number) => {
      power[boss.id] = p;
      let worst = 1;
      for (const c of chars) {
        let wins = 0;
        for (let i = 0; i < 3; i++) if (fight(c, boss, 5_000 + i * 97 + Number(boss.id)).won) wins++;
        worst = Math.min(worst, wins / 3);
        if (worst < TARGET) break;
      }
      return worst;
    };
    let lo = Math.log(0.05), hi = Math.log(64);
    if (winRate(Math.exp(lo)) < TARGET) { result[boss.id] = 0.05; console.error(`${boss.name}: nawet 0.05 za dużo`); continue; }
    if (winRate(Math.exp(hi)) >= TARGET) { result[boss.id] = 64; console.error(`${boss.name}: 64 za mało`); continue; }
    for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (winRate(Math.exp(mid)) >= TARGET) lo = mid; else hi = mid; }
    result[boss.id] = Math.round(Math.exp(lo) * 100) / 100;
    power[boss.id] = result[boss.id];
    console.error(`${boss.name} (${boss.level}): ×${result[boss.id]}`);
  }
  if (process.argv.includes('--write')) {
    const file = 'src/game/bossPower.ts';
    const body = Object.entries(result).sort((a, b) => Number(a[0]) - Number(b[0])).map(([id, p]) => `  '${id}': ${p}`).join(',\n');
    const src = readFileSync(file, 'utf8').replace(/export const BOSS_POWER: Readonly<Record<string, number>> = \{[\s\S]*?\};/, `export const BOSS_POWER: Readonly<Record<string, number>> = {\n${body}\n};`);
    writeFileSync(file, src);
    console.error(`Zapisano ${Object.keys(result).length} mnożników do ${file}`);
  }
}

const rows: { boss: string; id: string; level: number; spec: string; refine: number; winRate: number; hpLeft: number; seconds: number; timeouts: number }[] = [];
for (const boss of list) for (const spec of SPECS) for (const refine of REFINES) {
  const level = Math.max(5, Math.min(120, boss.level!));
  const c = build(spec, level, refine);
  const results = Array.from({ length: SEEDS }, (_, i) => fight(c, boss, 9_000 + i * 131 + Number(boss.id)));
  const wins = results.filter(r => r.won);
  rows.push({ boss: boss.name, id: boss.id, level: boss.level!, spec, refine, winRate: wins.length / SEEDS, hpLeft: wins.length ? Math.round(wins.reduce((s, r) => s + r.hpLeftPct, 0) / wins.length) : 0, seconds: Math.round(results.reduce((s, r) => s + r.seconds, 0) / SEEDS), timeouts: results.filter(r => r.timeout).length });
}
const json = arg('--json', '');
if (json) writeFileSync(json, JSON.stringify(rows));
console.log(`Bossów: ${list.length}, specjalizacje: ${SPECS.join(', ')}, próby: ${SEEDS}`);
console.log('| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki |');
console.log('|---|---|---|---|---|---|');
for (const refine of REFINES) {
  const r = rows.filter(x => x.refine === refine);
  const sorted = r.map(x => x.seconds).sort((a, b) => a - b);
  const won = r.filter(x => x.winRate > 0);
  console.log(`| +${refine} | ${Math.round(100 * r.reduce((s, x) => s + x.winRate, 0) / r.length)}% | ${r.filter(x => x.winRate === 1).length}/${r.length} | ${r.filter(x => x.winRate === 0).length}/${r.length} | ${won.length ? Math.round(won.reduce((s, x) => s + x.hpLeft, 0) / won.length) : 0}% | ${sorted[Math.floor(sorted.length / 2)]} s |`);
}
