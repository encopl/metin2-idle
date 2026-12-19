/**
 * Audyt Stage 9 (19.12.2026) — narzędzie dokumentacyjne, nie część buildu. Wyniki to SYMULACJA, nie pomiar z gry.
 * Uruchomienie: `npx tsx scripts/stage9-audit.ts [sekcja…] [--boss-json plik]`
 * Sekcje: classes (8 specjalizacji × poziomy × profile: polowanie, śmierci, mikstury PŻ, boss), bosses (podsumowanie
 * wyników `boss-gear-audit.ts --json`), beran (Beran-Setaou wg profilu), saga3 (cele Sagi III na poz. 120), cap (poz. 120+).
 * Deterministyczne (mulberry32). Profile A–D: scripts/endgame-audit-lib.ts.
 */
import { readFileSync } from 'node:fs';
import type { CharacterSave } from '../src/database/db';
import { classes } from '../src/game/classes';
import { HP_POTIONS } from '../src/game/potions';
import { STORY_QUESTS } from '../src/game/storyQuests';
import { characterBonuses, expNeededFor } from '../src/engine/idle';
import { simulateBossFight, startBossFight } from '../src/engine/bosses';
import { bosses, protoMobs, runHunt, targetFrom, withSeed } from './combat-audit-lib';
import { bestTarget, buildCharacter, nearestBoss, profileCharacter, type ProfileId } from './endgame-audit-lib';

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = (s: string) => !args.length || args.includes(s);
const argValue = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const out = (line = '') => console.log(line);
const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL');
const SPECS = classes.flatMap(k => k.specs.map(s => ({ classId: k.id as CharacterSave['classId'], spec: s.id as string })));
const HP_POTION = HP_POTIONS[2];
const HP_STOCK = 100_000;

/** Postać z zapasem Czerwonych Mikstur (D) i domyślnym progiem 30% — mierzy zużycie mikstur PŻ. */
function withHpPotions(c: CharacterSave): CharacterSave {
  return { ...c, autoHpPotionPercent: 90, inventory: [...c.inventory, { id: 'audit-hp', name: HP_POTION.name, quantity: HP_STOCK, source: 'server-proto', vnum: HP_POTION.vnum }] };
}
const hpLeft = (c: CharacterSave) => c.inventory.filter(e => e.id === 'audit-hp').reduce((s, e) => s + e.quantity, 0);

/** Referencja R (kalibracja krzywej): +9, Kamienie Duszy +4, bez alchemii/Biologa/chowańca. */
const rCharacter = (classId: CharacterSave['classId'], spec: string, level: number) => buildCharacter(classId, spec, level, {
  gearLevel: level, refine: level >= 75 ? 9 : level >= 40 ? 7 : 4, stoneGrade: level >= 90 ? 4 : level >= 50 ? 3 : null,
  alchemyGrade: null, biologistUpTo: null, companion: null, potions: true
});

function bossFight(c0: CharacterSave, boss: (typeof bosses)[number], seed: number) {
  return withSeed(seed, () => {
    let c = startBossFight({ ...c0, lastSimulatedAt: 0 }, boss, 0);
    const startPotions = hpLeft(c);
    let seconds = 0;
    while (c.activeBossFight && seconds < 3600) { seconds++; c = simulateBossFight(c, boss, 1, seconds * 1000); }
    const won = (c.bossVictories?.[boss.id] ?? 0) > 0;
    const max = c.maxHp + characterBonuses(c, seconds * 1000).maxHp;
    return { won, seconds, hpPct: won ? Math.round(100 * c.hp / max) : 0, potions: startPotions - hpLeft(c) };
  });
}
const SEEDS = [0, 1, 2];
function bossSeries(c: CharacterSave, boss: (typeof bosses)[number], base: number) {
  const runs = SEEDS.map(i => bossFight(c, boss, base + i * 131 + Number(boss.id)));
  const wins = runs.filter(r => r.won);
  return { wins: wins.length, seconds: Math.round(runs.reduce((s, r) => s + r.seconds, 0) / runs.length), hpPct: wins.length ? Math.round(wins.reduce((s, r) => s + r.hpPct, 0) / wins.length) : 0, potions: Math.round(runs.reduce((s, r) => s + r.potions, 0) / runs.length) };
}

if (want('classes')) {
  const LEVELS = [30, 50, 75, 90, 105, 116, 120];
  const PROFILES: (ProfileId | 'R')[] = ['B', 'R', 'D'];
  out('## A. Specjalizacje — 1 h polowania na najlepszym celu z rankingu gry + najbliższy boss (3 próby)');
  out();
  out('Profil B = +4; R = referencja krzywej (+7/+9, Kamienie Duszy); D = pełny endgame. Mikstury PŻ: Czerwona (D), próg 90% (kalibracja D-B5).');
  out();
  out('| Spec | Poz. | Profil | Cel (poz.) | s/zab. | Śm./h | EXP/h | Mikstury PŻ/h | Boss (poz.) | Wygrane | Czas walki | PŻ po wygr. | Mikstury PŻ/walka |');
  out('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const summary: Record<string, Record<string, number>> = {};
  for (const { classId, spec } of SPECS) for (const level of LEVELS) for (const profile of PROFILES) {
    const base = profile === 'R' ? rCharacter(classId, spec, level) : profileCharacter(classId, spec, level, profile);
    const c = withHpPotions(base);
    const mob = bestTarget(c);
    const boss = nearestBoss(level);
    const b = boss ? bossSeries(c, boss, 4_000 + level) : null;
    if (!mob) { out(`| ${spec} | ${level} | ${profile} | brak celu | | | | | | | | | |`); continue; }
    const start = hpLeft(c);
    const run = runHunt(c, targetFrom(mob), 3600, 1_000 + level, 1);
    const potions = start - hpLeft(run.c);
    if (profile === 'R') (summary[spec] ??= {})[level] = run.stats.exp;
    out(`| ${spec} | ${level} | ${profile} | ${mob.name} (${mob.level}) | ${run.stats.kills ? Math.round(3600 / run.stats.kills) : '—'} | ${run.stats.deaths} | ${fmt(run.stats.exp)} | ${potions} | ${boss ? `${boss.name} (${boss.level})` : '—'} | ${b ? `${b.wins}/3` : '—'} | ${b ? `${b.seconds} s` : '—'} | ${b ? `${b.hpPct}%` : '—'} | ${b ? b.potions : '—'} |`);
  }
  out();
  out('EXP/h profilu R względem mediany 8 specjalizacji (1,00 = mediana):');
  out();
  const levels = LEVELS;
  out('| Spec | ' + levels.join(' | ') + ' |');
  out('|---|' + levels.map(() => '---').join('|') + '|');
  const median = (v: number[]) => { const a = [...v].sort((x, y) => x - y); return (a[3] + a[4]) / 2; };
  for (const { spec } of SPECS) out(`| ${spec} | ${levels.map(l => (summary[spec][l] / median(SPECS.map(s => summary[s.spec][l]))).toFixed(2)).join(' | ')} |`);
  out();
}

if (want('bosses')) {
  const file = argValue('--boss-json') ?? '/tmp/sim/boss.json';
  const rows: { boss: string; id: string; level: number; spec: string; refine: number; winRate: number; hpLeft: number; seconds: number }[] = JSON.parse(readFileSync(file, 'utf8'));
  out('## E. Bossowie — podsumowanie `boss-gear-audit.ts` (8 specjalizacji × 83 bossów × 3 próby, postać na poziomie bossa)');
  out();
  out('| Spec | +0 | +4 | +7 | +9 |');
  out('|---|---|---|---|---|');
  const specs = [...new Set(rows.map(r => r.spec))];
  const pct = (xs: typeof rows) => `${Math.round(100 * xs.reduce((s, x) => s + x.winRate, 0) / Math.max(1, xs.length))}%`;
  for (const spec of specs) out(`| ${spec} | ${[0, 4, 7, 9].map(r => pct(rows.filter(x => x.spec === spec && x.refine === r))).join(' | ')} |`);
  out();
  const byBoss = new Map<string, typeof rows>();
  for (const r of rows) byBoss.set(r.id, [...(byBoss.get(r.id) ?? []), r]);
  const hardAt9 = [...byBoss.values()].filter(rs => rs.some(r => r.refine === 9 && r.winRate === 0));
  const trivial = [...byBoss.values()].filter(rs => rs.filter(r => r.refine === 0 && r.winRate === 1).length >= 6);
  const rngAt7 = rows.filter(r => r.refine === 7 && r.winRate > 0 && r.winRate < 1);
  out(`Bossowie przegrywani przez jakąś specjalizację nawet z +9 (${hardAt9.length}): ${hardAt9.map(rs => `${rs[0].boss} (${rs[0].level}: ${rs.filter(r => r.refine === 9 && r.winRate === 0).map(r => r.spec).join(', ')})`).join('; ') || 'brak'}.`);
  out();
  out(`Bossowie wygrywani bez ulepszeń (+0) przez ≥ 6 z 8 specjalizacji — potencjalnie „banalni” (${trivial.length}): ${trivial.map(rs => `${rs[0].boss} (${rs[0].level})`).join('; ') || 'brak'}.`);
  out();
  out(`Zależność od RNG przy +7: ${rngAt7.length} z ${rows.filter(r => r.refine === 7).length} par boss×specjalizacja ma wynik 1/3 lub 2/3 (wynik zależy od losowania), reszta 0/3 albo 3/3.`);
  out();
  const progression = [...byBoss.values()].map(rs => ({ name: rs[0].boss, level: rs[0].level, w0: rs.filter(r => r.refine === 0).reduce((s, r) => s + r.winRate, 0) / 8, w7: rs.filter(r => r.refine === 7).reduce((s, r) => s + r.winRate, 0) / 8 }));
  out('Progresja trudności (średni odsetek wygranych 8 specjalizacji w przedziałach poziomu bossa):');
  out();
  out('| Poziom bossa | Bossów | +0 | +7 |');
  out('|---|---|---|---|');
  for (const [a, b] of [[1, 40], [40, 60], [60, 80], [80, 95], [95, 105], [105, 111]] as const) {
    const xs = progression.filter(p => p.level >= a && p.level < b);
    if (!xs.length) continue;
    out(`| ${a}–${b - 1} | ${xs.length} | ${Math.round(100 * xs.reduce((s, x) => s + x.w0, 0) / xs.length)}% | ${Math.round(100 * xs.reduce((s, x) => s + x.w7, 0) / xs.length)}% |`);
  }
  out();
}

if (want('beran')) {
  const beran = bosses.find(b => b.id === '2493')!;
  out('## E2. Beran-Setaou (poz. 97, walka na 900 ciosów) — wygrane z 3 prób');
  out();
  out('| Spec | 97 R | 97 C | 97 D | 105 D | 120 R | 120 D |');
  out('|---|---|---|---|---|---|---|');
  for (const { classId, spec } of SPECS) {
    const cell = (c: CharacterSave) => { const s = bossSeries(withHpPotions(c), beran, 8_000); return `${s.wins}/3, ${s.seconds} s, ${s.potions} mikstur`; };
    out(`| ${spec} | ${cell(rCharacter(classId, spec, 97))} | ${cell(profileCharacter(classId, spec, 97, 'C'))} | ${cell(profileCharacter(classId, spec, 97, 'D'))} | ${cell(profileCharacter(classId, spec, 105, 'D'))} | ${cell(rCharacter(classId, spec, 120))} | ${cell(profileCharacter(classId, spec, 120, 'D'))} |`);
  }
  out();
}

if (want('saga3')) {
  const saga = STORY_QUESTS.filter(q => q.chapter >= 12);
  out('## C. Saga III — cele misji dla postaci na poz. 120 (profil R: +9, Kamienie Duszy +4)');
  out();
  if (!saga.length) { out('Brak misji Sagi III w katalogu.'); out(); }
  out('| Misja | Cel | ' + SPECS.map(s => s.spec).join(' | ') + ' |');
  out('|---|---|' + SPECS.map(() => '---').join('|') + '|');
  for (const quest of saga) {
    const boss = bosses.find(b => b.id === String(quest.targetMobId));
    const cells = SPECS.map(({ classId, spec }) => {
      const c = withHpPotions(rCharacter(classId, spec, quest.levelRequired));
      if (boss) { const s = bossSeries(c, boss, 12_000); return `${s.wins}/3 · ${s.seconds} s`; }
      const mob = protoMobs.find(m => m.id === quest.targetMobId)!;
      const run = runHunt(c, targetFrom(mob), 1800, 12_000, 1);
      return run.stats.kills ? `${Math.round(1800 / run.stats.kills)} s/zab. · ${run.stats.deaths} śm.` : 'brak zabić';
    });
    out(`| ${quest.id} | ${quest.targetMobName} ×${quest.requiredKills} | ${cells.join(' | ')} |`);
  }
  out();
}

if (want('cap')) {
  out('## F. Okolice poz. 120 (limit 120 — D-C1; stare zapisy powyżej 120 zachowują poziom): cele dające nagrody, wojownik body, profil D');
  out();
  out('| Poz. | Koszt poziomu | Potwory z nagrodami (bez bossów) | Najlepszy cel | Zab./h | EXP/h | Godz. na poziom |');
  out('|---|---|---|---|---|---|---|');
  for (const level of [118, 120, 121, 122, 124, 125, 126]) {
    const c = profileCharacter('warrior', 'body', level, 'D');
    const band = protoMobs.filter(m => m.type === 'MONSTER' && m.rank !== 'BOSS' && m.rank !== 'KING' && m.level !== null && m.hp && m.hp > 0 && (m.level ?? 0) > level - 20);
    const mob = bestTarget(c);
    const run = mob ? runHunt(c, targetFrom(mob), 3600, 1_500 + level, 1) : null;
    out(`| ${level} | ${fmt(expNeededFor(level))} | ${band.length} | ${mob ? `${mob.name} (${mob.level})` : '—'} | ${run?.stats.kills ?? 0} | ${fmt(run?.stats.exp ?? 0)} | ${run && run.stats.exp > 0 ? (expNeededFor(level) / run.stats.exp).toFixed(1) : '∞'} |`);
  }
  out();
}
