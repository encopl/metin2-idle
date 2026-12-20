/**
 * Audyt Stage 16 (20.12.2026) — progresja endgame po zmianach Smoczej Alchemii (PR #61).
 * Narzędzie dokumentacyjne, nie część buildu. Wszystkie wyniki to SYMULACJE deterministycznym silnikiem gry
 * (mulberry32) na prawdziwych danych (mob_proto, bossowie, drop, item_proto) — nie pomiary z rozgrywki.
 * Wymaga kodu z PR #61 (nowe reguły klasy/szlifu, drop Smoczej Fasoli). Dawne reguły (dragon_soul_table.txt) są
 * wczytywane z pliku podanego w --old (kopia src/game/dragonSoulAlchemy.ts z main przed PR #61).
 *
 * Uruchomienie: `npx tsx scripts/stage16-audit.ts [sources] [alchemy] [bosses] --old ścieżka/dragonSoulAlchemy.ts --out katalog`
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { BossRecord, CharacterSave, InventoryEntry } from '../src/database/db';
import { classes } from '../src/game/classes';
import { bossYangReward } from '../src/game/bossRewards';
import { openBossCor, openRawCor, emptyAlchemySave, DRAGON_SOUL_FRAGMENT_DROP_CHANCE, DRAGON_SOUL_FRAGMENTS_PER_COR, RAW_COR_DRACONIS_VNUM, DRAGON_SOUL_FRAGMENT_VNUM } from '../src/game/alchemy';
import * as NEW from '../src/game/dragonSoulAlchemy';
import { createHuntGroup, isAreaSkill } from '../src/engine/idle';
import { skillsForSpecialization } from '../src/game/classSkills';
import { bosses, bossRun, mulberry32, runHunt, targetFrom } from './combat-audit-lib';
import { bestTarget, buildCharacter, POTION_PRICE } from './endgame-audit-lib';

const args = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !all[i - 1]?.startsWith('--'));
const want = (s: string) => !args.length || args.includes(s);
const argValue = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const OUT = argValue('--out') ?? '/tmp/s16';
mkdirSync(OUT, { recursive: true });
const SPECS = classes.flatMap(k => k.specs.map(s => ({ classId: k.id as CharacterSave['classId'], spec: s.id as string, label: `${k.name} ${s.name}` })));
const LEVELS = [95, 105];
const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL');
const quantile = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const median = (xs: number[]) => quantile(xs, 0.5);
const hasArea = (spec: string) => skillsForSpecialization(spec).some(skill => isAreaSkill(skill));
/** Profil C z audytu endgame: +7, Kamienie Duszy +3, Biolog do poziomu, Boczuś, mikstury PE; alchemia wg parametru. */
const profileC = (classId: CharacterSave['classId'], spec: string, level: number, alchemyGrade: number | null) => buildCharacter(classId, spec, level, {
  gearLevel: level, refine: 7, stoneGrade: 3, alchemyGrade, biologistUpTo: level, companion: 'boczus', potions: true
});
const withHpPotions = (c: CharacterSave): CharacterSave => ({ ...c, autoHpPotionPercent: 90, inventory: [...c.inventory, { id: 'audit-hp', name: 'Czerwona Mikstura(D)', quantity: 100_000, source: 'server-proto', vnum: 27003 }] });
const write = (name: string, text: string) => { writeFileSync(`${OUT}/${name}`, text); console.log(text); };

// ---------------------------------------------------------------- 1. Źródła kamieni i Fasoli
type SourceRow = { level: number; spec: string; area: boolean; mob: string; killsSingle: number; killsGroup: number; rawCorSingle: number; rawCorGroup: number; yangHunt: number; bossesBeatable: number; bossesTotal: number; bossFightSec: number; bossPerHour: number; bossYangPerHour: number };
const sourceRows: SourceRow[] = [];
function countRawCor(c: CharacterSave) {
  const cor = c.inventory.filter(e => e.vnum === RAW_COR_DRACONIS_VNUM).reduce((s, e) => s + e.quantity, 0);
  const frag = c.inventory.filter(e => e.vnum === DRAGON_SOUL_FRAGMENT_VNUM).reduce((s, e) => s + e.quantity, 0);
  return cor + frag / DRAGON_SOUL_FRAGMENTS_PER_COR;
}
function bossesInBand(level: number) {
  return bosses.filter(b => b.level !== null && b.level >= level - 20 && b.level <= level + 10 && (b.mobType === 'MONSTER' || b.mobType === 'STONE'));
}
if (want('sources') || want('alchemy')) {
  for (const level of LEVELS) for (const [i, s] of SPECS.entries()) {
    const c = withHpPotions(profileC(s.classId, s.spec, level, 2));
    const mob = bestTarget(c);
    if (!mob) continue;
    const target = targetFrom(mob);
    const single = runHunt(c, target, 3600, 1000 + i);
    const group = createHuntGroup([target])!;
    const grouped = runHunt({ ...c, huntGroup: group.huntGroup }, target, 3600, 1000 + i);
    // Bossowie i Metiny w zakresie „dla mojego poziomu” (−20…+10): wygrana i czas walki (profil C, mikstury PŻ 90%).
    const band = bossesInBand(level);
    const won: { boss: BossRecord; seconds: number }[] = [];
    for (const [j, boss] of band.entries()) {
      const r = bossRun(c, boss, 7000 + j);
      if (r.won) won.push({ boss, seconds: r.seconds });
    }
    // Każdy boss odradza się po 30 min → najwyżej 2 zwycięstwa na godzinę; limit czasu: 3600 s walki.
    const fightSec = won.reduce((s, w) => s + w.seconds, 0);
    const capacity = won.length * 2;
    const avg = won.length ? fightSec / won.length : 0;
    const perHour = won.length ? Math.min(capacity, 3600 / Math.max(1, avg)) : 0;
    const yangPerHour = won.length ? perHour * won.reduce((s, w) => s + bossYangReward(w.boss), 0) / won.length : 0;
    sourceRows.push({
      level, spec: s.label, area: hasArea(s.spec), mob: `${mob.name} (${mob.level})`,
      killsSingle: single.stats.kills, killsGroup: grouped.stats.kills,
      rawCorSingle: countRawCor(single.c), rawCorGroup: countRawCor(grouped.c),
      yangHunt: single.c.yang - c.yang,
      bossesBeatable: won.length, bossesTotal: band.length, bossFightSec: avg, bossPerHour: perHour, bossYangPerHour: yangPerHour
    });
    console.error(`sources ${level} ${s.label} done`);
  }
  const lines = ['## 1. Źródła kamieni Smoczej Alchemii (SYMULACJA, 1 h, profil C: +7, Kamienie Duszy +3, Biolog, Boczuś, alchemia Rzadka)', '',
    `Odłamek: ${DRAGON_SOUL_FRAGMENT_DROP_CHANCE * 100}% na zabicie, ${DRAGON_SOUL_FRAGMENTS_PER_COR} odłamków → surowy Cor (kamień Surowy). Boss/Metin: Cor bossa 100% (kamień Szlifowany 60% / Rzadki 30% / Antyczny 9% / Legendarny 1%), Fasola ${NEW.DRAGON_SOUL_BEAN_DROP_CHANCE * 100}%.`, '',
    '| Poz. | Specjalizacja | AoE | Cel polowania | Zabicia 1 cel / grupa | Surowe Cor/h 1 cel / grupa | Bossowie wygrani / w zakresie | Śr. walka z bossem | Bossowie/h (limit 30 min) | Yang/h polowanie / bossowie |',
    '|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of sourceRows) lines.push(`| ${r.level} | ${r.spec} | ${r.area ? 'tak' : 'nie'} | ${r.mob} | ${fmt(r.killsSingle)} / ${fmt(r.killsGroup)} | ${r.rawCorSingle.toFixed(1)} / ${r.rawCorGroup.toFixed(1)} | ${r.bossesBeatable} / ${r.bossesTotal} | ${fmt(r.bossFightSec)} s | ${r.bossPerHour.toFixed(1)} | ${fmt(r.yangHunt)} / ${fmt(r.bossYangPerHour)} |`);
  write('sources.md', lines.join('\n') + '\n');
  writeFileSync(`${OUT}/sources.json`, JSON.stringify(sourceRows, null, 1));
}

// ---------------------------------------------------------------- 2. Monte Carlo ulepszania
type Rules = { name: string; grade: (inv: InventoryEntry[], id: string, yang: number, random: () => number) => { inventory: InventoryEntry[]; yang: number; result: unknown; reason?: string } ; gradeRule: (g: number) => { needCount: number; fee: number } | undefined };
async function loadRules(): Promise<Rules[]> {
  const rules: Rules[] = [{
    name: 'NOWE (PR #61): 2 kamienie, 60%',
    grade: (inv, id, yang, r) => NEW.refineDragonSoulGrade(inv, id, yang, r),
    gradeRule: g => NEW.DRAGON_SOUL_GRADE_REFINE_RULES.find(x => x.input === g)
  }];
  const oldPath = argValue('--old');
  if (oldPath) {
    const OLD = await import(pathToFileURL(oldPath).href) as typeof NEW;
    // Dawne reguły bez błędu „kamień z bonusami nie jest materiałem”: bonusy usuwane przed ulepszeniem (stan zamierzony).
    rules.push({
      name: 'DAWNE zamierzone (dragon_soul_table.txt: 15/10/5/3 kamieni, tabele szans)',
      grade: (inv, id, yang, r) => OLD.refineDragonSoulGrade(inv.map(e => ({ ...e, dragonSoulAdditionalApplies: undefined })), id, yang, r),
      gradeRule: g => OLD.DRAGON_SOUL_GRADE_REFINE_RULES.find(x => x.input === g)
    });
  }
  return rules;
}
/** Godziny do: 6/6 gniazd, 6× Rzadki+, 6× Antyczny+, 6× Legendarny. Strategia: każdej godziny otwórz Cor, potem ulepszaj od najniższej klasy, póki starcza kamieni i Yang. */
function simulateAlchemy(rules: Rules, rawCorPerHour: number, bossCorPerHour: number, yangPerHour: number, seed: number, maxHours = 3000) {
  const random = mulberry32(seed);
  let inventory: InventoryEntry[] = [];
  let yang = 0;
  let yangSpent = 0;
  let attempts = 0;
  let rawAcc = 0, bossAcc = 0;
  const milestones: Record<string, number | null> = { slots: null, rare: null, ancient: null, legendary: null };
  let alchemy = emptyAlchemySave(0);
  for (let hour = 1; hour <= maxHours; hour++) {
    yang += yangPerHour;
    rawAcc += rawCorPerHour; bossAcc += bossCorPerHour;
    while (rawAcc >= 1) { rawAcc -= 1; inventory.push({ id: `cor${hour}-${rawAcc}`, name: 'Cor', quantity: 1, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM }); const r = openRawCor({ inventory, alchemy, now: 0, random }); if (r.ok) { inventory = r.inventory; alchemy = r.alchemy; } }
    while (bossAcc >= 1) { bossAcc -= 1; inventory.push({ id: `bcor${hour}-${bossAcc}`, name: 'Cor Draconis (boss)', quantity: 1, source: 'game-balance' }); const r = openBossCor(inventory, random); if (r.ok) inventory = r.inventory; }
    let progress = true;
    while (progress) {
      progress = false;
      for (const type of NEW.DRAGON_SOUL_TYPES) for (let g = 0; g < 4; g++) {
        const rule = rules.gradeRule(g);
        if (!rule) continue;
        const pool = inventory.filter(e => { const s = NEW.dragonSoulStoneForVnum(e.vnum); return s && s.type === type.id && s.grade === g; });
        if (pool.reduce((n, e) => n + e.quantity, 0) < rule.needCount || yang < rule.fee) continue;
        const out = rules.grade(inventory, pool[0].id, yang, random);
        if (out.reason) continue;
        yangSpent += yang - out.yang; attempts++;
        inventory = out.inventory; yang = out.yang; progress = true;
      }
    }
    const best = NEW.DRAGON_SOUL_TYPES.map(type => Math.max(-1, ...inventory.map(e => NEW.dragonSoulStoneForVnum(e.vnum)).filter(s => s && s.type === type.id).map(s => s!.grade)));
    if (milestones.slots === null && best.every(g => g >= 0)) milestones.slots = hour;
    if (milestones.rare === null && best.every(g => g >= 2)) milestones.rare = hour;
    if (milestones.ancient === null && best.every(g => g >= 3)) milestones.ancient = hour;
    if (milestones.legendary === null && best.every(g => g >= 4)) { milestones.legendary = hour; break; }
  }
  return { milestones, yangSpent, attempts };
}
if (want('alchemy')) {
  const rules = await loadRules();
  const scenarios: { name: string; raw: number; boss: number; yang: number }[] = [];
  for (const level of LEVELS) {
    const rows = sourceRows.filter(r => r.level === level);
    if (!rows.length) continue;
    const pick = (f: (r: SourceRow) => number) => median(rows.map(f));
    scenarios.push({ name: `poz. ${level}: tylko polowanie (1 cel)`, raw: pick(r => r.rawCorSingle), boss: 0, yang: pick(r => r.yangHunt) });
    scenarios.push({ name: `poz. ${level}: polowanie + bossowie (mediana 8 spec.)`, raw: pick(r => r.rawCorSingle), boss: pick(r => r.bossPerHour), yang: pick(r => r.yangHunt) });
  }
  const lines = ['## 2. Tempo ulepszania klasy (SYMULACJA Monte Carlo, 200 przebiegów, prawdziwe funkcje openRawCor / openBossCor / refineDragonSoulGrade)', '',
    'Strategia: co godzinę otwierane są wszystkie Cor, potem ulepszane kamienie od najniższej klasy, dopóki starcza kamieni tego samego rodzaju i Yang. Zastrzeżenie: zakłada pełne poświęcenie Yang z polowania na alchemię.', '',
    '| Reguły | Scenariusz (Cor surowe/h · Cor bossa/h · Yang/h) | 6/6 gniazd | 6× Rzadki+ | 6× Antyczny+ | 6× Legendarny | Yang wydane (mediana) |', '|---|---|---|---|---|---|---|'];
  const fmtH = (xs: (number | null)[]) => { const done = xs.filter((x): x is number => x !== null); if (done.length < xs.length / 2) return '> 3000 h'; return `${fmt(median(done))} h (p90 ${fmt(quantile(done, 0.9))})`; };
  for (const rule of rules) for (const sc of scenarios) {
    const runs = Array.from({ length: 200 }, (_, k) => simulateAlchemy(rule, sc.raw, sc.boss, sc.yang, 11_000 + k));
    lines.push(`| ${rule.name} | ${sc.name} (${sc.raw.toFixed(1)} · ${sc.boss.toFixed(1)} · ${fmt(sc.yang)}) | ${fmtH(runs.map(r => r.milestones.slots))} | ${fmtH(runs.map(r => r.milestones.rare))} | ${fmtH(runs.map(r => r.milestones.ancient))} | ${fmtH(runs.map(r => r.milestones.legendary))} | ${fmt(median(runs.map(r => r.yangSpent)))} |`);
    console.error(`alchemy ${rule.name} ${sc.name} done`);
  }
  write('alchemy.md', lines.join('\n') + '\n');
}

// ---------------------------------------------------------------- 3. Wpływ klasy kamieni na bossów endgame
if (want('bosses')) {
  const endgame = bosses.filter(b => b.level !== null && b.level >= 103 && b.level <= 110 && b.mobType === 'MONSTER');
  const lines = ['## 3. Bossowie endgame 103–110 a klasa kamieni alchemii (SYMULACJA, poz. 105, profil C: +7, mikstury PŻ 90%)', '',
    '| Specjalizacja | AoE | Bez alchemii: wygrane / śr. czas | Rzadka (2): wygrane / śr. czas | Antyczna (3) | Legendarna (4) |', '|---|---|---|---|---|---|'];
  const lean = (classId: CharacterSave['classId'], spec: string, level: number, alchemyGrade: number | null) => buildCharacter(classId, spec, level, {
    gearLevel: level, refine: 7, stoneGrade: null, alchemyGrade, biologistUpTo: null, companion: null, potions: true
  });
  const variant = argValue('--profile') === 'lean' ? 'lean' : 'C';
  lines[0] = variant === 'lean' ? '## 3b. Bossowie endgame 103–110 a klasa kamieni (SYMULACJA, poz. 105, tylko ekwipunek +7 i mikstury PŻ 90% — bez Kamieni Duszy, Biologa i kompana)' : lines[0];
  for (const [i, s] of SPECS.entries()) {
    const cells: string[] = [];
    for (const grade of [null, 2, 3, 4]) {
      const c = withHpPotions((variant === 'lean' ? lean : profileC)(s.classId, s.spec, 105, grade));
      const runs = endgame.map((b, j) => bossRun(c, b, 9000 + i * 100 + j));
      const won = runs.filter(r => r.won);
      cells.push(`${won.length}/${runs.length} · ${won.length ? fmt(won.reduce((t, r) => t + r.seconds, 0) / won.length) : '—'} s`);
    }
    lines.push(`| ${s.label} | ${hasArea(s.spec) ? 'tak' : 'nie'} | ${cells.join(' | ')} |`);
    console.error(`bosses ${s.label} done`);
  }
  lines.push('', `Bossowie: ${endgame.map(b => `${b.name} (${b.level})`).join(', ')}.`);
  write(variant === 'lean' ? 'bosses-lean.md' : 'bosses.md', lines.join('\n') + '\n');
}
void POTION_PRICE;
