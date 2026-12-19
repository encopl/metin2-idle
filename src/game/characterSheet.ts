// Stage 13: karta postaci → Statystyki.
// Czysta warstwa prezentacji: zbiera wartości WYŁĄCZNIE z istniejących funkcji silnika (characterBonuses,
// equipmentBonuses, mobRaceDamageBonus, playerHitBaseDamage…). Nie wprowadza nowych formuł walki ani bonusów.
import type { BossElement, BossRaceBonus, CharacterSave, MobCombatTarget } from '../database/db';
import {
  characterBonuses, enemyFor, equipmentApplyResistance, equipmentBonuses, equippedApplyTotal, expDoubleChance,
  healSkillAmount, IDLE_BALANCE, killRecoveryPercents, metin2CombatChance, mobElementResistance, mobRaceDamageBonus,
  playerCriticalChance, playerHitBaseDamage, regenBonusPercent, stealPercents
} from '../engine/idle';
import { activeDragonSoulBonuses } from './alchemy';
import { skillAttributeDamageMultiplier, skillProgressFor, skillsForSpecialization, type ClassSkill } from './classSkills';
import { companionForId, effectiveCompanionId } from './companions';
import { STATUS_LIMIT, type StatusKey } from './status';

export type StatUnit = '' | '%';
export interface StatRow {
  id: string;
  label: string;
  /** Wartość końcowa (po wszystkich bonusach), w jednostce `unit`. */
  value: number;
  unit: StatUnit;
  /** Wkład założonego ekwipunku w tej samej jednostce; `undefined`, gdy silnik nie rozdziela źródeł. */
  gear?: number;
  hint?: string;
}
export interface StatGroup { id: string; title: string; note?: string; rows: StatRow[]; collapsible: boolean }

export const STATUS_KEYS: readonly StatusKey[] = ['vit', 'int', 'str', 'dex'];
export const STATUS_LABELS: Record<StatusKey, { short: string; name: string; detail: string }> = {
  vit: { short: 'VIT', name: 'Witalność', detail: '+40 PŻ za punkt; +3 obrony co 4 VIT; +1 obrony magicznej co 3 VIT.' },
  int: { short: 'INT', name: 'Inteligencja', detail: '+20 PE, +2 ataku magicznego i +1 obrony magicznej za punkt.' },
  str: { short: 'STR', name: 'Siła', detail: 'Wzmacnia atak zależnie od klasy.' },
  dex: { short: 'DEX', name: 'Zręczność', detail: 'Wzmacnia atak zależnie od klasy oraz uniki: 1/2 pkt do 20, 1/3 do 50, potem 1/4.' }
};
const STATUS_APPLY: Record<StatusKey, string> = { vit: 'CON', int: 'INT', str: 'STR', dex: 'DEX' };

const RACE_ROWS: readonly { race: BossRaceBonus; label: string }[] = [
  { race: 'APPLY_ATTBONUS_ORC', label: 'Silny przeciwko Orkom' },
  { race: 'APPLY_ATTBONUS_DEVIL', label: 'Silny przeciwko Diabłom' },
  { race: 'APPLY_ATTBONUS_ANIMAL', label: 'Silny przeciwko Zwierzętom' },
  { race: 'APPLY_ATTBONUS_MILGYO', label: 'Silny przeciwko Mistykom' },
  { race: 'APPLY_ATTBONUS_UNDEAD', label: 'Silny przeciwko Nieumarłym' },
  { race: 'APPLY_ATTBONUS_INSECT', label: 'Silny przeciwko Insektom' },
  { race: 'APPLY_ATTBONUS_DESERT', label: 'Silny przeciwko Potworom Pustyni' },
  { race: 'APPLY_ATTBONUS_HUMAN', label: 'Silny przeciwko Ludziom' },
  { race: 'APPLY_ATTBONUS_MONSTER', label: 'Silny przeciwko Potworom' }
];
const ELEMENT_ROWS: readonly { element: Exclude<BossElement, 'neutral'>; label: string; apply: string }[] = [
  { element: 'fire', label: 'Odporność na ogień', apply: 'RESIST_FIRE' },
  { element: 'wind', label: 'Odporność na wiatr', apply: 'RESIST_WIND' },
  { element: 'lightning', label: 'Odporność na błyskawice', apply: 'RESIST_ELEC' },
  { element: 'ice', label: 'Odporność na lód', apply: 'RESIST_ICE' },
  { element: 'earth', label: 'Odporność na ziemię', apply: 'RESIST_EARTH' },
  { element: 'dark', label: 'Odporność na ciemność', apply: 'RESIST_DARK' }
];

const pct1 = (value: number) => Math.round(value * 10) / 10;

/** Atrybuty: punkty rozdane + bonusy z ekwipunku i Smoczej Alchemii (tak liczy je silnik). */
export function attributeBreakdown(c: CharacterSave, at = Date.now()): { key: StatusKey; base: number; gear: number; alchemy: number; total: number }[] {
  const alchemy = activeDragonSoulBonuses(c.alchemy, c.inventory, at);
  return STATUS_KEYS.map(key => {
    const base = c.status[key];
    const gear = equippedApplyTotal(c, STATUS_APPLY[key], at);
    const fromAlchemy = Math.max(0, alchemy[key] ?? 0);
    return { key, base, gear, alchemy: fromAlchemy, total: base + gear + fromAlchemy };
  });
}

export interface StatusAllocationState { points: number; canAllocate: boolean; reason: string }
/** Rozdawanie punktów: silnik pozwala zawsze (także w walce), o ile są wolne punkty i atrybut < limitu. */
export function statusAllocationState(c: CharacterSave): StatusAllocationState {
  const points = Number.isSafeInteger(c.statusPoints) ? Math.max(0, c.statusPoints) : 0;
  const allCapped = STATUS_KEYS.every(key => c.status[key] >= STATUS_LIMIT);
  if (points <= 0) return { points, canAllocate: false, reason: 'Brak wolnych punktów — kolejne co poziom.' };
  if (allCapped) return { points, canAllocate: false, reason: `Wszystkie atrybuty osiągnęły limit ${STATUS_LIMIT}.` };
  return { points, canAllocate: true, reason: 'Możesz rozdać punkty — działa także w trakcie walki.' };
}

/** Pełny arkusz statystyk pochodnych, pogrupowany jak w klasycznym oknie postaci. */
export function buildDerivedStats(c: CharacterSave, at = Date.now()): StatGroup[] {
  const total = characterBonuses(c, at);
  const gear = equipmentBonuses(c, at);
  const attrs = attributeBreakdown(c, at);
  const attackEvery = IDLE_BALANCE.playerAttackEvery / Math.max(0.01, (100 + total.attackSpeedPercent) / 100);
  const steal = stealPercents(c, at);
  const recovery = killRecoveryPercents(c, at);
  const baseCrit = playerCriticalChance({ criticalChance: 0 }, null) * 100;

  const combat: StatRow[] = [
    { id: 'attack', label: 'Wartość ataku', value: c.attack + total.attack, unit: '', gear: gear.attack },
    { id: 'magicAttack', label: 'Atak magiczny', value: c.magicAttack + total.magicAttack, unit: '', gear: gear.magicAttack },
    { id: 'defense', label: 'Obrona', value: c.defense + total.defense, unit: '', gear: gear.defense },
    { id: 'magicDefense', label: 'Obrona magiczna', value: c.magicDefense + total.magicDefense, unit: '', gear: gear.magicDefense },
    { id: 'normalHit', label: 'Obrażenia zwykłych ciosów', value: total.normalHitDamageBonusPercent, unit: '%', gear: equippedApplyTotal(c, 'NORMAL_HIT_DAMAGE_BONUS', at) },
    { id: 'skillDamage', label: 'Obrażenia umiejętności', value: total.skillDamageBonusPercent, unit: '%', gear: equippedApplyTotal(c, 'SKILL_DAMAGE_BONUS', at) },
    { id: 'critical', label: 'Szansa na trafienie krytyczne', value: pct1(playerCriticalChance(total, null) * 100), unit: '%', gear: pct1(metin2CombatChance(gear.criticalChance)),
      hint: `${pct1(baseCrit)}% bazowo + 0,2 pp za każdy punkt użytej umiejętności` },
    { id: 'penetrate', label: 'Szansa na przeszywające uderzenie', value: pct1(metin2CombatChance(total.penetrateChance)), unit: '%', gear: pct1(metin2CombatChance(gear.penetrateChance)), hint: 'Ignoruje obronę celu (ciosy fizyczne)' },
    { id: 'block', label: 'Blok', value: Math.min(100, total.blockChance), unit: '%', gear: gear.blockChance, hint: 'Ataki wręcz' },
    { id: 'dodge', label: 'Unik', value: Math.min(100, total.dodge), unit: '%', gear: gear.dodge, hint: 'Ataki dystansowe' },
    { id: 'stun', label: 'Szansa na ogłuszenie', value: total.stunChance, unit: '%', gear: gear.stunChance }
  ];
  const speed: StatRow[] = [
    { id: 'attackSpeed', label: 'Szybkość ataku', value: total.attackSpeedPercent, unit: '%', gear: gear.attackSpeedPercent, hint: `Cios co ${pct1(attackEvery).toLocaleString('pl-PL')} s` },
    { id: 'moveSpeed', label: 'Szybkość ruchu', value: total.moveSpeedPercent, unit: '%', gear: 0, hint: 'Premia Biologa' }
  ];
  const attributes: StatRow[] = [
    ...attrs.map(row => ({ id: `attr-${row.key}`, label: STATUS_LABELS[row.key].name, value: row.total, unit: '' as StatUnit, gear: row.gear,
      hint: row.alchemy ? `${row.base} rozdane + ${row.gear} ekwipunek + ${row.alchemy} alchemia` : `${row.base} rozdane + ${row.gear} ekwipunek` })),
    { id: 'maxHp', label: 'PŻ', value: Math.max(1, c.maxHp + total.maxHp), unit: '', gear: gear.maxHp },
    { id: 'maxMp', label: 'PE (mana)', value: Math.max(1, c.maxMp + total.maxMp), unit: '', gear: gear.maxMp }
  ];
  const strong: StatRow[] = RACE_ROWS.map(row => ({
    id: row.race, label: row.label, value: mobRaceDamageBonus(c, { raceBonus: row.race }, at), unit: '%' as StatUnit,
    gear: Math.min(100, equippedApplyTotal(c, row.race, at) + (row.race === 'APPLY_ATTBONUS_MONSTER' ? 0 : equippedApplyTotal(c, 'ATTBONUS_MONSTER', at)))
  }));
  const resist: StatRow[] = [
    ...ELEMENT_ROWS.map(row => ({ id: row.element, label: row.label, value: mobElementResistance(c, { element: row.element }), unit: '%' as StatUnit, gear: equippedApplyTotal(c, row.apply, at) })),
    { id: 'resistMagic', label: 'Odporność na magię', value: equipmentApplyResistance(c, 'APPLY_RESIST_MAGIC'), unit: '%', gear: equipmentApplyResistance(c, 'APPLY_RESIST_MAGIC') },
    { id: 'resistBow', label: 'Odporność na strzały', value: equipmentApplyResistance(c, 'APPLY_RESIST_BOW'), unit: '%', gear: equipmentApplyResistance(c, 'APPLY_RESIST_BOW') },
    { id: 'poisonReduce', label: 'Odporność na truciznę', value: equipmentApplyResistance(c, 'APPLY_POISON_REDUCE'), unit: '%', gear: equipmentApplyResistance(c, 'APPLY_POISON_REDUCE') },
    { id: 'resistCritical', label: 'Odporność na krytyki', value: total.resistCriticalChance, unit: '%', gear: 0 },
    { id: 'resistPenetrate', label: 'Blok przeszycia', value: total.resistPenetrateChance, unit: '%', gear: 0 },
    { id: 'monsterReduction', label: 'Redukcja obrażeń od potworów', value: total.monsterDamageReductionPercent, unit: '%', gear: 0 },
    { id: 'normalHitDefend', label: 'Obrona przed zwykłymi ciosami', value: total.normalHitDefendBonusPercent, unit: '%', gear: equippedApplyTotal(c, 'NORMAL_HIT_DEFEND_BONUS', at) },
    { id: 'reflect', label: 'Odbicie ciosów wręcz', value: total.reflectMeleePercent, unit: '%', gear: 0 }
  ];
  const other: StatRow[] = [
    { id: 'stealHp', label: 'Absorpcja PŻ', value: steal.hp, unit: '%', gear: Math.min(50, equippedApplyTotal(c, 'STEAL_HP', at)), hint: '10% szansy przy ciosie' },
    { id: 'stealMp', label: 'Absorpcja PE', value: steal.mp, unit: '%', gear: Math.min(50, equippedApplyTotal(c, 'STEAL_SP', at)), hint: '10% szansy przy ciosie' },
    { id: 'killHp', label: 'PŻ po zabiciu', value: recovery.hp, unit: '%', gear: equippedApplyTotal(c, 'KILL_HP_RECOVER', at), hint: '10% szansy' },
    { id: 'killMp', label: 'PE po zabiciu', value: recovery.mp, unit: '%', gear: equippedApplyTotal(c, 'KILL_SP_RECOVER', at), hint: '10% szansy' },
    { id: 'expDouble', label: 'Szansa na podwójne EXP', value: expDoubleChance(c, at), unit: '%', gear: Math.min(100, equippedApplyTotal(c, 'EXP_DOUBLE_BONUS', at)) },
    { id: 'hpRegen', label: 'Regeneracja PŻ', value: regenBonusPercent(c, 'HP_REGEN', at), unit: '%', gear: equippedApplyTotal(c, 'HP_REGEN', at) },
    { id: 'mpRegen', label: 'Regeneracja PE', value: regenBonusPercent(c, 'SP_REGEN', at), unit: '%', gear: equippedApplyTotal(c, 'SP_REGEN', at) }
  ];
  return [
    { id: 'combat', title: 'Obrażenia i obrona', rows: combat, collapsible: false },
    { id: 'speed', title: 'Szybkości', rows: speed, collapsible: false },
    { id: 'attributes', title: 'Atrybuty', note: 'Suma punktów rozdanych oraz bonusów z ekwipunku i Smoczej Alchemii.', rows: attributes, collapsible: false },
    { id: 'strong', title: 'Silny przeciwko', note: 'Bonusy sumują się z premią „przeciwko potworom” (chowaniec, Biolog, alchemia); limit 100%.', rows: strong, collapsible: true },
    { id: 'resist', title: 'Odporności i obrona specjalna', rows: resist, collapsible: true },
    { id: 'other', title: 'Pozostałe', rows: other, collapsible: true }
  ];
}

/** Profil celu do podglądu: aktualny cel polowania lub konstrukt treningowy — ten sam co w `simulate`. */
export function previewTarget(c: CharacterSave): { name: string; defense: number; magicResistance: number; target: MobCombatTarget | null } {
  const enemy = enemyFor(c.level, c.targetMob);
  return { name: enemy.name, defense: enemy.defense, magicResistance: enemy.magicResistance ?? 0, target: c.targetMob ?? null };
}

export interface SkillHitEstimate {
  skill: ClassSkill;
  unlocked: boolean;
  level: number;
  /** Cios bez krytyka (i bez przeszycia). */
  normal: number;
  /** Cios z krytykiem (×2, jak w walce). */
  critical: number;
  /** Cios przeszywający bez krytyka (tylko fizyczne, gdy jest szansa na przeszycie). */
  penetrating: number | null;
  criticalChance: number;
}

function hitFor(c: CharacterSave, skill: ClassSkill | null, at: number, penetrates = false): number {
  const gear = characterBonuses(c, at);
  const target = previewTarget(c);
  const progress = skill ? skillProgressFor(c, skill) : null;
  const base = playerHitBaseDamage({ c, gear, skill, skillProgress: progress, enemy: target, target: target.target, penetrates });
  const race = mobRaceDamageBonus(c, target.target ?? { raceBonus: null }, at);
  return Math.floor(base * (1 + race / 100));
}

/** Szacowany cios zwykłego ataku i każdej umiejętności ofensywnej — wzory z `simulate` (zwykłe polowanie). */
export function estimateHits(c: CharacterSave, at = Date.now()): { autoAttack: { normal: number; critical: number; penetrating: number | null; criticalChance: number }; skills: SkillHitEstimate[] } {
  const gear = characterBonuses(c, at);
  const penetrateChance = metin2CombatChance(gear.penetrateChance);
  const autoNormal = hitFor(c, null, at);
  const skills = skillsForSpecialization(c.specializationId).filter(skill => skill.role === 'attack').map(skill => {
    const progress = skillProgressFor(c, skill);
    const level = progress.basicPoints + progress.bookSuccesses + progress.stoneSuccesses;
    const normal = hitFor(c, skill, at);
    return {
      skill, unlocked: progress.basicPoints > 0, level, normal, critical: Math.floor(normal * 2),
      penetrating: skill.damageType === 'physical' && penetrateChance > 0 ? hitFor(c, skill, at, true) : null,
      criticalChance: playerCriticalChance(gear, progress)
    };
  });
  return {
    autoAttack: { normal: autoNormal, critical: Math.floor(autoNormal * 2), penetrating: penetrateChance > 0 ? hitFor(c, null, at, true) : null, criticalChance: playerCriticalChance(gear, null) },
    skills
  };
}

export interface SkillScaling {
  skill: ClassSkill;
  kind: 'damage' | 'heal' | 'none';
  current: number;
  /** Zmiana głównego efektu za +1 punkt danego atrybutu (tylko niezerowe). */
  perPoint: Partial<Record<StatusKey, number>>;
  note: string;
}

function mainEffect(c: CharacterSave, skill: ClassSkill, at: number): number {
  if (skill.role === 'attack') return hitFor(c, skill, at);
  if (skill.role === 'heal') return healSkillAmount(c.magicAttack + characterBonuses(c, at).magicAttack, skillProgressFor(c, skill).basicPoints);
  return 0;
}

/** Wpływ kolejnego punktu atrybutu na każdą umiejętność ścieżki: różnica wyliczona tym samym silnikiem (+1 punkt, reszta bez zmian). */
export function skillAttributeScaling(c: CharacterSave, at = Date.now()): SkillScaling[] {
  return skillsForSpecialization(c.specializationId).map(skill => {
    if (skill.role === 'passive') {
      return { skill, kind: 'none' as const, current: 0, perPoint: {}, note: 'Premia pasywna — skaluje się z punktami umiejętności, nie z atrybutami.' };
    }
    const current = mainEffect(c, skill, at);
    const perPoint: Partial<Record<StatusKey, number>> = {};
    for (const key of STATUS_KEYS) {
      if (c.status[key] >= STATUS_LIMIT) continue;
      const next = mainEffect({ ...c, status: { ...c.status, [key]: c.status[key] + 1 } }, skill, at);
      const delta = Math.round((next - current) * 10) / 10;
      if (delta !== 0) perPoint[key] = delta;
    }
    const unlocked = skillProgressFor(c, skill).basicPoints > 0;
    return {
      skill, kind: skill.role === 'heal' ? 'heal' as const : 'damage' as const, current, perPoint,
      note: unlocked ? '' : 'Nieodblokowana — skalowanie pojawi się po pierwszym punkcie umiejętności.'
    };
  });
}

/** Mnożnik obrażeń umiejętności z głównego atrybutu klasy (do opisu). */
export function skillAttributeMultiplierPercent(c: CharacterSave): number {
  return Math.round((skillAttributeDamageMultiplier(c) - 1) * 1000) / 10;
}

export interface TimedBonusRow { id: string; art: { kind: 'pet'; name: string } | { kind: 'item'; vnum: number }; name: string; description: string; source: string; expiresAt: number; active: boolean }

/** Aktywne bonusy czasowe: wzmocnienia z wypraw, chowańce i założone przedmioty z limitem czasu. */
export function activeTimedBonuses(c: CharacterSave, now = Date.now()): TimedBonusRow[] {
  const rows: TimedBonusRow[] = [];
  const activeCompanion = effectiveCompanionId(c, now);
  for (const buff of c.timedExpeditionBuffs ?? []) {
    if (!Number.isFinite(buff.expiresAt) || buff.expiresAt <= now) continue;
    const companion = companionForId(buff.id);
    if (companion) {
      rows.push({ id: buff.id, art: { kind: 'pet', name: companion.name }, name: companion.name, description: companion.description,
        source: activeCompanion === buff.id ? 'Chowaniec · aktywny' : 'Chowaniec · nieaktywny (działa jeden naraz)', expiresAt: buff.expiresAt, active: activeCompanion === buff.id });
    } else {
      const parts = [buff.maxHp > 0 ? `+${buff.maxHp.toLocaleString('pl-PL')} maks. PŻ` : '', buff.monsterDamagePercent > 0 ? `+${buff.monsterDamagePercent}% obrażeń przeciwko potworom` : ''].filter(Boolean);
      rows.push({ id: buff.id, art: { kind: 'item', vnum: 25040 }, name: buff.name, description: parts.join(' · ') || 'Wzmocnienie czasowe', source: 'Nagroda z wyprawy', expiresAt: buff.expiresAt, active: true });
    }
  }
  for (const item of Object.values(c.equipment ?? {})) {
    if (!item || item.expiresAt === undefined || !Number.isFinite(item.expiresAt) || item.expiresAt <= now) continue;
    rows.push({ id: `item-${item.slot}-${item.vnum}`, art: { kind: 'item', vnum: item.vnum }, name: item.name, description: `${item.applies.length} bonus(y) przedmiotu`, source: 'Założony przedmiot czasowy', expiresAt: item.expiresAt, active: true });
  }
  return rows.sort((a, b) => a.expiresAt - b.expiresAt);
}
