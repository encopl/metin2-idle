/**
 * Audyt B1 (decyzja właściciela 18.12.2026): boss ma być do pokonania „na styk” przy ekwipunku +7.
 * Postać na poziomie bossa, najlepsze dostępne wyposażenie na ten poziom z ulepszeniem +0/+4/+7/+9, umiejętności,
 * automatyczne mikstury PE; bez Kamieni Duszy, alchemii, Biologa, chowańca i mikstur PŻ.
 * Wynik: odsetek wygranych i średnie PŻ pozostałe po wygranej (% maks.).
 * Użycie: npx tsx scripts/boss-gear-audit.ts [--seeds 3] [--specs body,healer] [--refines 0,4,7,9] [--json plik]
 * Kalibracja mnożników mocy (src/game/bossPower.ts): --calibrate [--write] [--levels 103-110] — dla każdego bossa najwyższy mnożnik,
 * przy którym najsłabsza z 8 specjalizacji z +7 wygrywa ≥ 2 z 3 walk, wyszukiwanie połówkowe w skali logarytmicznej.
 * D-B2/D-B5 (decyzje właściciela 19.12.2026): domyślnie postać ma automatyczne Czerwone Mikstury (D) z progiem 90%
 * (najwyższy próg suwaka; zapas HP_POTION_STOCK na walkę). `--no-hp-potions` odtwarza dawną kalibrację B1 bez mikstur PŻ.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { BOSS_CALIBRATION_REFINE, BOSS_POWER } from '../src/game/bossPower';
import { characterBonuses } from '../src/engine/idle';
import { simulateBossFight, startBossFight, isBossCombatDataValid } from '../src/engine/bosses';
import { bosses, withSeed } from './combat-audit-lib';
import { buildCharacter, profileCharacter } from './endgame-audit-lib';
import { HP_POTIONS, MAX_HP_POTION_THRESHOLD } from '../src/game/potions';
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
    const potionsBefore = hpPotionCount(c);
    let seconds = 0;
    while (c.activeBossFight && seconds < 3600) { seconds++; c = simulateBossFight(c, boss, 1, seconds * 1000); }
    const won = (c.bossVictories?.[boss.id] ?? 0) > 0;
    const max = c.maxHp + characterBonuses(c, seconds * 1000).maxHp;
    return { won, timeout: !won && seconds >= 3600, seconds, hpLeftPct: won ? Math.round(100 * c.hp / max) : 0, potions: potionsBefore - hpPotionCount(c) };
  });
}

const ALL_SPECS = Object.keys(SPEC_CLASS);
const list = bosses.filter(b => isBossCombatDataValid(b) && b.level !== null && b.mobType === 'MONSTER' && (b.attack_max ?? 0) > 0).sort((a, b) => a.level! - b.level!);
const hpPotionCount = (c: CharacterSave) => c.inventory.filter(e => e.id === 'audit-hp').reduce((sum, e) => sum + e.quantity, 0);
/** Zapas Czerwonych Mikstur (D) na jedną walkę — zakup w sklepie NPC (150 Yang za sztukę). */
export const HP_POTION_STOCK = 500;
/**
 * D-B5 (decyzja właściciela 19.12.2026): kalibracja na najwyższy próg suwaka mikstur PŻ (90%), żeby wyższy próg nie
 * czynił bossów łatwymi. `--hp-threshold N` pozwala zmierzyć inny próg (np. domyślne 30%).
 */
const HP_THRESHOLD = Number(arg('--hp-threshold', String(MAX_HP_POTION_THRESHOLD)));
const USE_HP_POTIONS = !process.argv.includes('--no-hp-potions');
export function withBossHpPotions(c: CharacterSave): CharacterSave {
  if (!USE_HP_POTIONS) return c;
  const potion = HP_POTIONS[2];
  return { ...c, autoHpPotionPercent: HP_THRESHOLD, inventory: [...c.inventory, { id: 'audit-hp', name: potion.name, quantity: HP_POTION_STOCK, source: 'server-proto', vnum: potion.vnum }] };
}
/** R3 (decyzja właściciela 20.12.2026): `--alchemy-grade 2` — kalibracja z kompletem kamieni Smoczej Alchemii tej klasy (Rzadka). */
const ALCHEMY_GRADE = (() => { const v = arg('--alchemy-grade', ''); return v === '' ? null : Number(v); })();
const build = (spec: string, level: number, refine: number) => withBossHpPotions(buildCharacter(SPEC_CLASS[spec], spec, level, { gearLevel: level, refine, stoneGrade: null, alchemyGrade: ALCHEMY_GRADE, biologistUpTo: null, companion: null, potions: true, pool: 'obtainable' }));
const power = BOSS_POWER as Record<string, number>;
const CAL_LEVELS = (() => { const v = arg('--levels', ''); const m = v.match(/^(\d+)-(\d+)$/); return m ? [Number(m[1]), Number(m[2])] as const : null; })();
if (process.argv.includes('--calibrate')) {
  const TARGET = 2 / 3 - 1e-9;
  const result: Record<string, number> = {};
  for (const boss of list) {
    const level = Math.max(5, Math.min(120, boss.level!));
    // Bossowie z wydłużoną walką (Beran-Setaou: 900 ciosów) mają wymagać pełnego endgame'u — profil D zamiast +7.
    const endgame = boss.id in BOSS_TARGET_HITS_BY_ID;
    // Beran-Setaou: mnożnik z kalibracji na pełny endgame pozostaje bez zmian (osobna decyzja; D-B2 dotyczy kryterium +7).
    // D-10-4: `--levels 103-110` kalibruje tylko bossów z tego zakresu poziomów; pozostali zachowują obecny mnożnik.
    if (CAL_LEVELS && (boss.level! < CAL_LEVELS[0] || boss.level! > CAL_LEVELS[1])) { result[boss.id] = power[boss.id]; continue; }
    if (endgame && !process.argv.includes('--recalibrate-endgame')) { result[boss.id] = power[boss.id]; console.error(`${boss.name}: bez zmian ×${power[boss.id]}`); continue; }
    // D-B1 (decyzja właściciela 19.12.2026): wybrani bossowie są silniejsi — „na styk” przy wyższym ulepszeniu niż +7.
    const refineTarget = BOSS_CALIBRATION_REFINE[boss.id] ?? 7;
    const chars = ALL_SPECS.map(spec => endgame ? withBossHpPotions(profileCharacter(SPEC_CLASS[spec], spec, level, 'D')) : build(spec, level, refineTarget));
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

const rows: { boss: string; id: string; level: number; spec: string; refine: number; winRate: number; hpLeft: number; seconds: number; timeouts: number; potions: number }[] = [];
for (const boss of list) for (const spec of SPECS) for (const refine of REFINES) {
  const level = Math.max(5, Math.min(120, boss.level!));
  const c = build(spec, level, refine);
  const results = Array.from({ length: SEEDS }, (_, i) => fight(c, boss, 9_000 + i * 131 + Number(boss.id)));
  const wins = results.filter(r => r.won);
  rows.push({ boss: boss.name, id: boss.id, level: boss.level!, spec, refine, winRate: wins.length / SEEDS, hpLeft: wins.length ? Math.round(wins.reduce((s, r) => s + r.hpLeftPct, 0) / wins.length) : 0, seconds: Math.round(results.reduce((s, r) => s + r.seconds, 0) / SEEDS), timeouts: results.filter(r => r.timeout).length, potions: Math.round(results.reduce((s, r) => s + r.potions, 0) / SEEDS) });
}
const json = arg('--json', '');
if (json) writeFileSync(json, JSON.stringify(rows));
console.log(`Bossów: ${list.length}, specjalizacje: ${SPECS.join(', ')}, próby: ${SEEDS}`);
console.log('| Ulepszenie | Wygrane (% walk) | Bossowie zawsze wygrani | Bossowie zawsze przegrani | Śr. PŻ po wygranej | Mediana czasu walki | Śr. mikstur PŻ/walka (maks.) |');
console.log('|---|---|---|---|---|---|---|');
for (const refine of REFINES) {
  const r = rows.filter(x => x.refine === refine);
  const sorted = r.map(x => x.seconds).sort((a, b) => a - b);
  const won = r.filter(x => x.winRate > 0);
  console.log(`| +${refine} | ${Math.round(100 * r.reduce((s, x) => s + x.winRate, 0) / r.length)}% | ${r.filter(x => x.winRate === 1).length}/${r.length} | ${r.filter(x => x.winRate === 0).length}/${r.length} | ${won.length ? Math.round(won.reduce((s, x) => s + x.hpLeft, 0) / won.length) : 0}% | ${sorted[Math.floor(sorted.length / 2)]} s | ${Math.round(r.reduce((s, x) => s + x.potions, 0) / r.length)} (${Math.max(...r.map(x => x.potions))}) |`);
}
