/**
 * Warianty do decyzji właściciela (narzędzie dokumentacyjne, nie część buildu; silnik gry NIE jest zmieniany).
 * Uruchomienie: `npx tsx scripts/endgame-variants.ts`
 *
 * P1 — atak magiczny broni: item_proto ma dla broni values[1..2] (atak magiczny min/maks), a silnik liczy tylko
 *      values[3..4] (atak fizyczny) + values[5] (premia ulepszenia). Wariant dolicza floor((v1+v2)/2) + v5 do ataku
 *      magicznego. Wstrzyknięcie: dodatkowy bonus MAGIC_ATT_GRADE na założonym Smoczym Diamencie (kanał, który silnik
 *      już sumuje do ataku magicznego). Legendarne kamienie (D) mają zawsze kanoniczny zestaw bonusów, więc P1 mierzony
 *      jest w profilu C (alchemia „Rzadka”). Skrypt sprawdza, że wstrzyknięcie faktycznie podnosi atak magiczny.
 * P2 — szybkość ataku z przedmiotów: APPLY_ATT_SPEED (wszystkie bronie i bransolety, 1 535 rekordów) jest ignorowany.
 *      Wariant dolicza sumę APPLY_ATT_SPEED założonych przedmiotów do szybkości ataku. Wstrzyknięcie: premia
 *      `attackSpeedPercent` Biologa (kanał, który silnik już stosuje w polowaniu i z bossami).
 */
import type { CharacterSave } from '../src/database/db';
import { classes } from '../src/game/classes';
import { emptyBiologistSave } from '../src/game/biologist';
import { characterBonuses } from '../src/engine/idle';
import { measure, profileCharacter, type ProfileId } from './endgame-audit-lib';

const SPECS = classes.flatMap(k => k.specs.map(s => ({ classId: k.id as CharacterSave['classId'], spec: s.id as string })));
const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL');

export function weaponMagicAttack(c: CharacterSave): number {
  const w = c.equipment?.weapon;
  if (!w) return 0;
  return Math.floor(((w.values[1] ?? 0) + (w.values[2] ?? 0)) / 2) + Math.max(0, w.values[5] ?? 0);
}
export function itemAttackSpeed(c: CharacterSave): number {
  return Object.values(c.equipment ?? {}).reduce((sum, item) => sum + (item?.applies ?? []).filter(a => a.type === 'APPLY_ATT_SPEED').reduce((s, a) => s + a.value, 0), 0);
}
function withMagic(c: CharacterSave): CharacterSave {
  const id = c.alchemy?.equippedStoneIds.diamond;
  if (!id) return c;
  const extra = weaponMagicAttack(c);
  const next = { ...c, inventory: c.inventory.map(e => e.id === id ? { ...e, dragonSoulAdditionalApplies: [...(e.dragonSoulAdditionalApplies ?? []), { type: 'MAGIC_ATT_GRADE', value: extra }] } : e) };
  if (characterBonuses(next, 0).magicAttack - characterBonuses(c, 0).magicAttack !== extra) throw new Error('P1: wstrzyknięcie ataku magicznego nie zadziałało');
  return next;
}
function withSpeed(c: CharacterSave): CharacterSave {
  const bio = c.biologist ?? emptyBiologistSave();
  return { ...c, biologist: { ...bio, permanentBonus: { ...bio.permanentBonus, attackSpeedPercent: (bio.permanentBonus.attackSpeedPercent ?? 0) + itemAttackSpeed(c) } } };
}

console.log('## Warianty P1 (atak magiczny broni) i P2 (szybkość ataku z przedmiotów) — zab./h · EXP/h, 1 h na najlepszym celu');
console.log();
console.log('| Spec | Poz. | Profil | Obecnie | P1: +atak mag. broni | P2: +szybkość ataku | Atak mag. broni | Szybkość z przedm. |');
console.log('|---|---|---|---|---|---|---|---|');
for (const { classId, spec } of SPECS) for (const level of [50, 75, 90, 105]) for (const profile of ['B', 'C', 'D'] as ProfileId[]) {
  const c = profileCharacter(classId, spec, level, profile);
  const base = measure(c, 31_000 + level);
  const p1 = profile === 'C' ? measure(withMagic(c), 31_000 + level) : null;
  const p2 = measure(withSpeed(c), 31_000 + level);
  const cell = (m: ReturnType<typeof measure>) => m ? `${m.kills} · ${fmt(m.exp)}` : '—';
  console.log(`| ${spec} | ${level} | ${profile} | ${cell(base)} | ${p1 ? cell(p1) : '—'} | ${cell(p2)} | ${weaponMagicAttack(c)} | +${itemAttackSpeed(c)}% |`);
}
