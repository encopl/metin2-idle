/**
 * Audyt Stage 11 (19.12.2026) — narzędzie dokumentacyjne, nie część buildu. Wyniki to SYMULACJA deterministycznym
 * silnikiem gry (mulberry32), nie pomiar z rozgrywki.
 * Uruchomienie: `npx tsx scripts/stage11-audit.ts [economy] [bosses] [achievements] [--boss-dir katalog]`
 * - economy: polowanie na poziomie 120 (8 specjalizacji, profile C +7 / D +9), koszt pełnego gearu endgame, czas jego
 *   sfinansowania, opłacalność bossów 103–110.
 * - bosses: zestawienie plików `boss-gear-audit.ts --json` dla progów mikstur PŻ 30/50/90% (pliki boss-30.json, …).
 * - achievements: suma nagród osiągnięć wg kategorii, udział nagród D-10-2 w ekonomii endgame.
 */
import { existsSync, readFileSync } from 'node:fs';
import type { CharacterSave } from '../src/database/db';
import { classes } from '../src/game/classes';
import { REFINE_STEPS } from '../src/game/refinement';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { EVOLUTION_RECIPES, OWNER_JEWELRY_CHAINS, OWNER_JEWELRY_RECIPE_ID, ANGMUR_ARMOR_RECIPE_ID } from '../src/game/itemEvolution';
import { bossYangReward, isEndgameRewardBoss } from '../src/game/bossRewards';
import { HP_POTIONS } from '../src/game/potions';
import { bosses } from './combat-audit-lib';
import { itemById, measure, profileCharacter } from './endgame-audit-lib';

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const want = (s: string) => !args.length || args.includes(s);
const argValue = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const BOSS_DIR = argValue('--boss-dir') ?? '/tmp/s11';
const SPECS = classes.flatMap(k => k.specs.map(s => ({ classId: k.id as CharacterSave['classId'], spec: s.id as string })));
const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL');
const pct = (n: number) => `${Math.round(100 * n)}%`;
const HP_POTION_PRICE = itemById.get(HP_POTIONS[2].vnum)?.shopBuy ?? 150;

/** Oczekiwany koszt Yang ulepszenia +0 → +N (koszt próby / szansa; porażka obniża lub niszczy — tu tylko Yang). */
const refineCost = (to: number) => REFINE_STEPS.slice(0, to).reduce((s, step) => s + step.yangCost / (step.successChance / 100), 0);

type BossRow = { boss: string; id: string; level: number; spec: string; refine: number; winRate: number; hpLeft: number; seconds: number; timeouts: number; potions: number };
const loadBoss = (t: number): BossRow[] | null => { const f = `${BOSS_DIR}/boss-${t}.json`; return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const avg = (rows: BossRow[], key: keyof BossRow = 'winRate') => rows.length ? rows.reduce((s, r) => s + (r[key] as number), 0) / rows.length : 0;

if (want('economy')) {
  console.log('## A. Ekonomia endgame (poziom 120) — SYMULACJA\n');
  console.log('1 h polowania na najlepszym celu z rankingu gry (Przylądek Smoczego Ognia, na 120 ranking według Yang/min). Netto = po Niebieskich Miksturach.\n');
  console.log('| Spec | Profil | Cel | Zabicia/h | Śmierci | Yang/h brutto | Yang/h netto |');
  console.log('|---|---|---|---|---|---|---|');
  const net: Record<string, number> = {};
  for (const { classId, spec } of SPECS) for (const profile of ['C', 'D'] as const) {
    const m = measure(profileCharacter(classId, spec, 120, profile), 120_000 + spec.length);
    if (!m) { console.log(`| ${spec} | ${profile} | — | — | — | — | — |`); continue; }
    net[`${spec}-${profile}`] = m.netYang;
    console.log(`| ${spec} | ${profile} | ${m.mob.name} (${m.mob.level}) | ${fmt(m.kills)} | ${m.deaths} | ${fmt(m.yang)} | ${fmt(m.netYang)} |`);
  }
  const values = Object.entries(net);
  const medianOf = (p: string) => { const v = values.filter(([k]) => k.endsWith(`-${p}`)).map(([, x]) => x).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? 0; };
  const medC = medianOf('C'); const medD = medianOf('D');
  console.log(`\nMediana netto: profil C ${fmt(medC)} Yang/h, profil D ${fmt(medD)} Yang/h.\n`);

  const jewelry = EVOLUTION_RECIPES[OWNER_JEWELRY_RECIPE_ID];
  const armor = EVOLUTION_RECIPES[ANGMUR_ARMOR_RECIPE_ID];
  const weapon = EVOLUTION_RECIPES[610];
  const jewelrySteps = OWNER_JEWELRY_CHAINS.reduce((s, c) => s + c.bases.length - 1, 0);
  const plus9 = refineCost(9);
  const plus7 = refineCost(7);
  // Pełny gear endgame od zera na 120: 8 slotów do +9; biżuteria przechodzi 5 modeli (54 → 100) i każdy kolejny model trzeba ulepszyć od +0 do +9.
  const finalPieces = 8;
  const jewelryIntermediate = jewelrySteps; // każdy model 85–100 ulepszany 0 → 9
  const refineAll = (finalPieces + jewelryIntermediate) * plus9;
  const evolveAll = jewelrySteps * jewelry.yangCost + armor.yangCost + weapon.yangCost;
  console.log('### Koszt pełnego ekwipunku endgame (tylko Yang; materiały osobno)\n');
  console.log('| Pozycja | Yang |');
  console.log('|---|---|');
  console.log(`| Ulepszenie jednego przedmiotu +0 → +7 (oczekiwany, koszt/szansa) | ${fmt(plus7)} |`);
  console.log(`| Ulepszenie jednego przedmiotu +0 → +9 (oczekiwany) | ${fmt(plus9)} |`);
  console.log(`| Przerabianie biżuterii 54 → 100: ${jewelrySteps} × ${fmt(jewelry.yangCost)} | ${fmt(jewelrySteps * jewelry.yangCost)} |`);
  console.log(`| Zbroja 70+9 → 90 (Angmur) + broń 75+9 → 87 (Jae-Seon Kim) | ${fmt(armor.yangCost + weapon.yangCost)} |`);
  console.log(`| Ulepszanie: 8 przedmiotów końcowych + ${jewelryIntermediate} modeli pośrednich biżuterii (85–95) do +9 | ${fmt(refineAll)} |`);
  console.log(`| **Razem (przerabianie + ulepszanie)** | **${fmt(evolveAll + refineAll)}** |`);
  console.log(`\nCzas sfinansowania samym polowaniem na 120: ${(evolveAll + refineAll) / medC < 1000 ? ((evolveAll + refineAll) / medC).toFixed(0) : '—'} h (profil C) / ${((evolveAll + refineAll) / medD).toFixed(0)} h (profil D).`);
  console.log(`Materiały przerabiania biżuterii: ${jewelrySteps} × (${jewelry.materials.map(m => `${m.quantity}× ${m.name}`).join(', ')}).\n`);

  const endgame = bosses.filter(isEndgameRewardBoss);
  const rewards = endgame.map(b => bossYangReward(b)).sort((a, b) => a - b);
  const b90 = loadBoss(90);
  console.log('### Opłacalność bossów 103–110 (próg mikstur 90%)\n');
  console.log(`Nagroda Yang: ${fmt(rewards[0])} – ${fmt(rewards[rewards.length - 1])} (mediana ${fmt(rewards[Math.floor(rewards.length / 2)])}), ${endgame.length} bossów; Czerwona Mikstura (D) ${HP_POTION_PRICE} Yang.\n`);
  if (b90) {
    console.log('| Ulepszenie | % wygranych | Mikstur PŻ / walkę | Koszt mikstur | Śr. czas walki | Oczekiwany zysk / walkę (nagroda × % − mikstury) | Zysk / h walk |');
    console.log('|---|---|---|---|---|---|---|');
    const medReward = rewards[Math.floor(rewards.length / 2)];
    for (const refine of [7, 9]) {
      const r = b90.filter(x => x.refine === refine && x.level >= 103 && x.level <= 110);
      const win = avg(r); const pots = avg(r, 'potions'); const secs = avg(r, 'seconds');
      const profit = medReward * win - pots * HP_POTION_PRICE;
      console.log(`| +${refine} | ${pct(win)} | ${pots.toFixed(0)} | ${fmt(pots * HP_POTION_PRICE)} | ${secs.toFixed(0)} s | ${fmt(profit)} | ${fmt(profit * 3600 / secs)} |`);
    }
    console.log(`\nZysk/h walk zakłada ciągłe, ręcznie rozpoczynane walki z kolejnymi bossami (${endgame.length} bossów, każdy z 30-minutowym cooldownem — wystarcza na ciągłą rotację). To górna granica, nie typowa sesja idle.\n`);
  }
}

if (want('bosses')) {
  console.log('## B. Bossowie po kalibracji D-10-4 — progi mikstur PŻ 30/50/90% — SYMULACJA\n');
  const sets = ([30, 50, 90] as const).map(t => [t, loadBoss(t)] as const).filter((x): x is readonly [30 | 50 | 90, BossRow[]] => x[1] !== null);
  if (!sets.length) console.log(`Brak plików ${BOSS_DIR}/boss-{30,50,90}.json — uruchom najpierw boss-gear-audit.ts --json.`);
  else {
    console.log('| Próg | +0 | +4 | +7 | +9 | 103–110 +7 | 103–110 +9 | Mikstur PŻ/walkę +7 |');
    console.log('|---|---|---|---|---|---|---|---|');
    for (const [t, rows] of sets) {
      const at = (refine: number, filter = (_: BossRow) => true) => pct(avg(rows.filter(r => r.refine === refine && filter(r))));
      const end = (r: BossRow) => r.level >= 103 && r.level <= 110;
      console.log(`| ${t}% | ${at(0)} | ${at(4)} | ${at(7)} | ${at(9)} | ${at(7, end)} | ${at(9, end)} | ${avg(rows.filter(r => r.refine === 7), 'potions').toFixed(0)} |`);
    }
    const named = ['Razador', 'Tryton', 'Polifem', 'Ogr Maximus', 'Beran-Setaou'];
    console.log('\n### Wybrani bossowie (średnio 8 specjalizacji)\n');
    console.log(`| Boss (poz.) | ${sets.flatMap(([t]) => [7, 9].map(r => `+${r} @${t}%`)).join(' | ')} |`);
    console.log(`|---|${sets.flatMap(() => ['---', '---']).join('|')}|`);
    for (const name of named) {
      const any = sets[0][1].find(r => r.boss.startsWith(name));
      if (!any) { console.log(`| ${name} | brak w danych |`); continue; }
      console.log(`| ${any.boss} (${any.level}) | ${sets.flatMap(([, rows]) => [7, 9].map(refine => pct(avg(rows.filter(r => r.id === any.id && r.refine === refine))))).join(' | ')} |`);
    }
    const b90 = sets.find(([t]) => t === 90)?.[1];
    if (b90) {
      console.log('\n### Specjalizacje przy progu 90% (wszyscy bossowie / 103–110)\n');
      console.log('| Spec | +7 | +9 | +7 (103–110) | +9 (103–110) |');
      console.log('|---|---|---|---|---|');
      for (const { spec } of SPECS) {
        const r = b90.filter(x => x.spec === spec);
        const end = r.filter(x => x.level >= 103 && x.level <= 110);
        console.log(`| ${spec} | ${pct(avg(r.filter(x => x.refine === 7)))} | ${pct(avg(r.filter(x => x.refine === 9)))} | ${pct(avg(end.filter(x => x.refine === 7)))} | ${pct(avg(end.filter(x => x.refine === 9)))} |`);
      }
      const ids = [...new Set(b90.map(r => r.id))];
      const per = ids.map(id => { const r = b90.filter(x => x.id === id); return { name: r[0].boss, level: r[0].level, w0: avg(r.filter(x => x.refine === 0)), w7: avg(r.filter(x => x.refine === 7)), w9: avg(r.filter(x => x.refine === 9)) }; });
      const trivial = per.filter(p => p.w0 >= 0.75);
      const impossible = per.filter(p => p.w9 === 0);
      const hard7 = per.filter(p => p.w7 < 0.5 && p.w9 > 0);
      const flat = per.filter(p => p.w9 - p.w7 < 0.05 && p.w7 < 1);
      console.log(`\nBanalni (≥ 75% wygranych przy +0, próg 90%): ${trivial.length ? trivial.map(p => `${p.name} (${p.level})`).join(', ') : 'brak'}.`);
      console.log(`Niemożliwi (0% przy +9): ${impossible.length ? impossible.map(p => `${p.name} (${p.level})`).join(', ') : 'brak'}.`);
      console.log(`Trudni przy +7 (< 50%, ale wygrywalni z +9): ${hard7.length ? hard7.map(p => `${p.name} (${p.level}) ${pct(p.w7)} → ${pct(p.w9)}`).join('; ') : 'brak'}.`);
      console.log(`+9 nie poprawia wyniku o ≥ 5 p.p. (poza bossami wygrywanymi w 100% przy +7): ${flat.length ? flat.map(p => `${p.name} (${p.level}) ${pct(p.w7)}/${pct(p.w9)}`).join('; ') : 'brak'}.`);
      const all7 = avg(b90.filter(x => x.refine === 7)); const all9 = avg(b90.filter(x => x.refine === 9));
      console.log(`Średnio: +7 ${pct(all7)} → +9 ${pct(all9)} (różnica ${Math.round(100 * (all9 - all7))} p.p.).`);
    }
  }
  console.log('');
}

if (want('achievements')) {
  console.log('## C. Osiągnięcia — nagrody (balans Idle)\n');
  console.log('| Kategoria | Osiągnięć | Yang łącznie | EXP łącznie | Sztuk przedmiotów |');
  console.log('|---|---|---|---|---|');
  for (const cat of ['Walka', 'Postęp', 'Odkrywanie', 'Łowca'] as const) {
    const rows = ACHIEVEMENTS.filter(a => a.category === cat);
    console.log(`| ${cat} | ${rows.length} | ${fmt(rows.reduce((s, a) => s + a.rewardYang, 0))} | ${fmt(rows.reduce((s, a) => s + a.rewardExp, 0))} | ${fmt(rows.reduce((s, a) => s + (a.rewardItems ?? []).reduce((q, i) => q + i.quantity, 0), 0))} |`);
  }
  const total = ACHIEVEMENTS.reduce((s, a) => s + a.rewardYang, 0);
  const d102 = ACHIEVEMENTS.filter(a => ['dragon-fires', 'dragon-awakening', 'max-level'].includes(a.id));
  const d102Yang = d102.reduce((s, a) => s + a.rewardYang, 0);
  console.log(`\nWszystkie osiągnięcia: ${ACHIEVEMENTS.length}, łącznie ${fmt(total)} Yang. Osiągnięcia D-10-2: ${fmt(d102Yang)} Yang (${pct(d102Yang / total)} sumy).`);
  const top = [...ACHIEVEMENTS].sort((a, b) => b.rewardYang - a.rewardYang).slice(0, 8);
  console.log(`Najwyższe nagrody Yang: ${top.map(a => `${a.title} ${fmt(a.rewardYang)}`).join('; ')}.`);
  const jewelry = EVOLUTION_RECIPES[OWNER_JEWELRY_RECIPE_ID];
  const shards = d102.reduce((s, a) => s + (a.rewardItems ?? []).filter(i => i.vnum === 51001).reduce((q, i) => q + i.quantity, 0), 0);
  const brochures = d102.reduce((s, a) => s + (a.rewardItems ?? []).filter(i => i.vnum === 70031).reduce((q, i) => q + i.quantity, 0), 0);
  const blessing = d102.reduce((s, a) => s + (a.rewardItems ?? []).filter(i => i.vnum === 25040).reduce((q, i) => q + i.quantity, 0), 0);
  const need = (vnum: number) => jewelry.materials.find(m => m.vnum === vnum)!.quantity;
  console.log(`Materiały z D-10-2: ${shards}× Odłamek Energii, ${brochures}× Broszura Szermierki, ${blessing}× Zwój Błogosławieństwa → wystarczają na ${Math.min(Math.floor(shards / need(51001)), Math.floor(brochures / need(70031)), Math.floor(blessing / need(25040)))} z 12 przerobień biżuterii.`);
}
