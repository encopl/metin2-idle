/**
 * Raport audytowy ekonomii Yang (narzędzie dokumentacyjne, nie część buildu).
 * Uruchomienie: `npx tsx scripts/yang-audit.ts`.
 * Dochód z polowania liczony rzeczywistą symulacją walki postaci referencyjnej (combat-audit-lib.ts)
 * na najlepszym bezpiecznym celu; wyprawy i nagrody z wzorów silnika; odpływy z tabel kosztów.
 */
import type { CharacterSave } from '../src/database/db';
import { expeditionRewards } from '../src/engine/idle';
import { DRAGON_SOUL_GRADE_REFINE_RULES, DRAGON_SOUL_STEP_REFINE_RULES, DRAGON_SOUL_STRENGTH_MATERIALS } from '../src/game/dragonSoulAlchemy';
import { demonTowerUpgradeYangCost } from '../src/game/demonTower';
import { pickTargets, referenceCharacter, runHunt, targetFrom } from './combat-audit-lib';

const LEVELS = [10, 30, 50, 75, 90, 120];
console.log('| Poziom | Spec | Cel | Yang/h polowanie | EXP/h | Yang/h wyprawa 1 h (normalna / elitarna) |');
console.log('|---|---|---|---|---|---|');
for (const level of LEVELS) {
  for (const [classId, spec] of [['warrior', 'body'], ['shaman', 'healer']] as [CharacterSave['classId'], string][]) {
    const c = referenceCharacter(classId, spec, level);
    const { best } = pickTargets(c);
    if (!best) continue;
    const before = c.yang;
    const run = runHunt({ ...c, mp: 0 }, targetFrom(best), 3600, 77 + level);
    const yangPerHour = run.c.yang - before;
    const normal = expeditionRewards(level, 3600, 'normal').yang;
    const elite = level >= 40 ? expeditionRewards(level, 3600, 'elite').yang : null;
    console.log(`| ${level} | ${spec} | ${best.name} (${best.level}) | ${yangPerHour.toLocaleString('pl-PL')} | ${run.stats.exp.toLocaleString('pl-PL')} | ${normal.toLocaleString('pl-PL')} / ${elite === null ? '—' : elite.toLocaleString('pl-PL')} |`);
  }
}
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
console.log('\nOdpływy:');
console.log('- Smocza Alchemia, klasa (opłata na próbę):', DRAGON_SOUL_GRADE_REFINE_RULES.map(r => r.fee).join(', '), '→ suma jednej ścieżki', sum(DRAGON_SOUL_GRADE_REFINE_RULES.map(r => r.fee)));
console.log('- Smocza Alchemia, krok:', DRAGON_SOUL_STEP_REFINE_RULES.map(r => r.fee).join(', '), '→ suma', sum(DRAGON_SOUL_STEP_REFINE_RULES.map(r => r.fee)));
console.log('- Smocza Alchemia, wzmocnienie (Fasole):', DRAGON_SOUL_STRENGTH_MATERIALS.map(r => `${r.name}: ${r.fee}`).join(', '));
console.log('- Kowal Wieży (1 próba na run):', Array.from({ length: 9 }, (_, l) => demonTowerUpgradeYangCost(l)).join(', '));
