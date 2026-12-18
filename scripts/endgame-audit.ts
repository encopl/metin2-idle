/**
 * Raport audytu endgame (narzędzie dokumentacyjne, nie część buildu).
 * Uruchomienie: `npx tsx scripts/endgame-audit.ts [sekcja…]`, sekcje: profiles, availability, diagnosis, systems, bosses.
 * Bez argumentów — wszystkie sekcje. Deterministyczne (mulberry32), wyniki to SYMULACJA, nie pomiar z gry.
 * Profile A–D i ich założenia: scripts/endgame-audit-lib.ts.
 */
import type { CharacterSave, EquipmentSlot } from '../src/database/db';
import { classes } from '../src/game/classes';
import { characterBonuses, rankHuntTargets } from '../src/engine/idle';
import { bossRun, bosses, protoMobs } from './combat-audit-lib';
import { GEAR_SOURCES, bestObtainableBase, bestProtoBase, buildCharacter, measure, nearestBoss, profileCharacter, requiredLevel, type ProfileId } from './endgame-audit-lib';

const args = process.argv.slice(2);
const want = (section: string) => !args.length || args.includes(section);
const out = (line = '') => console.log(line);
const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL');
const SPECS = classes.flatMap(k => k.specs.map(s => ({ classId: k.id as CharacterSave['classId'], spec: s.id as string })));
const LEVELS = [30, 50, 75, 90, 105, 120];
const PROFILE_IDS: ProfileId[] = ['A', 'B', 'C', 'D'];

if (want('profiles')) {
  out('## Profile A–D: 8 specjalizacji × poziomy (1 h polowania na najlepszym celu z rankingu gry; boss: najbliższy poziomem)');
  out();
  out('| Spec | Poz. | Profil | Cel (poz.) | Zab./h | s/zab. | Śm./h | EXP/h | Yang/h brutto | Mikstury PE/h | Yang/h netto | Boss (poz.): wynik, czas |');
  out('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const { classId, spec } of SPECS) for (const level of LEVELS) for (const profile of PROFILE_IDS) {
    const c = profileCharacter(classId, spec, level, profile);
    const m = measure(c, 1000 + level);
    const boss = nearestBoss(level);
    const b = boss ? bossRun(c, boss, 4000 + level) : null;
    const bossText = boss && b ? `${boss.name} (${boss.level}): ${b.won ? 'wygrana' : b.seconds >= 3600 ? 'brak rozstrz.' : 'porażka'}, ${b.seconds} s` : '—';
    if (!m) { out(`| ${spec} | ${level} | ${profile} | brak celu | | | | | | | | ${bossText} |`); continue; }
    out(`| ${spec} | ${level} | ${profile} | ${m.mob.name} (${m.mob.level}) | ${m.kills} | ${m.kills ? Math.round(3600 / m.kills) : '—'} | ${m.deaths} | ${fmt(m.exp)} | ${fmt(m.yang)} | ${m.potions} | ${fmt(m.netYang)} | ${bossText} |`);
  }
  out();
}

if (want('availability')) {
  out('## Dostępność wyposażenia: najwyższy wymagany poziom przedmiotu ze źródłem w grze vs w item_proto');
  out();
  const slots: EquipmentSlot[] = ['weapon', 'body', 'head', 'shield', 'bracelet', 'boots', 'necklace', 'earrings'];
  out('| Spec | ' + slots.map(s => s).join(' | ') + ' |');
  out('|---|' + slots.map(() => '---').join('|') + '|');
  for (const { classId, spec } of SPECS) {
    const cells = slots.map(slot => {
      const got = bestObtainableBase(classId, spec, 120, slot);
      const any = bestProtoBase(classId, spec, 120, slot);
      return `${got ? requiredLevel(got) : '—'} / ${any ? requiredLevel(any) : '—'}`;
    });
    out(`| ${spec} | ${cells.join(' | ')} |`);
  }
  out();
  out('Źródła najwyższych przedmiotów (wojownik body):');
  for (const slot of slots) {
    const item = bestObtainableBase('warrior', 'body', 120, slot);
    if (!item) continue;
    const sources = (GEAR_SOURCES.get(item.id) ?? []).slice(0, 4).map(s => `${s.label}${s.level ? ` (poz. ${s.level})` : ''}${s.chancePercent !== null ? ` ${s.chancePercent.toFixed(3)}%` : ''}`);
    out(`- ${slot}: ${item.name} (wym. poz. ${requiredLevel(item)}) ← ${sources.join('; ')}`);
  }
  out();
}

if (want('diagnosis')) {
  out('## Diagnoza 90+: cele, statystyki potworów i wpływ wyposażenia (wojownik body)');
  out();
  out('| Poz. | Potwory dające nagrody (różnica < 20, poz. ≤ postać+10) | w tym „bezpieczne” dla A / D | Najlepszy cel A | Zab./h A | Najlepszy cel D | Zab./h D | D z przedmiotami 90–105 z item_proto (bez źródła) | Zab./h |');
  out('|---|---|---|---|---|---|---|---|---|');
  for (const level of [70, 75, 80, 85, 90, 95, 100, 105, 110, 120]) {
    const band = protoMobs.filter(m => m.type === 'MONSTER' && m.rank !== 'BOSS' && m.rank !== 'KING' && m.level !== null && m.hp && m.hp > 0 && (m.level ?? 0) > level - 20 && (m.level ?? 0) <= level + 10);
    const a = profileCharacter('warrior', 'body', level, 'A');
    const d = profileCharacter('warrior', 'body', level, 'D');
    const dp = profileCharacter('warrior', 'body', level, 'D', 'proto');
    const safeA = rankHuntTargets(a, band, 0).filter(r => r.sustainable).length;
    const safeD = rankHuntTargets(d, band, 0).filter(r => r.sustainable).length;
    const ma = measure(a, 7000 + level), md = measure(d, 7000 + level), mp = measure(dp, 7000 + level);
    out(`| ${level} | ${band.length} | ${safeA} / ${safeD} | ${ma?.mob.name ?? '—'} (${ma?.mob.level ?? ''}) | ${ma?.kills ?? 0} | ${md?.mob.name ?? '—'} (${md?.mob.level ?? ''}) | ${md?.kills ?? 0} | ${mp?.mob.name ?? '—'} (${mp?.mob.level ?? ''}) | ${mp?.kills ?? 0} |`);
  }
  out();
  out('Statystyki potworów (mediana zwykłych potworów w paśmie ±5 poziomów) i postaci:');
  out();
  out('| Poz. | Liczba | PŻ | Obrona | Obrażenia | EXP | EXP/PŻ | Atak A / D | Obrona A / D | PŻ A / D |');
  out('|---|---|---|---|---|---|---|---|---|---|');
  for (const level of [50, 60, 70, 80, 90, 100, 105]) {
    const s = protoMobs.filter(m => m.type === 'MONSTER' && m.rank !== 'BOSS' && m.rank !== 'KING' && m.level && m.hp && m.hp > 0 && Math.abs(m.level - level) <= 5);
    const med = (f: (m: (typeof s)[number]) => number) => { const v = s.map(f).sort((x, y) => x - y); return v[Math.floor(v.length / 2)] ?? 0; };
    const a = profileCharacter('warrior', 'body', level, 'A'), d = profileCharacter('warrior', 'body', level, 'D');
    const ba = characterBonuses(a, 0), bd = characterBonuses(d, 0);
    out(`| ${level} | ${s.length} | ${fmt(med(m => m.hp!))} | ${med(m => m.defense!)} | ${fmt(med(m => (m.damageMin! + m.damageMax!) / 2))} | ${fmt(med(m => m.exp!))} | ${med(m => m.exp! / m.hp!).toFixed(2)} | ${a.attack + ba.attack} / ${d.attack + bd.attack} | ${a.defense + ba.defense} / ${d.defense + bd.defense} | ${fmt(a.maxHp + ba.maxHp)} / ${fmt(d.maxHp + bd.maxHp)} |`);
  }
  out();
}

if (want('systems')) {
  out('## Wkład systemów długoterminowych: profil D minus jeden system (zab./h, EXP/h)');
  out();
  const variants: { label: string; patch: (c: CharacterSave) => CharacterSave }[] = [
    { label: 'D (pełny)', patch: c => c },
    { label: 'bez Kamieni Duszy', patch: c => ({ ...c, equipment: Object.fromEntries(Object.entries(c.equipment ?? {}).map(([k, v]) => [k, v && { ...v, sockets: undefined, applies: v.applies.slice(0, v.applies.length - (v.sockets ?? []).reduce((s, st) => s + st.applies.length, 0)) }])) }) },
    { label: 'bez Smoczej Alchemii', patch: c => ({ ...c, alchemy: undefined }) },
    { label: 'bez Biologa', patch: c => ({ ...c, biologist: undefined }) },
    { label: 'bez chowańca', patch: c => ({ ...c, timedExpeditionBuffs: [], activeCompanionId: undefined }) },
    { label: 'bez mikstur PE', patch: c => ({ ...c, inventory: c.inventory.filter(e => e.id !== 'audit-mp') }) },
    { label: 'bez tarczy', patch: c => ({ ...c, equipment: { ...c.equipment, shield: null } }) }
  ];
  for (const [classId, spec] of [['warrior', 'body'], ['shaman', 'healer'], ['ninja', 'archer'], ['sura', 'black-magic']] as [CharacterSave['classId'], string][]) {
    out(`| ${spec} | ` + [75, 90, 105].map(l => `poz. ${l}: zab./h · EXP/h`).join(' | ') + ' |');
    out('|---|---|---|---|');
    for (const v of variants) {
      const cells = [75, 90, 105].map(level => {
        const base = v.patch(profileCharacter(classId, spec, level, 'D'));
        const bonuses = characterBonuses(base, 0);
        const c = { ...base, hp: base.maxHp + bonuses.maxHp, mp: Math.min(base.mp, base.maxMp + bonuses.maxMp) };
        const m = measure(c, 9000 + level);
        return m ? `${m.kills} · ${fmt(m.exp)}` : '—';
      });
      out(`| ${v.label} | ${cells.join(' | ')} |`);
    }
    out();
  }
}

if (want('bosses')) {
  out('## Bossowie: wynik walki profilu A–D z każdym bossem z kompletnymi danymi walki (wojownik body / szaman healer, poziom postaci = poziom bossa, min. 30)');
  out();
  const list = bosses.filter(b => b.level !== null).sort((a, b) => a.level! - b.level! || a.name.localeCompare(b.name));
  const tally: Record<string, Record<ProfileId, { won: number; lost: number; stalled: number }>> = {};
  for (const [classId, spec] of [['warrior', 'body'], ['shaman', 'healer']] as [CharacterSave['classId'], string][]) {
    tally[spec] = { A: { won: 0, lost: 0, stalled: 0 }, B: { won: 0, lost: 0, stalled: 0 }, C: { won: 0, lost: 0, stalled: 0 }, D: { won: 0, lost: 0, stalled: 0 } };
    for (const boss of list) for (const profile of PROFILE_IDS) {
      const level = Math.min(120, Math.max(30, boss.level!));
      const r = bossRun(profileCharacter(classId, spec, level, profile), boss, 11_000 + Number(boss.id));
      const t = tally[spec][profile];
      if (r.won) t.won++; else if (r.seconds >= 3600) t.stalled++; else t.lost++;
    }
  }
  out('| Spec | Profil | Wygrane | Porażki | Brak rozstrzygnięcia w 1 h | Bossów |');
  out('|---|---|---|---|---|---|');
  for (const spec of Object.keys(tally)) for (const p of PROFILE_IDS) { const t = tally[spec][p]; out(`| ${spec} | ${p} | ${t.won} | ${t.lost} | ${t.stalled} | ${list.length} |`); }
  out();
  out('Bossowie poziomu 75+ (wojownik body, profil D, poziom postaci = poziom bossa):');
  out();
  out('| Boss | Poz. | PŻ | Wynik | Czas (s) | Nagroda EXP | Yang |');
  out('|---|---|---|---|---|---|---|');
  for (const boss of list.filter(b => b.level! >= 75)) {
    const r = bossRun(profileCharacter('warrior', 'body', Math.min(120, boss.level!), 'D'), boss, 12_000 + Number(boss.id));
    out(`| ${boss.name} | ${boss.level} | ${fmt(boss.hp!)} | ${r.won ? 'wygrana' : r.seconds >= 3600 ? 'brak rozstrz.' : 'porażka'} | ${r.seconds} | ${fmt(boss.exp!)} | ${fmt(boss.yang!)} |`);
  }
  out();
}


if (want('tiers')) {
  out('## Czy wyższy poziom przedmiotów daje odczuwalną przewagę? (postać poz. 75, tylko wyposażenie, bez systemów)');
  out();
  out('| Spec | Przedmioty dla poz. | +0: atak · zab./h · EXP/h | +9: atak · zab./h · EXP/h |');
  out('|---|---|---|---|');
  for (const [classId, spec] of [['warrior', 'body'], ['shaman', 'healer'], ['ninja', 'archer']] as [CharacterSave['classId'], string][]) for (const gearLevel of [35, 45, 55, 65, 75]) {
    const cells = [0, 9].map(refine => {
      const c = buildCharacter(classId, spec, 75, { gearLevel, refine, stoneGrade: null, alchemyGrade: null, biologistUpTo: null, companion: null, potions: true });
      const m = measure(c, 13_000 + gearLevel);
      return `${c.attack + characterBonuses(c, 0).attack} · ${m?.kills ?? 0} · ${fmt(m?.exp ?? 0)}`;
    });
    out(`| ${spec} | ${gearLevel} | ${cells.join(' | ')} |`);
  }
  out();
}
