/**
 * Pełna symulacja progresji 1–120 (narzędzie dokumentacyjne, nie część buildu).
 * Uruchomienie: `npx tsx scripts/progression-sim.ts [--specs body,healer] [--json plik]`
 *
 * Model (wyniki to SYMULACJA, nie pomiar z gry):
 * - Na każdym poziomie 1–119 budowana jest postać w stanie wynikającym ze scenariusza (wyposażenie, ulepszenia,
 *   Kamienie Duszy, Smocza Alchemia, Biolog, chowaniec) i mierzona 1 h polowania prawdziwym silnikiem (`simulate`)
 *   na najlepszym celu z rankingu gry. Czas poziomu = (koszt poziomu z expCurve − EXP z misji) / EXP na godzinę.
 * - Wyposażenie: najlepsze przedmioty ze źródłem w grze (drop, Wieża, osiągnięcia) dla poziomu „poziom − opóźnienie”.
 * - Ulepszanie: tabela Idle (REFINE_STEPS), koszt oczekiwany = koszt / szansa. Wydatki pokrywa saldo Yang
 *   z polowania (netto po miksturach PE). Nowy przedmiot w slocie startuje od +0 (Kamienie Duszy są odnawiane z dropu).
 * - Misje: nagrody EXP sagi, zadań pobocznych (ścieżka „reveal”), kampanii i osiągnięć poziomowych w chwili
 *   osiągnięcia wymaganego poziomu. Zlecenia łowieckie, bossowie, wyprawy i Wieża pominięte (opisane w raporcie).
 */
import { writeFileSync } from 'node:fs';
import type { CharacterSave, EquipmentSlot } from '../src/database/db';
import { classes } from '../src/game/classes';
import { expNeededFor } from '../src/engine/idle';
import { REFINE_STEPS } from '../src/game/refinement';
import { STORY_QUESTS } from '../src/game/storyQuests';
import { SIDE_QUESTS } from '../src/game/sideQuests';
import { CAMPAIGN_CHAPTERS } from '../src/game/campaign';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { runHunt, targetFrom } from './combat-audit-lib';
import { POTION_PRICE, SLOTS, bestObtainableBase, bestTarget, buildCharacter, potionsLeft, type BuildOptions } from './endgame-audit-lib';

const argValue = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const specFilter = argValue('--specs')?.split(',');
const SPECS = classes.flatMap(k => k.specs.map(s => ({ classId: k.id as CharacterSave['classId'], spec: s.id as string })))
  .filter(s => !specFilter || specFilter.includes(s.spec));
const MILESTONES = [30, 50, 75, 90, 105, 120];

interface Scenario {
  id: string; label: string; quests: boolean; skills?: boolean; potions?: boolean;
  gearLag: number | null; refineTarget: (level: number) => number;
  stoneGrade: (level: number) => number | null; alchemyGrade: (level: number) => number | null;
  biologistLag: number | null; companion: (level: number) => string | null;
}
const SCENARIOS: Scenario[] = [
  { id: 'S1', label: 'Automatyczne polowanie (drop zakładany z opóźnieniem 10 poz., bez ulepszeń i systemów)', quests: false,
    gearLag: 10, refineTarget: () => 0, stoneGrade: () => null, alchemyGrade: () => null, biologistLag: null, companion: () => null },
  { id: 'S2', label: 'Misje i systemy poboczne (misje, Biolog +10 poz., Boczuś od 40, alchemia Szlifowana od 50 / Rzadka od 80, ulepszenia do +3)', quests: true,
    gearLag: 10, refineTarget: () => 3, stoneGrade: () => null, alchemyGrade: l => l >= 80 ? 2 : l >= 50 ? 1 : null, biologistLag: 10, companion: l => l >= 40 ? 'boczus' : null },
  { id: 'S3', label: 'Farmienie i wyposażenie (opóźnienie 5 poz., +7 od 40 / +9 od 75, kamienie +3 od 50 / +4 od 90, alchemia Rzadka od 60 / Antyczna od 90)', quests: false,
    gearLag: 5, refineTarget: l => l >= 75 ? 9 : l >= 40 ? 7 : 4, stoneGrade: l => l >= 90 ? 4 : l >= 50 ? 3 : null,
    alchemyGrade: l => l >= 90 ? 3 : l >= 60 ? 2 : null, biologistLag: null, companion: () => null },
  { id: 'S4', label: 'Wszystkie systemy (S3 + misje, Biolog +5 poz., alchemia od 30 do Legendarnej od 100, Boczuś od 30, Mini Azrael od 90)', quests: true,
    gearLag: 5, refineTarget: l => l >= 75 ? 9 : l >= 40 ? 7 : 4, stoneGrade: l => l >= 90 ? 4 : l >= 50 ? 3 : null,
    alchemyGrade: l => l >= 100 ? 4 : l >= 75 ? 3 : l >= 50 ? 2 : l >= 30 ? 1 : null, biologistLag: 5, companion: l => l >= 90 ? 'mini-azrael' : l >= 30 ? 'boczus' : null }
];

/** Kontrola kalibracji D6 (krzywa EXP): replika założeń src/engine/progression.simulation.test.ts i warianty. */
const CALIBRATION: Scenario[] = [
  { id: 'K0', label: 'Replika kalibracji D6: wyposażenie +0 na swój poziom, misje, BEZ umiejętności i mikstur PE', quests: true, skills: false, potions: false,
    gearLag: 0, refineTarget: () => 0, stoneGrade: () => null, alchemyGrade: () => null, biologistLag: null, companion: () => null },
  { id: 'K1', label: 'K0 + rozdane punkty umiejętności (bez mikstur PE)', quests: true, skills: true, potions: false,
    gearLag: 0, refineTarget: () => 0, stoneGrade: () => null, alchemyGrade: () => null, biologistLag: null, companion: () => null },
  { id: 'K2', label: 'K1 + automatyczne mikstury PE (zakupione za Yang)', quests: true, skills: true, potions: true,
    gearLag: 0, refineTarget: () => 0, stoneGrade: () => null, alchemyGrade: () => null, biologistLag: null, companion: () => null }
];
/** Referencja kalibracji krzywej (decyzja E1, 18.12.2026: „dobry ekwipunek” ≈ 150 h do poziomu 75). */
const REFERENCE: Scenario = { id: 'R', label: 'Referencja kalibracji: dobry ekwipunek na swój poziom (+4, +7 od 40, +9 od 75), Kamienie Duszy +3 od 50 / +4 od 90, umiejętności, mikstury PE, misje; bez alchemii, Biologa i chowańca', quests: true,
  gearLag: 0, refineTarget: l => l >= 75 ? 9 : l >= 40 ? 7 : 4, stoneGrade: l => l >= 90 ? 4 : l >= 50 ? 3 : null, alchemyGrade: () => null, biologistLag: null, companion: () => null };
CALIBRATION.push(REFERENCE);
const scenarioFilter = argValue('--scenarios')?.split(',');
const ACTIVE = [...SCENARIOS, ...CALIBRATION].filter(s => scenarioFilter ? scenarioFilter.includes(s.id) : !s.id.startsWith('K'));

const questExpAt = new Map<number, number>();
const addQuest = (level: number, exp: number) => questExpAt.set(level, (questExpAt.get(level) ?? 0) + exp);
for (const q of STORY_QUESTS) addQuest(q.levelRequired, q.rewardExp);
for (const q of SIDE_QUESTS.filter(q => !q.id.startsWith('side-secret-') || q.id === 'side-secret-reveal')) addQuest(q.levelRequired, q.rewardExp);
for (const q of CAMPAIGN_CHAPTERS) addQuest(q.levelRequired, q.rewardExp);
const achievementExpAt = new Map<number, number>();
for (const a of ACHIEVEMENTS) if (a.rule.kind === 'level') achievementExpAt.set(a.rule.value, (achievementExpAt.get(a.rule.value) ?? 0) + a.rewardExp);

const stepCost = (level: number) => REFINE_STEPS[level].yangCost / (REFINE_STEPS[level].successChance / 100);

interface LevelRow { level: number; hours: number; expPerHour: number; huntExp: number; questExp: number; netYangPerHour: number; yangSpent: number; target: string; kills: number; deaths: number; potions: number; minRefine: number; refineTarget: number }
interface Result { scenario: string; spec: string; rows: LevelRow[]; totalHours: number; milestones: Record<number, number>; yangEnd: number; yangSpentTotal: number; constrainedLevels: number[] }

function simulateScenario(s: Scenario, classId: CharacterSave['classId'], spec: string): Result {
  const rows: LevelRow[] = [];
  let hours = 0, bank = 0, credit = 0, spentTotal = 0;
  const milestones: Record<number, number> = {};
  const slotState = new Map<EquipmentSlot, { base: number; refine: number }>();
  const constrained: number[] = [];
  for (let level = 1; level < 120; level++) {
    let questExp = achievementExpAt.get(level) ?? 0;
    if (s.quests) questExp += questExpAt.get(level) ?? 0;
    credit += questExp;
    const gearLevel = s.gearLag === null ? null : Math.max(1, level - s.gearLag);
    // Ulepszanie per slot z budżetu Yang.
    let spentNow = 0;
    const target = s.refineTarget(level);
    if (gearLevel !== null) {
      for (const slot of SLOTS) {
        const base = bestObtainableBase(classId, spec, gearLevel, slot);
        if (!base) { slotState.delete(slot); continue; }
        const st = slotState.get(slot);
        if (!st || st.base !== base.id) slotState.set(slot, { base: base.id, refine: 0 });
      }
      let progressed = true;
      while (progressed) {
        progressed = false;
        for (const slot of SLOTS) {
          const st = slotState.get(slot);
          if (!st || st.refine >= target) continue;
          const cost = stepCost(st.refine);
          if (bank >= cost) { bank -= cost; spentNow += cost; st.refine++; progressed = true; }
        }
      }
    }
    const refines = [...slotState.values()].map(v => v.refine);
    const minRefine = refines.length ? Math.min(...refines) : 0;
    if (gearLevel !== null && minRefine < target) constrained.push(level);
    spentTotal += spentNow;
    const options: BuildOptions = {
      gearLevel, refine: 0, refineBySlot: Object.fromEntries([...slotState.entries()].map(([k, v]) => [k, v.refine])),
      stoneGrade: s.stoneGrade(level), alchemyGrade: s.alchemyGrade(level),
      biologistUpTo: s.biologistLag === null ? null : level - s.biologistLag, companion: s.companion(level), potions: s.potions ?? true, skills: s.skills ?? true
    };
    const c = buildCharacter(classId, spec, level, options);
    const mob = bestTarget(c);
    let expPerHour = 0, netYangPerHour = 0, kills = 0, deaths = 0, potions = 0;
    if (mob) {
      const start = potionsLeft(c);
      const run = runHunt(c, targetFrom(mob), 3600, 20_000 + level, 1);
      potions = start - potionsLeft(run.c);
      expPerHour = run.stats.exp; kills = run.stats.kills; deaths = run.stats.deaths;
      netYangPerHour = (run.c.yang - c.yang) - potions * POTION_PRICE;
    }
    const cost = expNeededFor(level);
    const fromCredit = Math.min(cost, credit);
    credit -= fromCredit;
    const huntExp = cost - fromCredit;
    const h = huntExp > 0 ? (expPerHour > 0 ? huntExp / expPerHour : Infinity) : 0;
    hours += h;
    bank += Math.max(0, netYangPerHour) * (Number.isFinite(h) ? h : 0);
    rows.push({ level, hours: h, expPerHour, huntExp, questExp: fromCredit, netYangPerHour, yangSpent: spentNow, target: mob ? `${mob.name} (${mob.level})` : '—', kills, deaths, potions, minRefine, refineTarget: target });
    if (MILESTONES.includes(level + 1)) milestones[level + 1] = hours;
  }
  return { scenario: s.id, spec, rows, totalHours: hours, milestones, yangEnd: bank, yangSpentTotal: spentTotal, constrainedLevels: constrained };
}

const results: Result[] = [];
for (const scenario of ACTIVE) for (const { classId, spec } of SPECS) {
  const t = Date.now();
  results.push(simulateScenario(scenario, classId, spec));
  process.stderr.write(`${scenario.id} ${spec} ${((Date.now() - t) / 1000).toFixed(1)} s\n`);
}
const h = (x: number | undefined) => x === undefined ? '—' : !Number.isFinite(x) ? '∞' : x < 10 ? x.toFixed(1) : Math.round(x).toString();
const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL');
console.log('## Pełna symulacja progresji 1–120 (godziny łącznie od poziomu 1, czas samego polowania)');
console.log();
for (const s of ACTIVE) console.log(`- **${s.id}** — ${s.label}`);
console.log();
console.log('| Scen. | Spec | → 30 | → 50 | → 75 | → 90 | → 105 | → 120 | Wydane Yang (ulepszanie) | Saldo Yang na końcu | Poziomy z ulepszeniem poniżej celu (brak Yang) |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of results) {
  const c = r.constrainedLevels;
  console.log(`| ${r.scenario} | ${r.spec} | ${MILESTONES.map(m => h(r.milestones[m])).join(' | ')} | ${fmt(r.yangSpentTotal)} | ${fmt(r.yangEnd)} | ${c.length ? `${c.length} (${c[0]}–${c[c.length - 1]})` : '0'} |`);
}
console.log();
console.log('Udział EXP z misji i osiągnięć (S2/S4) oraz godziny w przedziałach (mediana 8 specjalizacji):');
console.log();
console.log('| Scen. | 1–30 | 30–50 | 50–75 | 75–90 | 90–105 | 105–120 | EXP z misji 1–53 (% kosztu) |');
console.log('|---|---|---|---|---|---|---|---|');
for (const s of ACTIVE) {
  const rs = results.filter(r => r.scenario === s.id);
  const med = (v: number[]) => { const a = [...v].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  const span = (a: number, b: number) => med(rs.map(r => r.rows.filter(x => x.level >= a && x.level < b).reduce((t, x) => t + x.hours, 0)));
  const questShare = med(rs.map(r => { const sub = r.rows.filter(x => x.level < 54); return sub.reduce((t, x) => t + x.questExp, 0) / sub.reduce((t, x) => t + x.questExp + x.huntExp, 0) * 100; }));
  console.log(`| ${s.id} | ${h(span(1, 30))} | ${h(span(30, 50))} | ${h(span(50, 75))} | ${h(span(75, 90))} | ${h(span(90, 105))} | ${h(span(105, 120))} | ${questShare.toFixed(1)}% |`);
}
const json = argValue('--json');
if (json) writeFileSync(json, JSON.stringify(results, null, 1));
