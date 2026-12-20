import type { BattleEvent, CharacterSave, HuntGroupMemberSave, HuntGroupSave, SkillProgressSave, EquippedItem, ExpeditionSave, InventoryEntry, MobCombatTarget, MobDropEntry, MobDropGroup } from '../database/db';
import { specializationBonuses } from '../game/specializationRules';
import { dragonSoulStoneForVnum } from '../game/dragonSoulAlchemy';
import { recordHuntQuestKill } from '../game/huntQuests';
import { recordCampaignKill } from '../game/campaign';
import { recordStoryQuestKill, STORY_QUESTS } from '../game/storyQuests';
import { rollBiologistQuestDrops, rollSoulStoneDrop } from '../game/questItemDrops';
import { recordSideQuestKill } from '../game/sideQuests';
import { evaluateAchievements } from '../game/achievements';
import { recordMobKill } from '../game/discovery';
import { skillAttributeDamageMultiplier, skillDamageRatio, skillForSpecialization, skillsForSpecialization, skillProgressFor } from '../game/classSkills';
import { statusBonuses, statusPointsForLevel } from '../game/status';
import { isMetinStoneName, rollRefineScrollDrop } from '../game/refineScrollDrops';
import { isAvailableItemData } from '../game/itemRules';
import { isEquippedItemExpired, removeExpiredEquipment } from '../game/timedCostumes';
import { rollDemonMemorialDrop } from '../game/specialMaterialDrops';
import { addInventoryUnitSafely } from '../game/inventory';
import { expNeededForLevel, expRewardText, isAtLevelCap, MAX_CHARACTER_LEVEL } from '../game/expCurve';
import { isMobNameUsable } from '../game/mobNames';
import { drinkHpPotion, drinkMpPotion, refillHpFromZero } from '../game/potions';
import { recordLoot, recordSessionKill, recordSessionPotion } from '../game/lootSession';
import { mapGrantsRewardsDespiteLevelGap } from '../game/huntMaps';
export { isMobNameUsable };
import { effectiveCompanionId, isTimedBuffEffective, rollCompanion, PET_CHEST_TOTAL_DROP_CHANCE } from '../game/companions';
import { activeDragonSoulBonuses, autoConvertDragonSoulFragments, DRAGON_SOUL_FRAGMENT_DROP_CHANCE, DRAGON_SOUL_FRAGMENT_VNUM, RAW_COR_DRACONIS_VNUM, type AlchemySave } from '../game/alchemy';

// To są jawnie oznaczone parametry autorskiego balansu Idle, a nie statystyki z Wiki Metin2.
export const IDLE_BALANCE = { offlineCapSeconds: 8 * 60 * 60, playerAttackEvery: 2, enemyAttackEvery: 3, respawnSeconds: 5, skillEvery: 12, mpRegenEvery: 5, mpPerLevel: 5, hpRegenEvery: 10, hpRegenPercent: 1 } as const;

export function elapsedSimulationSeconds(lastSimulatedAt: number, now = Date.now()): number {
  if (!Number.isFinite(lastSimulatedAt) || !Number.isFinite(now)) return 0;
  return Math.min(IDLE_BALANCE.offlineCapSeconds, Math.max(0, Math.floor((now - lastSimulatedAt) / 1000)));
}
/**
 * Nowy znacznik symulacji po rozliczeniu `simulatedSeconds` pełnych sekund.
 * Zachowuje niepełną sekundę (np. 1,6 s między tickami Safari → 1 s teraz, 0,6 s w kolejnym ticku),
 * zamiast ją gubić. Przy limicie offline lub nieciągłym znaczniku przeskakuje do `now`.
 */
export function nextSimulationWatermark(previous: number, simulatedSeconds: number, now: number): number {
  const seconds = Number.isSafeInteger(simulatedSeconds) && simulatedSeconds >= 0 ? simulatedSeconds : 0;
  const advanced = previous + seconds * 1000;
  if (Number.isSafeInteger(previous) && Number.isSafeInteger(advanced) && Number.isFinite(now) && advanced <= now && now - advanced < 1000) return advanced;
  return now;
}

/** Autorski balans Idle (decyzja właściciela 18.12.2026): od tej różnicy poziomów zwykły potwór nie daje EXP ani dropu. */
export const OVERLEVEL_NO_REWARD_GAP = 20;
/** Stage 14 (decyzja właściciela 19.12.2026): w walce zawsze 3 przeciwników z 1–3 wybranych rodzajów. */
export const HUNT_GROUP_SIZE = 3;
export const HUNT_GROUP_MAX_KINDS = 3;
/** Przerwa (s) po pokonaniu całej grupy, zanim wróci (decyzja właściciela 19.12.2026: 1 s). */
export const HUNT_GROUP_RESPAWN_SECONDS = 1;

/** Rozkład 3 miejsc w grupie na wybrane rodzaje: 1 → A,A,A · 2 → A,A,B · 3 → A,B,C. */
export function huntGroupSlots(kinds: number): number[] {
  const k = Math.max(1, Math.min(HUNT_GROUP_MAX_KINDS, Math.floor(kinds) || 1));
  return Array.from({ length: HUNT_GROUP_SIZE }, (_, index) => Math.floor(index * k / HUNT_GROUP_SIZE));
}

/** Nowa grupa: pierwszy przeciwnik staje się aktywnym celem (`targetMob`), pozostali czekają w `members` z pełnymi PŻ. */
export function createHuntGroup(targets: readonly MobCombatTarget[]): { targetMob: MobCombatTarget; huntGroup: HuntGroupSave } | null {
  const unique = targets.filter((target, index) => targets.findIndex(row => row.id === target.id) === index).slice(0, HUNT_GROUP_MAX_KINDS);
  if (!unique.length) return null;
  const slots = huntGroupSlots(unique.length);
  return {
    targetMob: unique[slots[0]],
    huntGroup: { targets: unique, members: slots.slice(1).map(slot => ({ targetId: unique[slot].id, hp: unique[slot].hp, enemyClock: 0 })), respawn: 0 }
  };
}

/** Umiejętność obszarowa wg opisu z Wiki („Atak obszarowy”, „obszarowe uderzenie”…) trafia całą grupę. */
export function isAreaSkill(skill: Pick<CombatSkill, 'role' | 'effect' | 'name'> | null | undefined): boolean {
  return !!skill && skill.role === 'attack' && /obszar/i.test(`${skill.name} ${skill.effect}`);
}
export const MOB_MAX_ELEMENTAL_RESISTANCE = 75;
export const MOB_MAX_RACE_DAMAGE_BONUS = 100;
export const POISON_LEVEL_ADJUST = [100, 90, 80, 70, 50, 30, 10, 5, 0] as const;

// Metin2 source converts the raw APPLY_CRITICAL_PCT / APPLY_PENETRATE_PCT
// point value into an effective chance before rolling.
export function metin2CombatChance(rawPoints: number): number {
  const points = Number.isFinite(rawPoints) ? Math.max(0, rawPoints) : 0;
  return Math.max(0, Math.min(100, points >= 10 ? 5 + Math.floor((points - 10) / 4) : Math.floor(points / 2)));
}

export function combatChanceAfterResistance(rawPoints: number, resistancePoints: number): number {
  const baseChance = metin2CombatChance(rawPoints);
  const resistance = Number.isFinite(resistancePoints) ? Math.max(0, resistancePoints) : 0;
  // Idle balance: RESIST_CRITICAL / RESIST_PENETRATE subtract effective chance points.
  return Math.max(0, Math.min(100, baseChance - resistance));
}

const MOB_RACE_FLAGS: Record<string, NonNullable<MobCombatTarget['raceBonus']>> = {
  ANIMAL: 'APPLY_ATTBONUS_ANIMAL',
  HUMAN: 'APPLY_ATTBONUS_HUMAN',
  UNDEAD: 'APPLY_ATTBONUS_UNDEAD',
  DESERT: 'APPLY_ATTBONUS_DESERT',
  MILGYO: 'APPLY_ATTBONUS_MILGYO',
  INSECT: 'APPLY_ATTBONUS_INSECT',
  ORC: 'APPLY_ATTBONUS_ORC',
  DEVIL: 'APPLY_ATTBONUS_DEVIL'
};

const MOB_ELEMENT_FLAGS: Record<string, NonNullable<MobCombatTarget['element']>> = {
  ATT_FIRE: 'fire',
  ATT_FIREE: 'fire', // literówka występująca w zaimportowanym mob_proto
  FIRE: 'fire',
  ATT_WIND: 'wind',
  ATT_ELEC: 'lightning',
  ATT_ICE: 'ice',
  ATT_EARTH: 'earth',
  ATT_DARK: 'dark'
};

export type MobProtoHydrationData = {
  id: number; name: string | null; type?: string; raceFlags?: string | null; level: number | null;
  hp: number | null; damageMin: number | null; damageMax: number | null; defense: number | null;
  exp: number | null; goldMin: number | null; goldMax: number | null; regenCycle: number | null; regenPercent: number | null;
  battleType?: string; resistances?: Record<string, number | null>;
  enchant?: MobCombatTarget['enchant']; drops?: MobDropGroup[];
};

/** Refreshes a persisted hunting target from the current mob_proto without resetting combat progress. */
export function hydrateMobCombatTarget(target: MobCombatTarget, source: MobProtoHydrationData): MobCombatTarget {
  if (target.id !== source.id) return target;
  const classification = classifyMobRaceFlags(source.raceFlags, source.type);
  return {
    ...target,
    name: source.name ?? target.name,
    mobType: source.type ?? target.mobType,
    level: source.level ?? target.level,
    hp: source.hp ?? target.hp,
    damageMin: source.damageMin ?? target.damageMin,
    damageMax: source.damageMax ?? target.damageMax,
    defense: source.defense ?? target.defense,
    exp: source.exp ?? target.exp,
    goldMin: source.goldMin ?? target.goldMin,
    goldMax: source.goldMax ?? target.goldMax,
    regenCycle: source.regenCycle ?? undefined,
    regenPercent: source.regenPercent ?? undefined,
    battleType: source.battleType ?? target.battleType ?? 'MELEE',
    raceBonus: classification.raceBonus ?? target.raceBonus ?? null,
    element: classification.element ?? target.element ?? 'neutral',
    resistances: source.resistances ?? target.resistances,
    enchant: source.enchant ?? null,
    drops: source.drops ?? target.drops ?? []
  };
}

export function classifyMobRaceFlags(raceFlags: string | null | undefined, mobType = 'MONSTER'): Pick<MobCombatTarget, 'raceBonus' | 'element'> {
  const flags = (raceFlags ?? '').split(',').map(flag => flag.trim().toUpperCase()).filter(Boolean);
  const raceBonus = flags.map(flag => MOB_RACE_FLAGS[flag]).find(Boolean)
    ?? (mobType.toUpperCase() === 'MONSTER' ? 'APPLY_ATTBONUS_MONSTER' : null);
  const element = flags.map(flag => MOB_ELEMENT_FLAGS[flag]).find(Boolean) ?? 'neutral';
  return { raceBonus, element };
}

const MOB_ELEMENT_RESIST_APPLY: Partial<Record<NonNullable<MobCombatTarget['element']>, string>> = {
  fire: 'APPLY_RESIST_FIRE',
  wind: 'APPLY_RESIST_WIND',
  lightning: 'APPLY_RESIST_ELEC',
  ice: 'APPLY_RESIST_ICE',
  earth: 'APPLY_RESIST_EARTH',
  dark: 'APPLY_RESIST_DARK'
};

/**
 * Wspólne premie „obrażenia przeciw potworom” spoza ekwipunku: aktywne bonusy czasowe (jeden chowaniec — L4),
 * Biolog 8 (L5) i Smoczy Szafir ATTBONUS_MONSTER (L3).
 */
export function pveMonsterDamageBonus(c: CharacterSave, at = Date.now()): number {
  const timed = (c.timedExpeditionBuffs ?? []).filter(buff => Number.isFinite(buff.monsterDamagePercent) && isTimedBuffEffective(c, buff, at)).reduce((sum, buff) => sum + Math.max(0, buff.monsterDamagePercent), 0);
  const biologist = Math.max(0, c.biologist?.permanentBonus.monsterDamageBonusPercent ?? 0);
  const alchemy = Math.max(0, activeDragonSoulBonuses(c.alchemy, c.inventory).additionalApplies.ATTBONUS_MONSTER ?? 0);
  return timed + (Number.isFinite(biologist) ? biologist : 0) + (Number.isFinite(alchemy) ? alchemy : 0);
}

/** Założone przedmioty, które nie wygasły w chwili `at` (wspólne źródło dla wszystkich sum bonusów z ekwipunku). */
export function activeEquippedItems(c: Pick<CharacterSave, 'equipment'>, at = Date.now()): EquippedItem[] {
  return Object.values(c.equipment ?? {}).filter((item): item is EquippedItem => !!item && !isEquippedItemExpired(item, at));
}

export function mobRaceDamageBonus(c: CharacterSave, target: Pick<MobCombatTarget, 'raceBonus'>, at = Date.now()): number {
  const total = target.raceBonus ? activeEquippedItems(c, at).reduce((sum, item) =>
    sum + (item?.applies ?? []).reduce((value, apply) =>
      value + ((apply.type === target.raceBonus || apply.type === 'APPLY_ATTBONUS_MONSTER') && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0) : 0;
  return Math.max(0, Math.min(MOB_MAX_RACE_DAMAGE_BONUS, total + pveMonsterDamageBonus(c, at)));
}

export function mobElementResistance(c: CharacterSave, target: Pick<MobCombatTarget, 'element'>): number {
  const applyType = target.element ? MOB_ELEMENT_RESIST_APPLY[target.element] : undefined;
  if (!applyType) return 0;
  const equipmentTotal = Object.values(c.equipment ?? {}).reduce((sum, item) =>
    sum + (item?.applies ?? []).reduce((value, apply) =>
      value + (apply.type === applyType && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0);
  const alchemyTotal = (activeDragonSoulBonuses(c.alchemy, c.inventory).resistances as Record<string, number>)[target.element!] ?? 0;
  return Math.max(0, Math.min(MOB_MAX_ELEMENTAL_RESISTANCE, equipmentTotal + alchemyTotal));
}

const MOB_WEAPON_RESIST_KEY: Record<string, string> = {
  WEAPON_SWORD: 'sword',
  WEAPON_TWO_HANDED: 'twoHand',
  WEAPON_DAGGER: 'dagger',
  WEAPON_BELL: 'bell',
  WEAPON_FAN: 'fan',
  WEAPON_BOW: 'bow'
};

export function mobWeaponResistance(c: CharacterSave, target: Pick<MobCombatTarget, 'resistances'>): number {
  const weaponType = c.equipment?.weapon?.weaponType;
  const key = weaponType ? MOB_WEAPON_RESIST_KEY[weaponType] : undefined;
  const value = key ? target.resistances?.[key] : null;
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(-100, Math.min(100, value)) : 0;
}

export function applyMobWeaponResistance(damage: number, resistancePercent: number): number {
  const resistance = Math.max(-100, Math.min(100, Number.isFinite(resistancePercent) ? resistancePercent : 0));
  return Math.max(0, Math.floor(damage * (100 - resistance) / 100));
}

export function equipmentApplyResistance(c: CharacterSave, applyType: string): number {
  const total = Object.values(c.equipment ?? {}).reduce((sum, item) =>
    sum + (item?.applies ?? []).reduce((value, apply) =>
      value + (apply.type === applyType && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0);
  return Math.max(0, Math.min(100, total));
}

export function applyMobElementResistance(incomingDamage: number, resistancePercent: number): number {
  const resistance = Math.max(0, Math.min(MOB_MAX_ELEMENTAL_RESISTANCE, resistancePercent));
  if (incomingDamage <= 0) return 0;
  return Math.max(1, Math.floor(incomingDamage * (1 - resistance / 100)));
}

export const enemyFor = (level: number, target?: MobCombatTarget | null) => target ? ({
  name: target.name, hp: target.hp, raceBonus: target.raceBonus ?? null, element: target.element ?? 'neutral',
  attack: Math.max(1, Math.floor((target.damageMin + target.damageMax) / 2)),
  defense: target.defense, exp: target.exp,
  yangMin: target.goldMin, yangMax: target.goldMax,
  battleType: target.battleType ?? 'MELEE', magicResistance: target.resistances?.magic ?? 0
}) : ({
  name: 'Konstrukt treningowy', hp: 34 + level * 13,
  attack: 3 + Math.floor(level * 1.7), defense: Math.floor(level * 0.6),
  exp: 18 + level * 7, yangMin: 2 + Math.floor(level * 1.4),
  yangMax: 2 + Math.floor(level * 1.4), battleType: 'MELEE', magicResistance: 0
});

export function rollYangReward(min: number, max: number, random = Math.random): number {
  const lower = Number.isFinite(min) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.ceil(min))) : 0;
  const upper = Number.isFinite(max) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(lower, Math.floor(max))) : lower;
  const rawRoll = random();
  const normalizedRoll = Number.isFinite(rawRoll) && rawRoll >= 0 && rawRoll < 1 ? rawRoll : 0;
  // Game data uses small integer ranges; reject an unsafe range width rather than
  // silently producing imprecise Yang values for malformed imported records.
  const range = upper - lower + 1;
  if (!Number.isSafeInteger(lower) || !Number.isSafeInteger(upper) || !Number.isSafeInteger(range)) return lower;
  return lower + Math.floor(normalizedRoll * range);
}

export function addSafeIntegerCount(currentValue: number, increment = 1): number {
  const current = Number.isSafeInteger(currentValue) ? Math.max(0, currentValue) : 0;
  const safeIncrement = Number.isSafeInteger(increment) ? Math.max(0, increment) : 0;
  return Math.min(Number.MAX_SAFE_INTEGER, current + safeIncrement);
}

export function addYangReward(currentYang: number, rewardYang: number): number {
  return addSafeIntegerCount(currentYang, rewardYang);
}
/** Limit premii szybkości ataku (Biolog + przedmioty): najwyżej 1 cios na sekundę. */
export const MAX_ATTACK_SPEED_BONUS_PERCENT = 100;

export function equipmentBonuses(c: CharacterSave, at = Date.now()) {
  const result = { attack: 0, defense: 0, maxHp: 0, maxHpPercent: 0, maxMp: 0, maxMpPercent: 0, magicAttack: 0, magicDefense: 0, dodge: 0, blockChance: 0, stunChance: 0, penetrateChance: 0, criticalChance: 0, attackSpeedPercent: 0 };
  const statAdds = { vit: 0, int: 0, str: 0, dex: 0 };
  for (const item of Object.values(c.equipment ?? {})) {
    if (!item || isEquippedItemExpired(item, at)) continue;
    for (const apply of item.applies ?? []) {
      if (apply.type === 'APPLY_MAX_HP') result.maxHp += apply.value;
      if (apply.type === 'APPLY_MAX_HP_PCT' && Number.isFinite(apply.value)) result.maxHpPercent += Math.max(0, apply.value);
      if (apply.type === 'APPLY_MAX_SP') result.maxMp += apply.value;
      if (apply.type === 'APPLY_MAX_SP_PCT' && Number.isFinite(apply.value)) result.maxMpPercent += Math.max(0, apply.value);
      if (apply.type === 'APPLY_ATT_GRADE_BONUS' || apply.type === 'APPLY_ATT_GRADE') result.attack += apply.value;
      if (apply.type === 'APPLY_DEF_GRADE_BONUS' || apply.type === 'APPLY_DEF_GRADE') result.defense += apply.value;
      if (apply.type === 'APPLY_CON') statAdds.vit += apply.value;
      if (apply.type === 'APPLY_INT') statAdds.int += apply.value;
      if (apply.type === 'APPLY_STR') statAdds.str += apply.value;
      if (apply.type === 'APPLY_DEX') statAdds.dex += apply.value;
      if (apply.type === 'APPLY_DODGE' && Number.isFinite(apply.value)) result.dodge += Math.max(0, apply.value);
      if (apply.type === 'APPLY_BLOCK' && Number.isFinite(apply.value)) result.blockChance += Math.max(0, apply.value);
      if (apply.type === 'APPLY_STUN_PCT' && Number.isFinite(apply.value)) result.stunChance += Math.max(0, apply.value);
      if (apply.type === 'APPLY_PENETRATE_PCT' && Number.isFinite(apply.value)) result.penetrateChance += Math.max(0, apply.value);
      if (apply.type === 'APPLY_CRITICAL_PCT' && Number.isFinite(apply.value)) result.criticalChance += Math.max(0, apply.value);
      // Decyzja P2 (18.12.2026): szybkość ataku z broni i bransolet z item_proto.
      if (apply.type === 'APPLY_ATT_SPEED' && Number.isFinite(apply.value)) result.attackSpeedPercent += Math.max(0, apply.value);
    }
    // values[5] is the source per-refinement bonus (0 at +0, grows up to +9).
    // Idle adds it once, on top of the base roll / base defence.
    const refineBonus = Math.max(0, item.values?.[5] ?? 0);
    // Pickaxes and rods use values[3..4] for tool data, not damage.
    if (item.slot === 'weapon' && (item.weaponType === undefined || item.weaponType.startsWith('WEAPON_'))) {
      result.attack += Math.max(0, Math.floor(((item.values?.[3] ?? 0) + (item.values?.[4] ?? 0)) / 2)) + refineBonus;
      // Decyzja P1 (18.12.2026): values[1..2] to atak magiczny broni (jak w Metin2); premia ulepszenia dotyczy obu.
      result.magicAttack += Math.max(0, Math.floor(((item.values?.[1] ?? 0) + (item.values?.[2] ?? 0)) / 2)) + refineBonus;
    }
    if (['body', 'head', 'shield', 'boots'].includes(item.slot)) result.defense += Math.max(0, item.values?.[1] ?? 0) + refineBonus;
  }
  const baseStatus = statusBonuses(c);
  const equippedStatus = statusBonuses({ ...c, status: {
    vit: c.status.vit + statAdds.vit,
    int: c.status.int + statAdds.int,
    str: c.status.str + statAdds.str,
    dex: c.status.dex + statAdds.dex
  } });
  result.attack += equippedStatus.attack - baseStatus.attack;
  result.defense += equippedStatus.defense - baseStatus.defense;
  result.maxHp += equippedStatus.maxHp - baseStatus.maxHp;
  result.maxMp += equippedStatus.maxMp - baseStatus.maxMp;
  result.magicAttack += equippedStatus.magicAttack - baseStatus.magicAttack;
  result.magicDefense += equippedStatus.magicDefense - baseStatus.magicDefense;
  result.dodge += equippedStatus.dodge - baseStatus.dodge;
  return result;
}
/**
 * Premie APPLY_HP_REGEN / APPLY_SP_REGEN (Smocze Kamienie: Jadeit/Granat, oraz przedmioty z item_proto).
 * Przyspieszają naliczanie regeneracji o podany procent; limit +400%, aby nie przekroczyć jednego odnowienia na sekundę.
 */
export function regenBonusPercent(c: CharacterSave, kind: 'HP_REGEN' | 'SP_REGEN', at = Date.now()): number {
  const alchemy = activeDragonSoulBonuses(c.alchemy, c.inventory).additionalApplies[kind] ?? 0;
  const equipment = Object.values(c.equipment ?? {}).reduce((sum, item) => !item || isEquippedItemExpired(item, at) ? sum :
    sum + (item.applies ?? []).reduce((value, apply) => value + (apply.type === `APPLY_${kind}` && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0);
  return Math.max(0, Math.min(400, (Number.isFinite(alchemy) ? Math.max(0, alchemy) : 0) + equipment));
}

export function clampVitalsToEquipment(c: CharacterSave): Pick<CharacterSave, 'hp' | 'mp'> {
  const bonuses = characterBonuses(c);
  return {
    hp: Math.min(c.hp, Math.max(1, c.maxHp + bonuses.maxHp)),
    mp: Math.min(c.mp, Math.max(1, c.maxMp + bonuses.maxMp))
  };
}
/**
 * Decyzja P3 (18.12.2026): `APPLY_EXP_DOUBLE_BONUS` z założonych przedmiotów (oraz premie dodatkowe Smoczych Kamieni)
 * to szansa w % na podwójny EXP z pokonanego potwora — jak w Metin2. Limit 100%.
 */
export function expDoubleChance(c: CharacterSave, at = Date.now()): number {
  const equipped = activeEquippedItems(c, at).reduce((sum, item) =>
    sum + (item.applies ?? []).reduce((value, apply) => value + (apply.type === 'APPLY_EXP_DOUBLE_BONUS' && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0);
  const alchemy = Math.max(0, activeDragonSoulBonuses(c.alchemy, c.inventory).additionalApplies.EXP_DOUBLE_BONUS ?? 0);
  return Math.min(100, equipped + alchemy);
}

/** Zwraca EXP z potwora po rzucie na P3 (podwójny EXP). */
export function rollMonsterExp(c: CharacterSave, baseExp: number, at: number, random = Math.random): { exp: number; doubled: boolean } {
  const chance = expDoubleChance(c, at);
  const doubled = chance > 0 && baseExp > 0 && random() * 100 < chance;
  return { exp: doubled ? Math.min(Number.MAX_SAFE_INTEGER, baseExp * 2) : baseExp, doubled };
}

/** Suma wartości APPLY_<type> z założonych, niewygasłych przedmiotów (wartości ujemne pomijane). */
export function equippedApplyTotal(c: Pick<CharacterSave, 'equipment'>, type: string, at = Date.now()): number {
  const applyType = type.startsWith('APPLY_') ? type : `APPLY_${type}`;
  return activeEquippedItems(c, at).reduce((sum, item) =>
    sum + (item.applies ?? []).reduce((value, apply) => value + (apply.type === applyType && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0);
}

/** Leczenie umiejętności typu „heal” (wzór Idle używany w walce). */
export function healSkillAmount(effectiveMagicAttack: number, basicPoints: number): number {
  return Math.max(20, effectiveMagicAttack * 3 + basicPoints * 5);
}

/**
 * Obrażenia jednego ciosu gracza przed premią „silny przeciwko” i przed rzutem na krytyka.
 * Jedno źródło prawdy dla walki (`simulate`) i dla podglądu obrażeń w karcie postaci.
 */
export function playerHitBaseDamage(input: {
  c: CharacterSave;
  gear: ReturnType<typeof characterBonuses>;
  skill: CombatSkill | null;
  skillProgress: SkillProgressSave | null;
  enemy: { defense: number; magicResistance: number };
  target: Pick<MobCombatTarget, 'resistances'> | null | undefined;
  penetrates: boolean;
}): number {
  const { c, gear, skill, skillProgress, enemy, target, penetrates } = input;
  const effectiveAttack = c.attack + gear.attack;
  const effectiveMagicAttack = c.magicAttack + gear.magicAttack;
  const skillLevel = (skillProgress?.basicPoints ?? 0) + (skillProgress?.bookSuccesses ?? 0) + (skillProgress?.stoneSuccesses ?? 0);
  const skillRatio = skill && skill.role === 'attack'
    ? skillDamageRatio(skill, skillLevel) * skillAttributeDamageMultiplier(c) * (1 + gear.skillDamageBonusPercent / 100)
    : 0;
  let damage = skill && skill.role === 'attack' && skill.damageType === 'magical'
    ? (() => { const resistance = Math.max(0, Math.min(100, enemy.magicResistance)); const resisted = Math.max(1, effectiveMagicAttack - Math.floor(effectiveMagicAttack * resistance / 100)); return resisted + Math.floor(resisted * skillRatio); })()
    : Math.max(1, effectiveAttack - (penetrates ? 0 : enemy.defense) + (skill?.role === 'attack' && skill.damageType === 'physical' ? Math.floor(effectiveAttack * skillRatio) : 0));
  if (!(skill && skill.role === 'attack')) damage = Math.floor(damage * (1 + gear.normalHitDamageBonusPercent / 100));
  if (target && !(skill && skill.role === 'attack' && skill.damageType === 'magical')) {
    damage = applyMobWeaponResistance(damage, mobWeaponResistance(c, target));
  }
  return damage;
}

/** Szansa na krytyk w zwykłej walce (0–1): 10% bazy + 0,2 pp za punkt umiejętności + premia z przedmiotów. */
export function playerCriticalChance(gear: Pick<ReturnType<typeof characterBonuses>, 'criticalChance'>, skillProgress: SkillProgressSave | null): number {
  return Math.max(0, Math.min(1, 0.1 + (skillProgress?.basicPoints ?? 0) * 0.002 + metin2CombatChance(gear.criticalChance) / 100));
}

export function characterBonuses(c: CharacterSave, at = Date.now()) {
  const gear = equipmentBonuses(c, at);
  const spec = specializationBonuses(c);
  const status = statusBonuses(c);
  const alchemy = activeDragonSoulBonuses(c.alchemy, c.inventory);
  const alchemyStatus = statusBonuses({ ...c, status: { vit: c.status.vit + alchemy.vit, int: c.status.int + alchemy.int, str: c.status.str + alchemy.str, dex: c.status.dex + alchemy.dex } });
  const passive = skillsForSpecialization(c.specializationId).filter(skill => skill.role === 'passive' && skill.passiveBonus).reduce((sum, skill) => {
    const progress = skillProgressFor(c, skill);
    const ratio = Math.min(1, progress.basicPoints / 17);
    sum.attack += Math.floor(c.attack * (skill.passiveBonus?.attack ?? 0) * ratio);
    sum.defense += Math.floor(c.defense * (skill.passiveBonus?.defense ?? 0) * ratio);
    sum.magicDefense += Math.floor(c.magicDefense * (skill.passiveBonus?.magicDefense ?? 0) * ratio);
    sum.maxHp += Math.floor(c.maxHp * (skill.passiveBonus?.maxHp ?? 0) * ratio);
    return sum;
  }, { attack: 0, defense: 0, magicDefense: 0, maxHp: 0 });
  const timedHp = (c.timedExpeditionBuffs ?? []).filter(buff => Number.isFinite(buff.maxHp) && isTimedBuffEffective(c, buff, at)).reduce((sum, buff) => sum + Math.max(0, buff.maxHp), 0);
  const biologist = c.biologist?.permanentBonus ?? { attack: 0, attackPercent: 0, defense: 0, maxHp: 0, maxMp: 0, moveSpeedPercent: 0, attackSpeedPercent: 0, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0 };
  const additional = alchemy.additionalApplies;
  const equippedApply = (type: string) => equippedApplyTotal(c, type, at);
  const attack = gear.attack + spec.attack + status.attack + passive.attack + biologist.attack + (alchemyStatus.attack - status.attack) + Math.floor(c.attack * (biologist.attackPercent ?? 0) / 100) + (additional.ATT_BONUS ?? 0);
  const defense = gear.defense + spec.defense + status.defense + passive.defense + biologist.defense + (alchemyStatus.defense - status.defense) + (additional.DEF_BONUS ?? 0);
  const maxHpBase = gear.maxHp + spec.maxHp + status.maxHp + passive.maxHp + timedHp + biologist.maxHp + alchemy.maxHp + (alchemyStatus.maxHp - status.maxHp);
  const maxHpFlat = Math.max(0, additional.MAX_HP ?? 0);
  const maxHpPercent = Math.max(0, additional.MAX_HP_PCT ?? 0) + gear.maxHpPercent;
  const maxHp = maxHpBase + maxHpFlat + Math.floor((c.maxHp + maxHpBase + maxHpFlat) * maxHpPercent / 100);
  const maxMpBase = gear.maxMp + status.maxMp + biologist.maxMp + alchemy.maxMp + (alchemyStatus.maxMp - status.maxMp);
  const maxMpFlat = Math.max(0, additional.MAX_SP ?? 0);
  const maxMpPercent = Math.max(0, additional.MAX_SP_PCT ?? 0) + gear.maxMpPercent;
  const maxMp = maxMpBase + maxMpFlat + Math.floor((c.maxMp + maxMpBase + maxMpFlat) * maxMpPercent / 100);
  return { attack, defense, maxHp, maxMp, magicAttack: gear.magicAttack + status.magicAttack + (alchemyStatus.magicAttack - status.magicAttack) + (additional.MAGIC_ATT_GRADE ?? 0), magicDefense: gear.magicDefense + status.magicDefense + passive.magicDefense + (alchemyStatus.magicDefense - status.magicDefense) + (additional.MAGIC_DEF_GRADE ?? 0), skillDamageBonusPercent: Math.max(0, (additional.SKILL_DAMAGE_BONUS ?? 0) + equippedApply('SKILL_DAMAGE_BONUS')), normalHitDamageBonusPercent: Math.max(0, (additional.NORMAL_HIT_DAMAGE_BONUS ?? 0) + equippedApply('NORMAL_HIT_DAMAGE_BONUS')), normalHitDefendBonusPercent: Math.max(0, (additional.NORMAL_HIT_DEFEND_BONUS ?? 0) + equippedApply('NORMAL_HIT_DEFEND_BONUS')), resistCriticalChance: Math.max(0, additional.RESIST_CRITICAL ?? 0), resistPenetrateChance: Math.max(0, additional.RESIST_PENETRATE ?? 0), reflectMeleePercent: Math.max(0, additional.REFLECT_MELEE ?? 0), dodge: gear.dodge + status.dodge + alchemy.dodge, blockChance: gear.blockChance + alchemy.blockChance, stunChance: gear.stunChance, penetrateChance: gear.penetrateChance + Math.max(0, additional.PENETRATE_PCT ?? 0), criticalChance: gear.criticalChance + Math.max(0, additional.CRITICAL_PCT ?? 0), moveSpeedPercent: biologist.moveSpeedPercent ?? 0, attackSpeedPercent: Math.min(MAX_ATTACK_SPEED_BONUS_PERCENT, (biologist.attackSpeedPercent ?? 0) + gear.attackSpeedPercent), monsterDamageReductionPercent: Math.max(0, Math.min(90, (biologist.monsterDamageReductionPercent ?? 0) + Math.max(0, additional.RESIST_MONSTER ?? 0))), playerDamageReductionPercent: biologist.playerDamageReductionPercent ?? 0, playerDamageBonusPercent: biologist.playerDamageBonusPercent ?? 0 };
}

export interface HuntRecommendation {
  mob: MobProtoHydrationData;
  estimatedKillSeconds: number;
  estimatedSurvivalSeconds: number;
  expPerMinute: number;
  yangPerMinute: number;
  expectedDropUnitsPerMinute: number;
  sustainable: boolean;
}

/**
 * Ranks ordinary hunting targets using the character's current combat stats.
 * This is an advisory estimate, not a replacement for the combat simulation:
 * it models unlocked active skills with long-run MP/action budgets, but excludes
 * unverified random procs, criticals and special combat effects.
 */
export function rankHuntTargets(
  character: CharacterSave,
  mobs: readonly MobProtoHydrationData[],
  at = Date.now()
): HuntRecommendation[] {
  const bonuses = characterBonuses(character, at);
  const playerAttack = Math.max(1, character.attack + bonuses.attack);
  const effectiveMaxHp = Math.max(1, character.maxHp + bonuses.maxHp);
  const playerHp = Math.max(1, Math.min(effectiveMaxHp, Number.isSafeInteger(character.hp) ? character.hp : effectiveMaxHp));
  const attackSpeed = Math.max(1, 100 + bonuses.attackSpeedPercent);
  const attacksPerSecond = attackSpeed / 200;
  const capped = isAtLevelCap(character.level);
  const rows: HuntRecommendation[] = [];
  for (const mob of mobs) {
    const mobType = mob.type?.toUpperCase();
    if (mobType !== 'MONSTER' && mobType !== 'STONE') continue;
    if (!isMobNameUsable(mob.name)) continue;
    const required = [mob.hp, mob.damageMin, mob.damageMax, mob.defense, mob.exp, mob.goldMin, mob.goldMax];
    if (required.some(value => !Number.isSafeInteger(value) || (value as number) < 0) || mob.hp! <= 0) continue;
    if (mob.level !== null && mob.level !== undefined && character.level - mob.level >= OVERLEVEL_NO_REWARD_GAP && !mapGrantsRewardsDespiteLevelGap(character.level, mob.id)) continue;
    const penetrationChance = metin2CombatChance(bonuses.penetrateChance) / 100;
    const weaponResistance = mobWeaponResistance(character, mob);
    // Runtime rolls penetration before normal-hit bonuses and weapon resistance.
    // Average both outcomes instead of silently treating every hit as non-penetrating.
    const normalHitDamage = (penetrates: boolean) => {
      const base = Math.max(1, playerAttack - (penetrates ? 0 : mob.defense!));
      const adjusted = Math.floor(base * (1 + bonuses.normalHitDamageBonusPercent / 100));
      return applyMobWeaponResistance(adjusted, weaponResistance);
    };
    const weaponAdjustedDamage = normalHitDamage(false) * (1 - penetrationChance) + normalHitDamage(true) * penetrationChance;
    const raceBonus = classifyMobRaceFlags(mob.raceFlags, mob.type).raceBonus;
    const raceBonusPercent = mobRaceDamageBonus(character, { raceBonus }, at);
    const raceAdjustedDamage = Math.floor(weaponAdjustedDamage * (1 + raceBonusPercent / 100));
    // Estimate unlocked active attack skills using their authored Idle ratios, cooldowns,
    // and the long-run MP regeneration budget. Skill casts replace ordinary attack ticks.
    const activeSkillCandidates = skillsForSpecialization(character.specializationId)
      .filter(candidate => candidate.role === 'attack' && candidate.cooldownSeconds !== null)
      .map(candidate => {
        const progress = skillProgressFor(character, candidate);
        const level = progress.basicPoints + progress.bookSuccesses + progress.stoneSuccesses;
        return { candidate, level, ratio: level > 0
          ? skillDamageRatio(candidate, level) * skillAttributeDamageMultiplier(character) * (1 + bonuses.skillDamageBonusPercent / 100)
          : 0 };
      })
      // Runtime casts a skill only once it has at least one basic point.
      .filter(entry => skillProgressFor(character, entry.candidate).basicPoints > 0 && entry.ratio > 0 && entry.candidate.manaCostWiki > 0 && character.maxMp + bonuses.maxMp >= entry.candidate.manaCostWiki);
    let remainingAttackSlotsPerSecond = attacksPerSecond;
    let remainingManaPerSecond = 1 / IDLE_BALANCE.mpRegenEvery;
    let skillDamagePerSecond = 0;
    for (const entry of activeSkillCandidates) {
      const cooldownRate = 1 / Math.max(1, entry.candidate.cooldownSeconds!);
      const manaLimitedRate = remainingManaPerSecond / entry.candidate.manaCostWiki;
      const castRate = Math.min(cooldownRate, manaLimitedRate, remainingAttackSlotsPerSecond);
      if (castRate <= 0) continue;
      const skillBase = entry.candidate.damageType === 'magical'
        ? Math.max(1, character.magicAttack + bonuses.magicAttack)
        : Math.max(1, playerAttack - mob.defense!);
      const skillDamage = entry.candidate.damageType === 'magical'
        ? (() => {
          const resistance = Math.max(0, Math.min(100, mob.resistances?.magic ?? 0));
          const resisted = Math.max(1, skillBase - Math.floor(skillBase * resistance / 100));
          return resisted + Math.floor(resisted * entry.ratio);
        })()
        : (() => {
          const skillBonus = Math.floor(playerAttack * entry.ratio);
          const withoutPenetration = applyMobWeaponResistance(Math.max(1, playerAttack - mob.defense!) + skillBonus, weaponResistance);
          const withPenetration = applyMobWeaponResistance(playerAttack + skillBonus, weaponResistance);
          return withoutPenetration * (1 - penetrationChance) + withPenetration * penetrationChance;
        })();
      const skillRaceDamage = Math.floor(skillDamage * (1 + raceBonusPercent / 100));
      skillDamagePerSecond += skillRaceDamage * castRate;
      remainingAttackSlotsPerSecond -= castRate;
      remainingManaPerSecond -= castRate * entry.candidate.manaCostWiki;
    }
    const damagePerSecond = raceAdjustedDamage * remainingAttackSlotsPerSecond + skillDamagePerSecond;
    const regenPerSecond = Number.isSafeInteger(mob.regenCycle) && mob.regenCycle! > 0 &&
      Number.isSafeInteger(mob.regenPercent)
      // Runtime regeneration restores at least 1 HP per cycle, even at 0%.
      ? Math.max(1, Math.floor(mob.hp! * Math.max(0, mob.regenPercent!) / 100)) / mob.regenCycle!
      : 0;
    const battleType = String(mob.battleType ?? 'MELEE').toUpperCase();
    const specialEnemy = battleType === 'SPECIAL';
    const magic = battleType === 'MAGIC';
    const incomingDefense = magic ? character.magicDefense + bonuses.magicDefense : character.defense + bonuses.defense;
    const rawIncomingPerHit = specialEnemy ? 0 : Math.max(1, (mob.damageMin! + mob.damageMax!) / 2 - incomingDefense);
    // Match runtime's deterministic resistance order: attack type, element, then flat hit reduction.
    const attackResistance = magic
      ? equipmentApplyResistance(character, 'APPLY_RESIST_MAGIC')
      : battleType === 'RANGE' ? equipmentApplyResistance(character, 'APPLY_RESIST_BOW') : 0;
    const attackResistedDamage = applyMobWeaponResistance(rawIncomingPerHit, attackResistance);
    const mobElement = classifyMobRaceFlags(mob.raceFlags, mob.type).element;
    const elementResistedDamage = applyMobElementResistance(attackResistedDamage, mobElementResistance(character, { element: mobElement }));
    // Runtime applies these deterministic reductions to ordinary monster hits (capped at 90%).
    const incomingReduction = Math.min(90, bonuses.monsterDamageReductionPercent + bonuses.normalHitDefendBonusPercent);
    const incomingPerHit = elementResistedDamage <= 0 ? 0 : Math.max(1, Math.floor(elementResistedDamage * (1 - incomingReduction / 100)));
    // Runtime blocks melee hits and dodges ranged hits; magic attacks bypass both.
    const avoidanceChance = magic || specialEnemy ? 0 : Math.max(0, Math.min(100,
      battleType === 'RANGE' ? bonuses.dodge : bonuses.blockChance));
    const successfulIncomingPerSecond = incomingPerHit * (1 - avoidanceChance / 100) / IDLE_BALANCE.enemyAttackEvery;
    const estimatedSurvivalSeconds = successfulIncomingPerSecond > 0
      ? playerHp / successfulIncomingPerSecond
      : Number.MAX_SAFE_INTEGER;
    // Runtime reflect is a flat percentage of the damage actually received from melee hits.
    const reflectedPerHit = battleType === 'MELEE'
      ? Math.floor(incomingPerHit * bonuses.reflectMeleePercent / 100)
      : 0;
    const reflectedDamagePerSecond = reflectedPerHit * (1 - avoidanceChance / 100) / IDLE_BALANCE.enemyAttackEvery;
    const netDamagePerSecond = damagePerSecond + reflectedDamagePerSecond - regenPerSecond;
    const estimatedKillSeconds = netDamagePerSecond > 0
      ? mob.hp! / netDamagePerSecond
      : Number.MAX_SAFE_INTEGER;
    const sustainable = Number.isFinite(estimatedKillSeconds) && estimatedKillSeconds < Number.MAX_SAFE_INTEGER && estimatedKillSeconds <= estimatedSurvivalSeconds;
    // Ordinary mobs are replaced immediately after a kill; player respawn time is not part of this cycle.
    const cycleSeconds = estimatedKillSeconds;
    const expectedDropUnitsPerKill = (mob.drops ?? []).reduce((total, group) => {
      if (group.type === 'limit' && (!Number.isSafeInteger(group.levelLimit) || character.level < group.levelLimit!)) return total;
      return total + group.entries.reduce((groupTotal, entry) => {
        const chancePercent = mobDropChancePercent(group, entry);
        return chancePercent !== null && Number.isSafeInteger(entry.quantity) && entry.quantity > 0
          ? groupTotal + chancePercent / 100 * entry.quantity
          : groupTotal;
      }, 0);
    }, 0);
    rows.push({
      mob,
      estimatedKillSeconds,
      estimatedSurvivalSeconds,
      // Stage 10A: na poziomie maksymalnym EXP nie jest naliczany, więc ranking polowań kieruje się Yang (i dropem), nie EXP.
      expPerMinute: capped ? 0 : mob.exp! * 60 / cycleSeconds,
      yangPerMinute: ((mob.goldMin! + mob.goldMax!) / 2) * 60 / cycleSeconds,
      expectedDropUnitsPerMinute: Number.isFinite(expectedDropUnitsPerKill) ? expectedDropUnitsPerKill * 60 / cycleSeconds : 0,
      sustainable
    });
  }
  return rows.sort((a, b) =>
    Number(b.sustainable) - Number(a.sustainable) ||
    b.expPerMinute - a.expPerMinute ||
    b.yangPerMinute - a.yangPerMinute
  );
}

/** Procent absorpcji PŻ/PE z zadanych obrażeń (Smocza Alchemia + przedmioty), limit 50%. */
export function stealPercents(c: CharacterSave, at = Date.now()): { hp: number; mp: number } {
  const applies = activeDragonSoulBonuses(c.alchemy, c.inventory).additionalApplies;
  return {
    hp: Math.max(0, Math.min(50, (applies.STEAL_HP ?? 0) + equippedApplyTotal(c, 'STEAL_HP', at))),
    mp: Math.max(0, Math.min(50, (applies.STEAL_SP ?? 0) + equippedApplyTotal(c, 'STEAL_SP', at)))
  };
}

/** Procent PŻ/PE odzyskiwany po zabiciu (przy 10% szansie), limit 100%. */
export function killRecoveryPercents(c: CharacterSave, at = Date.now()): { hp: number; mp: number } {
  const applies = activeDragonSoulBonuses(c.alchemy, c.inventory).additionalApplies;
  return {
    hp: Math.max(0, Math.min(100, (applies.KILL_HP_RECOVER ?? 0) + equippedApplyTotal(c, 'KILL_HP_RECOVER', at))),
    mp: Math.max(0, Math.min(100, (applies.KILL_SP_RECOVER ?? 0) + equippedApplyTotal(c, 'KILL_SP_RECOVER', at)))
  };
}

/** Metin2 combat semantics: each steal apply has a 10% proc chance and restores its percentage of actual damage dealt. */
export function applyDragonSoulSteal(c: CharacterSave, actualDamage: number, at: number, random = Math.random): CharacterSave {
  const damage = Math.max(0, Math.floor(Number.isFinite(actualDamage) ? actualDamage : 0));
  if (!damage) return c;
  let next = c;
  const steal = stealPercents(c, at);
  const hpPercent = steal.hp;
  const succeeds = () => {
    const roll = random();
    return Number.isFinite(roll) && roll >= 0 && roll < 0.1;
  };
  if (hpPercent > 0 && succeeds()) {
    const amount = Math.floor(damage * hpPercent / 100);
    const maximum = c.maxHp + characterBonuses(c, at).maxHp;
    const healed = Math.min(amount, Math.max(0, maximum - next.hp));
    if (healed > 0) {
      next = { ...next, hp: next.hp + healed, battleLog: addLog(next.battleLog, `✚ Smocza Alchemia: absorpcja ${healed} PŻ.`, 'heal', at) };
    }
  }
  const spPercent = steal.mp;
  if (spPercent > 0 && succeeds()) {
    const amount = Math.floor(damage * spPercent / 100);
    const maximum = c.maxMp + characterBonuses(c, at).maxMp;
    const healed = Math.min(amount, Math.max(0, maximum - next.mp));
    if (healed > 0) {
      next = { ...next, mp: next.mp + healed, battleLog: addLog(next.battleLog, `✚ Smocza Alchemia: absorpcja ${healed} PE.`, 'heal', at) };
    }
  }
  return next;
}

/** Metin2 kill recovery: one shared 10% proc restores the configured percentage of maximum HP and SP. */
export function applyDragonSoulKillRecovery(c: CharacterSave, at: number, random = Math.random): CharacterSave {
  const recovery = killRecoveryPercents(c, at);
  const hpPercent = recovery.hp;
  const spPercent = recovery.mp;
  if (!hpPercent && !spPercent) return c;
  const roll = random();
  if (!Number.isFinite(roll) || roll < 0 || roll >= 0.1) return c;
  const bonuses = characterBonuses(c, at);
  const hpAmount = Math.floor((c.maxHp + bonuses.maxHp) * hpPercent / 100);
  const spAmount = Math.floor((c.maxMp + bonuses.maxMp) * spPercent / 100);
  const hp = Math.min(c.maxHp + bonuses.maxHp, c.hp + hpAmount);
  const mp = Math.min(c.maxMp + bonuses.maxMp, c.mp + spAmount);
  const events: string[] = [];
  if (hp > c.hp) events.push(`${hp - c.hp} PŻ`);
  if (mp > c.mp) events.push(`${mp - c.mp} PE`);
  return events.length ? { ...c, hp, mp, battleLog: addLog(c.battleLog, `✚ Smocza Alchemia po zabiciu: odzyskano ${events.join(' i ')}.`, 'heal', at) } : c;
}

// Source loader converts decimal percentages to dwPct by multiplying by 10,000.
// At neutral iDeltaPercent=100 and base 4,000,000 roll range, Type=drop uses chanceRaw / 400;
// Type=kill triggers at 1 / killDrop and then selects one entry by its dwPct weight;
// Type=limit uses a separate 1,000,000 roll range, so its neutral chance is chanceRaw / 100.
// Level-difference modifiers, premium bonuses and server event rates are intentionally not simulated.
/** Neutral per-kill drop probability from the verified source loader scaling. */
export function mobDropChancePercent(group: MobDropGroup, entry: MobDropEntry): number | null {
  if (!Number.isFinite(entry.chanceRaw) || entry.chanceRaw <= 0) return null;
  if (!group.entries.includes(entry)) return null;
  if (group.type === 'drop') return Math.min(100, entry.chanceRaw / 4);
  if (group.type === 'limit') {
    if (!Number.isSafeInteger(group.levelLimit) || (group.levelLimit ?? -1) < 0) return null;
    return Math.min(100, entry.chanceRaw);
  }
  if (!Number.isSafeInteger(group.killDrop) || (group.killDrop ?? 0) <= 0) return null;
  const totalWeight = group.entries.reduce((sum, candidate) =>
    sum + (Number.isFinite(candidate.chanceRaw) && candidate.chanceRaw > 0 ? candidate.chanceRaw : 0), 0);
  if (!Number.isFinite(totalWeight) || totalWeight <= 0) return null;
  return Math.min(100, (100 / group.killDrop!) * (entry.chanceRaw / totalWeight));
}

const MAX_NON_STACKABLE_DROP_UNITS = 10_000;

export function rollDropGroups(inventory: InventoryEntry[], groups: MobDropGroup[], characterLevel = 0, random = Math.random): { inventory: InventoryEntry[]; dropped: InventoryEntry[] } {
  const next = inventory.map(item => ({ ...item }));
  const dropped: InventoryEntry[] = [];
  const nextRoll = (): number | null => {
    const value = random();
    return Number.isFinite(value) && value >= 0 && value < 1 ? value : null;
  };
  const add = (entry: MobDropEntry) => {
    if (!Number.isSafeInteger(entry.itemVnum) || entry.itemVnum <= 0 || !isAvailableItemData({ id: entry.itemVnum, name: entry.itemName }) || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0) return;
    const name = entry.itemName?.trim() || `Przedmiot VNUM ${entry.itemVnum}`;
    if (entry.stackable === false) {
      // Reject unreasonable legacy/source quantities before allocating one object per unit.
      // This keeps malformed drop tables from freezing the client during a kill reward.
      if (entry.quantity > MAX_NON_STACKABLE_DROP_UNITS) return;
      // Weapons and other equipment are unique units even when their proto row
      // does not explicitly carry ANTI_STACK.
      for (let unit = 0; unit < entry.quantity; unit += 1) {
        const item = { id: crypto.randomUUID(), name, quantity: 1, source: 'server-proto' as const, vnum: entry.itemVnum };
        next.push(item);
        dropped.push({ ...item });
      }
      return;
    }
    const matching = next.filter(item =>
      item.vnum === entry.itemVnum &&
      item.name === name &&
      item.source === 'server-proto' &&
      (item.refineLevel ?? 0) === 0 &&
      item.expiresAt === undefined &&
      !item.dragonSoulAdditionalApplies?.length &&
      Number.isSafeInteger(item.quantity) &&
      item.quantity > 0
    );
    const combinedQuantity = matching.reduce((sum, item) => sum + item.quantity, entry.quantity);
    if (matching.length && Number.isSafeInteger(combinedQuantity)) {
      matching[0].quantity = combinedQuantity;
      for (const duplicate of matching.slice(1)) next.splice(next.indexOf(duplicate), 1);
    } else {
      // Keep malformed or overflow-prone legacy stacks untouched; new loot starts in a clean stack.
      next.push({ id: crypto.randomUUID(), name, quantity: entry.quantity, source: 'server-proto', vnum: entry.itemVnum });
    }
    const alreadyDropped = dropped.find(item => item.vnum === entry.itemVnum && item.name === name && item.source === 'server-proto' && Number.isSafeInteger(item.quantity + entry.quantity));
    if (alreadyDropped) alreadyDropped.quantity += entry.quantity;
    else dropped.push({ id: crypto.randomUUID(), name, quantity: entry.quantity, source: 'server-proto', vnum: entry.itemVnum });
  };
  const validEntry = (entry: MobDropEntry) =>
    Number.isSafeInteger(entry.itemVnum) && entry.itemVnum > 0 && !!isAvailableItemData({ id: entry.itemVnum, name: entry.itemName }) &&
    Number.isSafeInteger(entry.quantity) && entry.quantity > 0 &&
    Number.isFinite(entry.chanceRaw) && entry.chanceRaw > 0 && entry.chanceRaw <= Number.MAX_SAFE_INTEGER;
  for (const group of groups) {
    if (group.type === 'drop') {
      for (const entry of group.entries) {
        if (!validEntry(entry)) continue;
        const chance = entry.chanceRaw / 400;
        const roll = nextRoll();
        if (roll !== null && roll < Math.min(1, chance)) add(entry);
      }
    } else if (group.type === 'kill' && Number.isSafeInteger(group.killDrop) && (group.killDrop ?? 0) > 0) {
      const entries = group.entries.filter(validEntry);
      const triggerRoll = entries.length ? nextRoll() : null;
      if (triggerRoll !== null && triggerRoll < 1 / group.killDrop!) {
        const total = entries.reduce((sum, entry) => sum + entry.chanceRaw, 0);
        const selectionRoll = total > 0 && Number.isFinite(total) && total <= Number.MAX_SAFE_INTEGER ? nextRoll() : null;
        if (selectionRoll !== null) {
          let roll = selectionRoll * total;
          const selected = entries.find(entry => (roll -= entry.chanceRaw) < 0);
          if (selected) add(selected);
        }
      }
    } else if (group.type === 'limit' && Number.isSafeInteger(group.levelLimit) && (group.levelLimit ?? -1) >= 0 && characterLevel >= group.levelLimit!) {
      for (const entry of group.entries) {
        if (!validEntry(entry)) continue;
        // Source C++: level-limit groups roll dwPct (raw percentage × 10,000) against 1..1,000,000.
        const roll = nextRoll();
        if (roll !== null && roll < Math.min(1, entry.chanceRaw / 100)) add(entry);
      }
    }
  }
  return { inventory: next, dropped };
}

export function rollMobDrops(inventory: InventoryEntry[], target: Pick<MobCombatTarget, 'id' | 'drops'>, characterLevel = 0, specialDropRandom: () => number = Math.random, fragmentRandom: () => number = Math.random, now = Date.now(), alchemy?: AlchemySave, dropRandom: () => number = Math.random): { inventory: InventoryEntry[]; dropped: InventoryEntry[]; alchemy?: AlchemySave } {
  const normal = rollDropGroups(inventory, target.drops ?? [], characterLevel, dropRandom);
  const special = rollDemonMemorialDrop(normal.inventory, target.id, specialDropRandom);
  let nextInventory = special.inventory;
  const dropped = [...normal.dropped, ...special.dropped];
  const fragmentRoll = fragmentRandom();
  if (Number.isFinite(fragmentRoll) && fragmentRoll >= 0 && fragmentRoll < DRAGON_SOUL_FRAGMENT_DROP_CHANCE) {
    const fragment = { id: crypto.randomUUID(), name: 'Odłamek Smocz. Kamienia', quantity: 1, source: 'server-proto' as const, vnum: DRAGON_SOUL_FRAGMENT_VNUM };
    nextInventory = [...nextInventory, fragment];
    dropped.push(fragment);
    const converted = autoConvertDragonSoulFragments(nextInventory, alchemy, characterLevel, now);
    nextInventory = converted.inventory;
    if (converted.corCreated > 0) {
      alchemy = converted.alchemy;
      dropped.push({ id: crypto.randomUUID(), name: 'Cor Draconis (surowe)', quantity: converted.corCreated, source: 'server-proto', vnum: RAW_COR_DRACONIS_VNUM });
    }
  }
  return { inventory: nextInventory, dropped, ...(alchemy ? { alchemy } : {}) };
}

export type CombatSkill = ReturnType<typeof skillsForSpecialization>[number];

/**
 * Wybór umiejętności na dany cios — wspólny dla polowania, Wieży Demonów i bossów.
 * 1. Leczenie ma pierwszeństwo, gdy PŻ spadną poniżej 80% maksimum.
 * 2. Gdy postać zna Leczenie, ataki nie schodzą z PE poniżej jego kosztu (rezerwa PE na leczenie).
 *    Bez tej rezerwy tańsze ataki zużywały każdą regenerację PE i Leczenie w praktyce nie rzucało się nigdy.
 * 3. W pozostałych przypadkach pierwsza gotowa umiejętność ataku w kolejności z katalogu.
 */
export function selectCombatSkill(c: CharacterSave, skills: readonly CombatSkill[], clocks: Readonly<Record<string, number>>, effectiveMaxHp: number): CombatSkill | null {
  const unlocked = (skill: CombatSkill) => skill.role !== 'passive' && skill.cooldownSeconds !== null && skillProgressFor(c, skill).basicPoints > 0;
  const ready = (skill: CombatSkill) => unlocked(skill) && (clocks[skill.id] ?? 0) >= skill.cooldownSeconds!;
  const heal = skills.find(skill => skill.role === 'heal' && unlocked(skill)) ?? null;
  if (heal && c.hp < effectiveMaxHp * 0.8 && ready(heal) && c.mp >= heal.manaCostWiki) return heal;
  const reserve = heal ? heal.manaCostWiki : 0;
  return skills.find(skill => skill.role === 'attack' && ready(skill) && c.mp - skill.manaCostWiki >= reserve) ?? null;
}

/**
 * Ile PE brakuje do umiejętności, którą postać użyłaby, gdyby miała PE (0 = nic nie czeka).
 * Używane przez automatyczne mikstury PE.
 */
export function mpShortfallForReadySkill(c: CharacterSave, skills: readonly CombatSkill[], clocks: Readonly<Record<string, number>>, effectiveMaxHp: number): number {
  const unlocked = (skill: CombatSkill) => skill.role !== 'passive' && skill.cooldownSeconds !== null && skillProgressFor(c, skill).basicPoints > 0;
  const ready = (skill: CombatSkill) => unlocked(skill) && (clocks[skill.id] ?? 0) >= skill.cooldownSeconds!;
  const heal = skills.find(skill => skill.role === 'heal' && unlocked(skill)) ?? null;
  if (heal && c.hp < effectiveMaxHp * 0.8 && ready(heal)) return Math.max(0, heal.manaCostWiki - c.mp);
  const reserve = heal ? heal.manaCostWiki : 0;
  const attack = skills.find(skill => skill.role === 'attack' && ready(skill));
  return attack ? Math.max(0, attack.manaCostWiki + reserve - c.mp) : 0;
}

/** Wybór umiejętności z automatycznym użyciem mikstury PE, gdy gotowej umiejętności brakuje PE. */
export function selectCombatSkillWithPotion(c: CharacterSave, skills: readonly CombatSkill[], clocks: Readonly<Record<string, number>>, effectiveMaxHp: number, effectiveMaxMp: number, at: number): { character: CharacterSave; skill: CombatSkill | null } {
  const skill = selectCombatSkill(c, skills, clocks, effectiveMaxHp);
  if (skill) return { character: c, skill };
  const drunk = drinkMpPotion(c, mpShortfallForReadySkill(c, skills, clocks, effectiveMaxHp), effectiveMaxMp);
  if (!drunk) return { character: c, skill: null };
  const character = { ...drunk.character, battleLog: addLog(drunk.character.battleLog, `🧪 ${drunk.potion.name}: +${drunk.restored} PE.`, 'heal', at), lootSession: recordSessionPotion(drunk.character.lootSession, drunk.potion.vnum, at) };
  return { character, skill: selectCombatSkill(character, skills, clocks, effectiveMaxHp) };
}

/** Y5: wypija Czerwoną Miksturę, gdy PŻ spadły poniżej progu z suwaka; zapis w logu i bilansie sesji. */
/**
 * Przed rozpoczęciem walki (polowanie „Walcz na żywo”, boss/Metin, Wieża Demonów): postać z 0 PŻ wypija Czerwone Mikstury
 * do 100% maks. PŻ i kończy odradzanie. Bez mikstur zwraca postać bez zmian (decyzja właściciela 19.12.2026).
 */
export function prepareHpForFight(c: CharacterSave, at: number): CharacterSave {
  const refill = refillHpFromZero(c, c.maxHp + characterBonuses(c, at).maxHp);
  if (!refill) return c;
  let lootSession = refill.character.lootSession;
  for (const row of refill.used) for (let i = 0; i < row.count; i++) lootSession = recordSessionPotion(lootSession, row.vnum, at);
  const text = `🧪 Przed walką: ${refill.used.map(row => `${row.name} ×${row.count}`).join(', ')} — +${refill.restored} PŻ.`;
  return {
    ...refill.character,
    lootSession,
    combatState: { ...refill.character.combatState, respawn: 0, playerPoisonTicksRemaining: 0, playerStunSeconds: 0 },
    battleLog: addLog(refill.character.battleLog, text, 'heal', at)
  };
}

export function autoDrinkHpPotion(c: CharacterSave, effectiveMaxHp: number, at: number): CharacterSave {
  const drunk = drinkHpPotion(c, effectiveMaxHp);
  if (!drunk) return c;
  return { ...drunk.character, battleLog: addLog(drunk.character.battleLog, `🧪 ${drunk.potion.name}: +${drunk.restored} PŻ.`, 'heal', at), lootSession: recordSessionPotion(drunk.character.lootSession, drunk.potion.vnum, at) };
}

/** Earliest finite expiry among equipped items (Infinity when nothing is timed). */
function nextEquipmentExpiry(c: CharacterSave): number {
  return Object.values(c.equipment ?? {}).reduce((earliest, item) =>
    item?.expiresAt !== undefined && Number.isFinite(item.expiresAt) ? Math.min(earliest, item.expiresAt) : earliest, Number.POSITIVE_INFINITY);
}

const expNeeded = expNeededForLevel;
const addLog = (log: BattleEvent[], text: string, kind: BattleEvent['kind'], at: number) => [...log, { at: new Date(at).toISOString(), text, kind }].slice(-30);

function resolveMobDefeat(
  character: CharacterSave,
  state: CharacterSave['combatState'],
  enemy: ReturnType<typeof enemyFor>,
  at: number,
  overlevelGap = OVERLEVEL_NO_REWARD_GAP
): CharacterSave {
  let c = { ...character };
  c.kills = addSafeIntegerCount(c.kills, 1);
  // Stage 18A: licznik Bestiariusza / Kolekcji Odkrywcy (tylko zapis odkrycia, bez wpływu na nagrody).
  if (c.targetMob) c.discovery = recordMobKill(c.discovery, c.targetMob.id);
  c = applyDragonSoulKillRecovery(c, at);
  const levelGap = c.targetMob?.level == null ? null : c.level - c.targetMob.level;
  // Mapa T1 (Przylądek Smoczego Ognia): nagrody do poz. 120 mimo granicy 20 poziomów — tylko przy ogólnej zasadzie,
  // nie w Wieży Demonów (własna granica).
  const mapException = overlevelGap === OVERLEVEL_NO_REWARD_GAP && mapGrantsRewardsDespiteLevelGap(c.level, c.targetMob?.id);
  const overleveled = levelGap !== null && levelGap >= overlevelGap && !mapException;
  // Decyzja właściciela 18.12.2026: przy przewadze poziomów nie ma też Yang (spójnie z EXP i dropem).
  const yangReward = overleveled ? 0 : rollYangReward(enemy.yangMin, enemy.yangMax);
  c.yang = addYangReward(c.yang, yangReward);
  if (overleveled) {
    c.battleLog = addLog(c.battleLog, `Pokonano ${enemy.name}. Różnica poziomów wynosi ${levelGap}; zgodnie z zasadą ${overlevelGap} poziomów nie przyznano EXP, Yang ani dropu.`, 'info', at);
  } else {
    const reward = rollMonsterExp(c, enemy.exp, at);
    // Stage 10A: na poziomie maksymalnym EXP nie jest naliczany — dziennik i bilans sesji nie pokazują fikcyjnego EXP.
    const cappedBefore = isAtLevelCap(c.level);
    c = grantExp(c, reward.exp, at);
    c.battleLog = addLog(c.battleLog, cappedBefore
      ? `Pokonano ${enemy.name}: +${yangReward} Yang (poziom maksymalny — bez EXP).`
      : `Pokonano ${enemy.name}: +${reward.exp} EXP${reward.doubled ? ' (podwójny EXP!)' : ''}, +${yangReward} Yang.`, 'reward', at);
    c.lootSession = recordSessionKill(c.lootSession, cappedBefore ? 0 : reward.exp, yangReward, at);
  }
  let questDrops: InventoryEntry[] = [];
  if (!overleveled && c.targetMob) {
    const result = rollMobDrops(c.inventory, c.targetMob, c.level, Math.random, Math.random, at, c.alchemy);
    c.inventory = result.inventory;
    questDrops = result.dropped;
    if (result.alchemy) c.alchemy = result.alchemy;
    if (result.dropped.length) {
      const summary = result.dropped.map(item => `${item.name} ×${item.quantity}`).join(', ');
      c.battleLog = addLog(c.battleLog, `🎁 Zdobyto: ${summary}.`, 'loot', at);
    }
    const isMetin = isMetinStoneName(c.targetMob.name);
    const scrollLoot = rollRefineScrollDrop(c.inventory, {
      source: isMetin ? 'metin' : 'mob',
      characterLevel: c.level,
      sourceLevel: c.targetMob.level
    }, Math.random() * 100, Math.random());
    c.inventory = scrollLoot.inventory;
    if (scrollLoot.dropped.length) {
      c.battleLog = addLog(c.battleLog, `📜 Zdobyto: ${scrollLoot.dropped[0].name} ×1.`, 'loot', at);
    }
    c.lootSession = recordLoot(c.lootSession, [...result.dropped, ...scrollLoot.dropped], at);
  }
  if (c.targetMob) {
    // Decyzja L1 (18.12.2026): przedmioty misji wypadają bez ograniczeń poziomu, gdy misja jest aktywna.
    const extraLoot: InventoryEntry[] = [];
    const activeStory = c.storyQuests?.activeQuestId ? STORY_QUESTS.find(quest => quest.id === c.storyQuests!.activeQuestId) : undefined;
    if (overleveled && activeStory?.objectiveType === 'collect' && activeStory.itemVnum !== undefined && activeStory.targetMobId === c.targetMob.id) {
      const questGroups = (c.targetMob.drops ?? [])
        .map(group => ({ ...group, entries: group.entries.filter(entry => entry.itemVnum === activeStory.itemVnum) }))
        .filter(group => group.entries.length > 0);
      const storyLoot = rollDropGroups(c.inventory, questGroups, c.level);
      c.inventory = storyLoot.inventory;
      questDrops = storyLoot.dropped;
      extraLoot.push(...storyLoot.dropped);
    }
    const special = [...rollBiologistQuestDrops(c.biologist, c.targetMob), ...(overleveled ? [] : [rollSoulStoneDrop(c.targetMob)].filter(drop => drop !== null))];
    for (const drop of special) {
      const entry: InventoryEntry = { id: '', name: drop.name, quantity: drop.quantity, source: 'server-proto', vnum: drop.vnum };
      c.inventory = addInventoryUnitSafely(c.inventory, entry);
      extraLoot.push({ ...entry, id: crypto.randomUUID() });
    }
    if (extraLoot.length) {
      c.battleLog = addLog(c.battleLog, `🎁 Zdobyto: ${extraLoot.map(item => `${item.name} ×${item.quantity}`).join(', ')}.`, 'loot', at);
      c.lootSession = recordLoot(c.lootSession, extraLoot, at);
    }
  }
  const campaignResult = recordCampaignKill(c.campaign, c.level);
  c.campaign = campaignResult.save;
  if (campaignResult.completed) {
    const campaignResultLevel = c.level;
    c = grantExp(c, campaignResult.completed.rewardExp, at);
    c.yang = addYangReward(c.yang, campaignResult.completed.rewardYang);
    c.battleLog = addLog(c.battleLog,
      `📖 Ukończono rozdział „${campaignResult.completed.title}”: ${expRewardText(campaignResultLevel, campaignResult.completed.rewardExp, String)} i +${campaignResult.completed.rewardYang} Yang.`,
      'reward', at);
  }
  const storyResult = recordStoryQuestKill(c.storyQuests, c.level, c.targetMob?.id ?? null, questDrops, c.inventory);
  c.storyQuests = storyResult.save;
  c.inventory = storyResult.inventory;
  if (storyResult.completed) {
    const storyResultLevel = c.level;
    c = grantExp(c, storyResult.completed.rewardExp, at);
    c.yang = addYangReward(c.yang, storyResult.completed.rewardYang);
    c.battleLog = addLog(c.battleLog,
      `📖 Ukończono zadanie „${storyResult.completed.title}”: ${expRewardText(storyResultLevel, storyResult.completed.rewardExp, String)} i +${storyResult.completed.rewardYang} Yang.`,
      'reward', at);
  }
  const sideQuestResult = recordSideQuestKill(c.sideQuests, c.targetMob?.id ?? null);
  c.sideQuests = sideQuestResult.save;
  if (sideQuestResult.completed) {
    const sideQuestResultLevel = c.level;
    c = grantExp(c, sideQuestResult.completed.rewardExp, at);
    c.yang = addYangReward(c.yang, sideQuestResult.completed.rewardYang);
    c.battleLog = addLog(c.battleLog,
      `📜 Ukończono zadanie poboczne „${sideQuestResult.completed.title}”: ${expRewardText(sideQuestResultLevel, sideQuestResult.completed.rewardExp, String)} i +${sideQuestResult.completed.rewardYang} Yang.`,
      'reward', at);
  }
  const huntResult = recordHuntQuestKill(c.huntQuests, c.targetMob?.id ?? -1);
  c.huntQuests = huntResult.save;
  if (huntResult.completed) {
    const huntResultLevel = c.level;
    c = grantExp(c, huntResult.completed.rewardExp, at);
    c.yang = addYangReward(c.yang, huntResult.completed.rewardYang);
    c.battleLog = addLog(c.battleLog,
      `📜 Ukończono zlecenie „Polowanie: ${huntResult.completed.mobName}”: ${expRewardText(huntResultLevel, huntResult.completed.rewardExp, String)} i +${huntResult.completed.rewardYang} Yang.`,
      'reward', at);
  }
  const achievementResult = evaluateAchievements(c);
  c.achievements = achievementResult.save;
  for (const achievement of achievementResult.unlocked) {
    c.battleLog = addLog(c.battleLog,
      `🏆 Odblokowano osiągnięcie „${achievement.title}”. Odbierz nagrodę w dzienniku dokonań.`,
      'info', at);
  }
  state.enemyHp = enemyFor(c.level, c.targetMob).hp;
  state.enemyClock = 0;
  state.enemyRegenClock = 0;
  // Enemy-bound effects must not carry over to the next mob after a kill.
  state.effectClock = 0;
  state.poisonSeconds = 0;
  state.burnSeconds = 0;
  state.slowSeconds = 0;
  state.stunSeconds = 0;
  return c;
}

export function simulate(
  character: CharacterSave,
  elapsedSeconds: number,
  now = Date.now(),
  options: { disableEnemyRegeneration?: boolean; overlevelGap?: number; disablePlayerRegeneration?: boolean; towerFight?: boolean } = {}
): CharacterSave {
  const seconds = Number.isFinite(elapsedSeconds)
    ? Math.max(0, Math.min(Math.floor(elapsedSeconds), IDLE_BALANCE.offlineCapSeconds))
    : 0;
  let c: CharacterSave = { ...character, battleLog: [...character.battleLog], inventory: character.inventory.filter(item => isAvailableItemData({ id: item.vnum, name: item.name }) && (item.vnum === DRAGON_SOUL_FRAGMENT_VNUM || item.expiresAt === undefined || item.expiresAt > now || dragonSoulStoneForVnum(item.vnum) !== null)) };
  // Items that expired before this window are removed up front; items expiring inside it keep
  // working until their own expiry second (offline must match online, second by second).
  const expiredGear = removeExpiredEquipment(c.equipment, now - seconds * 1000);
  if (expiredGear.expired.length) {
    c = { ...c, equipment: expiredGear.equipment };
    for (const item of expiredGear.expired) c.battleLog = addLog(c.battleLog, `Wygasł czasowy przedmiot: ${item.name}.`, 'info', now);
  }
  if (c.targetMob && !['MONSTER', 'STONE'].includes(c.targetMob.mobType?.toUpperCase() ?? '')) {
    c = {
      ...c,
      targetMob: null,
      huntGroup: null,
      combatState: { ...c.combatState, enemyHp: enemyFor(c.level).hp, playerClock: 0, enemyClock: 0, enemyRegenClock: 0 },
      battleLog: addLog(c.battleLog, `Cel „${c.targetMob.name}” nie jest potworem ani kamieniem Metin. Przywrócono treningowy cel walki.`, 'info', now)
    };
  }
  const migratedFragments = autoConvertDragonSoulFragments(c.inventory, c.alchemy, c.level, now);
  if (migratedFragments.corCreated > 0) {
    c.inventory = migratedFragments.inventory;
    c.alchemy = migratedFragments.alchemy;
    c.battleLog = addLog(c.battleLog, `Smocza Alchemia: automatycznie utworzono ${migratedFragments.corCreated} Cor Draconis z odłamków.`, 'loot', now);
  }
  const activeSkill = skillForSpecialization(c.specializationId);
  const activeSkills = skillsForSpecialization(c.specializationId);
  const state = { ...c.combatState, skillClocks: { ...(c.combatState.skillClocks ?? {}) } };
  if (activeSkill && state.skillClocks[activeSkill.id] === undefined) state.skillClocks[activeSkill.id] = state.skillClock ?? 0;
  if (!Number.isFinite(state.enemyHp) || state.enemyHp <= 0) state.enemyHp = enemyFor(c.level, c.targetMob).hp;
  const overlevelGap = Number.isSafeInteger(options.overlevelGap) && options.overlevelGap! > 0 ? options.overlevelGap! : OVERLEVEL_NO_REWARD_GAP;
  const offline = seconds > 8;
  let equipmentExpiryAt = nextEquipmentExpiry(c);
  const resetEnemyEncounter = () => {
    state.enemyHp = enemyFor(c.level, c.targetMob).hp;
    state.enemyClock = 0;
    state.enemyRegenClock = 0;
    state.effectClock = 0;
    state.poisonSeconds = 0;
    state.burnSeconds = 0;
    state.slowSeconds = 0;
    state.stunSeconds = 0;
  };
  // Stage 14: grupa 3 przeciwników. Aktywny przeciwnik to nadal `targetMob` + `state` (ta sama logika walki, łupu
  // i misji); pozostali członkowie grupy atakują postać i obrywają od umiejętności obszarowych.
  const group: HuntGroupSave | null = c.huntGroup && Array.isArray(c.huntGroup.targets) && c.huntGroup.targets.length
    ? { targets: c.huntGroup.targets, members: (c.huntGroup.members ?? []).map(member => ({ ...member })), respawn: Math.max(0, c.huntGroup.respawn ?? 0) }
    : null;
  const groupActive = () => !!group && !!c.targetMob && group.targets.some(target => target.id === c.targetMob!.id);
  const groupTarget = (id: number) => group?.targets.find(target => target.id === id) ?? null;
  const rebuildGroup = () => {
    if (!group) return;
    const fresh = createHuntGroup(group.targets);
    if (!fresh) return;
    c.targetMob = fresh.targetMob;
    group.members = fresh.huntGroup.members;
    group.respawn = 0;
    resetEnemyEncounter();
  };
  /** Rozlicza pokonanie członka grupy tą samą funkcją co aktywnego celu (EXP, Yang, łup, misje), bez ruszania aktywnego celu. */
  const defeatGroupMember = (member: HuntGroupMemberSave, at: number) => {
    const target = groupTarget(member.targetId);
    if (!group || !target) return;
    group.members = group.members.filter(row => row !== member);
    const focus = c.targetMob;
    const scratch = { ...state };
    c = resolveMobDefeat({ ...c, targetMob: target }, scratch, enemyFor(c.level, target), at, overlevelGap);
    c.targetMob = focus;
  };
  /** Pokonanie aktywnego celu; w grupie aktywnym celem zostaje kolejny żywy członek, a po ostatnim — przerwa i nowa grupa. */
  const defeatFocus = (enemy: ReturnType<typeof enemyFor>, at: number) => {
    const inGroup = groupActive();
    c = resolveMobDefeat(c, state, enemy, at, overlevelGap);
    if (!inGroup || !group) return;
    const next = group.members.shift();
    const target = next ? groupTarget(next.targetId) : null;
    if (next && target) {
      c.targetMob = target;
      state.enemyHp = Math.max(1, Math.min(next.hp, target.hp));
      state.enemyClock = next.enemyClock;
      state.enemyRegenClock = 0;
      return;
    }
    group.respawn = HUNT_GROUP_RESPAWN_SECONDS;
    c.targetMob = group.targets[0];
    resetEnemyEncounter();
  };
  // Player death: 5 s respawn. The opponent recovers fully (as in Metin2 after the attacker falls),
  // so dying cannot be used as a free full heal while the enemy keeps its lost HP.
  const defeatPlayer = (text: string, at: number) => {
    c.hp = 0; state.playerPoisonTicksRemaining = 0; state.playerStunSeconds = 0; state.respawn = IDLE_BALANCE.respawnSeconds;
    resetEnemyEncounter();
    if (groupActive()) rebuildGroup();
    c.battleLog = addLog(c.battleLog, text, 'death', at);
  };
  for (let s = 0; s < seconds; s++) {
    const t = now - (seconds - s) * 1000;
    if (t >= equipmentExpiryAt) {
      const expiredNow = removeExpiredEquipment(c.equipment, t);
      if (expiredNow.expired.length) {
        c = { ...c, equipment: expiredNow.equipment };
        for (const item of expiredNow.expired) c.battleLog = addLog(c.battleLog, `Wygasł czasowy przedmiot: ${item.name}.`, 'info', t);
      }
      equipmentExpiryAt = nextEquipmentExpiry(c);
    }
    const effectiveMaxHp = c.maxHp + characterBonuses(c, t).maxHp;
    if (c.hp > effectiveMaxHp) c.hp = effectiveMaxHp;
    if (!c.activeBossFight) {
      state.mpRegenClock = (state.mpRegenClock ?? 0) + 1 + regenBonusPercent(c, 'SP_REGEN', t) / 100;
      if (state.mpRegenClock >= IDLE_BALANCE.mpRegenEvery) {
        state.mpRegenClock = Math.min(IDLE_BALANCE.mpRegenEvery, state.mpRegenClock - IDLE_BALANCE.mpRegenEvery);
        c.mp = Math.min(c.maxMp + characterBonuses(c, t).maxMp, c.mp + 1);
      }
      // Decyzja właściciela 18.12.2026: powolna regeneracja PŻ (1% maks. PŻ co 10 s) w zwykłym polowaniu,
      // na wyprawie i przy wyłączonej walce. Nie działa w trakcie odrodzenia, w walce z bossem ani w Wieży Demonów.
      if (!options.disablePlayerRegeneration && c.hp > 0 && (state.respawn ?? 0) <= 0) {
        state.hpRegenClock = (state.hpRegenClock ?? 0) + 1 + regenBonusPercent(c, 'HP_REGEN', t) / 100;
        if (state.hpRegenClock >= IDLE_BALANCE.hpRegenEvery) {
          state.hpRegenClock = Math.min(IDLE_BALANCE.hpRegenEvery, state.hpRegenClock - IDLE_BALANCE.hpRegenEvery);
          const maxHp = c.maxHp + characterBonuses(c, t).maxHp;
          if (c.hp < maxHp) c.hp = Math.min(maxHp, c.hp + Math.max(1, Math.floor(maxHp * IDLE_BALANCE.hpRegenPercent / 100)));
        }
      }
    }
    if (c.expedition && t >= c.expedition.endsAt) {
      const expedition = c.expedition;
      const rewards = expeditionRewards(c.level, expedition.durationSeconds, expedition.difficulty);
      const rewardExp = rewards.exp;
      const rewardYang = rewards.yang;
      const expeditionLevel = c.level;
      c = grantExp(c, rewardExp, t);
      c.yang = addYangReward(c.yang, rewardYang);
      // Decyzja L2 (18.12.2026): jedno losowanie bonusu (20%) za każde rozpoczęte pełne 30 minut wyprawy.
      const bonusRewards: string[] = [];
      for (let attempt = 0; attempt < expeditionBonusRolls(expedition.durationSeconds); attempt++) {
        const bonus = applyExpeditionBonusReward(c, expedition, t);
        c = bonus.character;
        if (bonus.reward) bonusRewards.push(bonus.reward);
      }
      c.expedition = null;
      c.battleLog = addLog(c.battleLog, `Zakończono wyprawę „${expedition.name}”: ${expRewardText(expeditionLevel, rewardExp, String)}, +${rewardYang} Yang${bonusRewards.length ? ` oraz bonus: ${bonusRewards.join(', ')}` : ''}.`, 'reward', t);
    }
    if (c.expedition) continue;
    if (c.activeBossFight) continue; // boss hunt replaces normal training combat
    // Jedna aktywność naraz (decyzja właściciela 20.12.2026): w trakcie runu Wieży Demonów polowanie czeka.
    if (c.demonTower?.status === 'active' && !options.towerFight) continue;
    if (!c.autoCombat) continue;
    if (state.respawn > 0) { state.respawn--; if (state.respawn === 0) c.hp = c.maxHp + characterBonuses(c, t).maxHp; continue; }
    // A character can reach 0 HP outside this loop (e.g. a boss killed by reflect on the same hit).
    // It must not keep fighting at 0 HP: start the regular respawn instead.
    if (!(c.hp > 0)) { defeatPlayer('Postać nie ma punktów życia. Odzyskuje siły i wraca do treningu.', t); continue; }
    if (group && group.respawn > 0 && groupActive()) {
      group.respawn--;
      if (group.respawn === 0) { rebuildGroup(); c.battleLog = addLog(c.battleLog, 'Nadciąga kolejna grupa przeciwników.', 'info', t); }
      continue;
    }
    if ((state.playerStunSeconds ?? 0) > 0) state.playerStunSeconds = Math.max(0, state.playerStunSeconds! - 1);
    if ((state.playerPoisonTicksRemaining ?? 0) > 0) {
      state.playerPoisonClock = (state.playerPoisonClock ?? 0) + 1;
      if (state.playerPoisonClock >= 3) {
        state.playerPoisonClock = 0;
        state.playerPoisonTicksRemaining = Math.max(0, state.playerPoisonTicksRemaining! - 1);
        const poisonRate = Math.max(0, 50 - equipmentApplyResistance(c, 'APPLY_POISON_REDUCE'));
        const poisonDamage = Math.floor((c.maxHp + characterBonuses(c, t).maxHp) * poisonRate / 1000);
        if (poisonDamage > 0) {
          c.hp = Math.max(0, c.hp - poisonDamage);
          c.battleLog = addLog(c.battleLog, `☠️ Trucizna odbiera Ci ${poisonDamage} PŻ.`, 'hit', t);
        }
        if (c.hp <= 0) {
          defeatPlayer('Postać została pokonana przez truciznę. Odzyskuje siły i wraca do treningu.', t);
          continue;
        }
        c = autoDrinkHpPotion(c, c.maxHp + characterBonuses(c, t).maxHp, t);
      }
    }
    const enemy = enemyFor(c.level, c.targetMob); const gear = characterBonuses(c, t); state.enemyHp = Math.min(state.enemyHp, enemy.hp);
    if (c.targetMob && state.enemyHp < enemy.hp && (state.poisonSeconds ?? 0) <= 0) {
      const regenCycle = Number.isSafeInteger(c.targetMob.regenCycle) ? Math.max(1, c.targetMob.regenCycle!) : 0;
      const regenPercent = Number.isSafeInteger(c.targetMob.regenPercent) ? Math.max(0, c.targetMob.regenPercent!) : 0;
      if (!options.disableEnemyRegeneration && regenCycle > 0) {
        state.enemyRegenClock = (state.enemyRegenClock ?? 0) + 1;
        if (state.enemyRegenClock >= regenCycle) {
          state.enemyRegenClock = 0;
          const restoredHp = Math.max(1, Math.floor(enemy.hp * regenPercent / 100));
          state.enemyHp = Math.min(enemy.hp, state.enemyHp + restoredHp);
        }
      } else {
        state.enemyRegenClock = 0;
      }
    } else {
      state.enemyRegenClock = 0;
    }
    // Keep the fractional remainder between attacks so attack-speed bonuses below +100% matter.
    // Capped at two attack intervals: at most one attack per second, no burst after a stun.
    state.playerClock = Math.min(state.playerClock + Math.max(0.01, (100 + gear.attackSpeedPercent) / 100), IDLE_BALANCE.playerAttackEvery * 2); state.enemyClock++; state.skillClock++;
    state.effectClock = (state.effectClock ?? 0) + 1;
    if (state.stunSeconds && state.stunSeconds > 0) state.stunSeconds--;
    if (state.slowSeconds && state.slowSeconds > 0) state.slowSeconds--;
    let enemyDefeated = false;
    if (state.effectClock >= 3) {
      state.effectClock = 0;
      if ((state.poisonSeconds ?? 0) > 0) { const dot = Math.max(1, Math.floor(enemy.hp * 0.015)); state.enemyHp -= dot; c.battleLog = addLog(c.battleLog, `☠️ Trucizna zadaje ${dot} obrażeń.`, 'hit', t); }
      if ((state.burnSeconds ?? 0) > 0) { const dot = Math.max(1, Math.floor(enemy.hp * 0.02)); state.enemyHp -= dot; c.battleLog = addLog(c.battleLog, `🔥 Ogień zadaje ${dot} obrażeń.`, 'hit', t); }
      if (state.enemyHp <= 0) {
        enemyDefeated = true;
        defeatFocus(enemy, t);
      }
    }
    if ((state.poisonSeconds ?? 0) > 0) state.poisonSeconds = Math.max(0, state.poisonSeconds! - 1);
    if ((state.burnSeconds ?? 0) > 0) state.burnSeconds = Math.max(0, state.burnSeconds! - 1);
    for (const candidate of activeSkills) if (candidate.role !== 'passive' && candidate.cooldownSeconds !== null && skillProgressFor(c, candidate).basicPoints > 0) state.skillClocks![candidate.id] = (state.skillClocks![candidate.id] ?? 0) + 1;
    if (!enemyDefeated && state.playerClock >= IDLE_BALANCE.playerAttackEvery && (state.playerStunSeconds ?? 0) <= 0) {
      state.playerClock = Math.max(0, state.playerClock - IDLE_BALANCE.playerAttackEvery);
      const selection = selectCombatSkillWithPotion(c, activeSkills, state.skillClocks!, c.maxHp + gear.maxHp, c.maxMp + gear.maxMp, t);
      c = selection.character;
      const skill = selection.skill;
      const skillProgress = skill ? skillProgressFor(c, skill) : null;
      if (skill && skillProgress) {
        state.skillClocks![skill.id] = 0;
        if (skill.id === activeSkill?.id) state.skillClock = 0;
        c.mp -= skill.manaCostWiki;
        c.battleLog = addLog(c.battleLog, `Użyto umiejętności: ${skill.name} (-${skill.manaCostWiki} PE).`, 'hit', t);
      }
      const effectiveMagicAttack = c.magicAttack + gear.magicAttack;
      if (skill?.role === 'heal') {
        const beforeHeal = c.hp;
        c.hp = Math.min(c.maxHp + gear.maxHp, c.hp + healSkillAmount(effectiveMagicAttack, skillProgress?.basicPoints ?? 0));
        const healed = c.hp - beforeHeal;
        if (healed > 0) c.battleLog = addLog(c.battleLog, `✚ Leczenie: odzyskano ${healed} PŻ.`, 'heal', t);
      }
      const penetrateChance = metin2CombatChance(gear.penetrateChance);
      // Penetration ignores defence; magical skills already ignore it, so only physical hits roll it.
      const physicalHit = !(skill?.role === 'attack' && skill.damageType === 'magical');
      const penetrates = physicalHit && penetrateChance > 0 && Math.random() * 100 < penetrateChance;
      let damage = playerHitBaseDamage({ c, gear, skill, skillProgress, enemy, target: c.targetMob, penetrates });
      if (penetrates) c.battleLog = addLog(c.battleLog, '🛡️ Przebicie obrony przeciwnika!', 'info', t);
      if (skill?.role === 'attack') {
        const signature = (skill.name + ' ' + skill.effect).toLowerCase();
        if (/truj|otruc|trucizn/.test(signature) && Math.random() < 0.22) { state.poisonSeconds = Math.max(state.poisonSeconds ?? 0, 12); c.battleLog = addLog(c.battleLog, `☠️ ${enemy.name} został zatruty!`, 'hit', t); }
        if (/ognist|ogień|ognia|płomien/.test(signature) && Math.random() < 0.2) { state.burnSeconds = Math.max(state.burnSeconds ?? 0, 9); c.battleLog = addLog(c.battleLog, `🔥 ${enemy.name} został podpalony!`, 'hit', t); }
        if (/spowoln/.test(signature) && Math.random() < 0.2) { state.slowSeconds = Math.max(state.slowSeconds ?? 0, 6); c.battleLog = addLog(c.battleLog, `🐌 ${enemy.name} został spowolniony!`, 'hit', t); }
      }
      const skillSignature = skill?.role === 'attack' ? (skill.name + ' ' + skill.effect).toLowerCase() : '';
      const skillStunChance = /omdlen|ogłus|stun/.test(skillSignature) ? 0.18 : 0;
      const stunChance = Math.max(0, Math.min(1, skillStunChance + gear.stunChance / 100));
      if (stunChance > 0 && Math.random() < stunChance) { state.stunSeconds = Math.max(state.stunSeconds ?? 0, 2); c.battleLog = addLog(c.battleLog, `💫 ${enemy.name} został ogłuszony!`, 'hit', t); }
      damage = Math.floor(damage * (1 + mobRaceDamageBonus(c, c.targetMob ?? { id: 0, name: enemy.name, level: null, hp: enemy.hp, damageMin: enemy.attack, damageMax: enemy.attack, defense: enemy.defense, exp: enemy.exp, goldMin: enemy.yangMin, goldMax: enemy.yangMax }, t) / 100));
      const criticalChance = playerCriticalChance(gear, skillProgress);
      const critical = Math.random() < criticalChance;
      if (critical) { damage = Math.floor(damage * 2); c.battleLog = addLog(c.battleLog, `💥 CIOS KRYTYCZNY: ${damage} obrażeń przeciwnikowi.`, 'critical', t); }
      else c.battleLog = addLog(c.battleLog, `⚔️ Zadajesz ${damage} obrażeń przeciwnikowi.`, 'damage', t);
      if (isAreaSkill(skill) && groupActive() && group!.members.length) {
        // Umiejętność obszarowa: ten sam wzór obrażeń, liczony dla statystyk każdego członka grupy.
        let hits = 0;
        for (const member of [...group!.members]) {
          const target = groupTarget(member.targetId);
          if (!target) continue;
          let areaDamage = playerHitBaseDamage({ c, gear, skill, skillProgress, enemy: enemyFor(c.level, target), target, penetrates });
          areaDamage = Math.floor(areaDamage * (1 + mobRaceDamageBonus(c, target, t) / 100));
          if (critical) areaDamage = Math.floor(areaDamage * 2);
          member.hp -= areaDamage;
          hits++;
          if (member.hp <= 0) defeatGroupMember(member, t);
        }
        if (hits) c.battleLog = addLog(c.battleLog, `🌀 ${skill!.name} trafia także ${hits} ${hits === 1 ? 'przeciwnika' : 'przeciwników'} z grupy.`, 'damage', t);
      }
      c = applyDragonSoulSteal(c, Math.min(damage, Math.max(0, state.enemyHp)), t);
      state.enemyHp -= damage;
      if (state.enemyHp <= 0) {
        enemyDefeated = true;
        defeatFocus(enemy, t);
      }
    }
    // Atak przeciwnika na postać — wspólny dla aktywnego celu i pozostałych członków grupy (Stage 14).
    const enemyStrike = (enemy: ReturnType<typeof enemyFor>, target: MobCombatTarget | null | undefined, onReflect: (reflected: number) => void) => {
      const battleType = String(enemy.battleType).toUpperCase();
      const magicEnemy = battleType === 'MAGIC';
      const rangedEnemy = battleType === 'RANGE';
      const specialEnemy = battleType === 'SPECIAL';
      const defensiveBonuses = characterBonuses(c, t);
      const blockChance = Math.max(0, Math.min(100, defensiveBonuses.blockChance));
      const dodgeChance = Math.max(0, Math.min(100, defensiveBonuses.dodge));
      const enchant = target?.enchant;
      if (!specialEnemy && enchant) {
        const poisonChance = Math.max(0, Math.min(100, enchant.poison ?? 0));
        if (poisonChance > 0 && (state.playerPoisonTicksRemaining ?? 0) <= 0 && Math.random() * 100 < poisonChance) {
          const levelGap = target?.level == null ? 0 : c.level - target.level;
          const levelAdjust = levelGap > 0 ? POISON_LEVEL_ADJUST[Math.min(8, levelGap)] : 100;
          if (levelGap <= 0 || Math.random() * 100 < levelAdjust) {
            state.playerPoisonTicksRemaining = 10;
            state.playerPoisonClock = 2;
            c.battleLog = addLog(c.battleLog, `☠️ ${enemy.name} zatruwa Cię!`, 'hit', t);
          }
        }
        const stunChance = Math.max(0, Math.min(100, enchant.stun ?? 0));
        if (stunChance > 0 && (state.playerStunSeconds ?? 0) <= 0 && Math.random() * 100 < stunChance) {
          state.playerStunSeconds = 2;
          c.battleLog = addLog(c.battleLog, `💫 ${enemy.name} ogłusza Cię!`, 'hit', t);
        }
      }
      const blocked = !magicEnemy && !rangedEnemy && !specialEnemy && blockChance > 0 && Math.random() * 100 < blockChance;
      const dodged = rangedEnemy && dodgeChance > 0 && Math.random() * 100 < dodgeChance;
      if (blocked || dodged) {
        c.battleLog = addLog(c.battleLog, blocked ? '🛡️ Zablokowano atak przeciwnika!' : '💨 Uniknięto ataku dystansowego!', 'info', t);
      } else if (!specialEnemy) {
        const incomingDefense = magicEnemy ? c.magicDefense + gear.magicDefense : c.defense + gear.defense;
        let rawDamage = Math.max(1, enemy.attack - incomingDefense);
        if (enchant) {
          const penetrateChance = combatChanceAfterResistance(enchant.penetrate ?? 0, defensiveBonuses.resistPenetrateChance);
          const criticalChance = combatChanceAfterResistance(enchant.critical ?? 0, defensiveBonuses.resistCriticalChance);
          const penetrates = penetrateChance > 0 && Math.random() * 100 < penetrateChance;
          const critical = criticalChance > 0 && Math.random() * 100 < criticalChance;
          if (penetrates) {
            rawDamage += c.defense + gear.defense;
            c.battleLog = addLog(c.battleLog, `🛡️ ${enemy.name} przebija Twoją obronę!`, 'info', t);
          }
          if (critical) {
            rawDamage = Math.floor(rawDamage * 2);
            c.battleLog = addLog(c.battleLog, `💥 ${enemy.name} zadaje cios krytyczny!`, 'critical', t);
          }
        }
        const attackResistance = magicEnemy
          ? equipmentApplyResistance(c, 'APPLY_RESIST_MAGIC')
          : rangedEnemy ? equipmentApplyResistance(c, 'APPLY_RESIST_BOW') : 0;
        const resistedDamage = applyMobWeaponResistance(rawDamage, attackResistance);
        const elementalDamage = target ? applyMobElementResistance(resistedDamage, mobElementResistance(c, target)) : resistedDamage;
        const totalDamageReduction = Math.min(90, defensiveBonuses.monsterDamageReductionPercent + defensiveBonuses.normalHitDefendBonusPercent);
        const damage = elementalDamage <= 0 ? 0 : Math.max(1, Math.floor(elementalDamage * (1 - totalDamageReduction / 100)));
        c.hp -= damage;
        if (!magicEnemy && !rangedEnemy && !specialEnemy && damage > 0 && defensiveBonuses.reflectMeleePercent > 0) {
          const reflected = Math.floor(damage * defensiveBonuses.reflectMeleePercent / 100);
          if (reflected > 0) {
            c.battleLog = addLog(c.battleLog, `🔁 Odbijasz ${reflected} obrażeń w ${enemy.name}.`, 'hit', t);
            onReflect(reflected);
          }
        }
        c.battleLog = addLog(c.battleLog, `🩸 ${enemy.name} zadaje Ci ${damage} obrażeń.`, 'hit', t);
      }
    };
    if (!enemyDefeated && (state.stunSeconds ?? 0) <= 0 && state.enemyClock >= (state.slowSeconds && state.slowSeconds > 0 ? IDLE_BALANCE.enemyAttackEvery + 2 : IDLE_BALANCE.enemyAttackEvery)) {
      state.enemyClock = 0;
      enemyStrike(enemy, c.targetMob, reflected => {
        state.enemyHp = Math.max(0, state.enemyHp - reflected);
        if (state.enemyHp <= 0) { enemyDefeated = true; defeatFocus(enemy, t); }
      });
      if (c.hp <= 0) defeatPlayer('Postać została pokonana. Odzyskuje siły i wraca do treningu.', t);
      else c = autoDrinkHpPotion(c, c.maxHp + characterBonuses(c, t).maxHp, t);
    }
    // Pozostali członkowie grupy atakują postać we własnym rytmie (bez regeneracji PŻ w oczekiwaniu).
    if (groupActive() && group!.members.length && c.hp > 0 && (state.respawn ?? 0) <= 0) {
      for (const member of [...group!.members]) {
        if (!group!.members.includes(member) || c.hp <= 0) continue;
        const target = groupTarget(member.targetId);
        if (!target) continue;
        member.enemyClock += 1;
        if (member.enemyClock < IDLE_BALANCE.enemyAttackEvery) continue;
        member.enemyClock = 0;
        enemyStrike(enemyFor(c.level, target), target, reflected => {
          member.hp -= reflected;
          if (member.hp <= 0) defeatGroupMember(member, t);
        });
        if (c.hp <= 0) defeatPlayer('Postać została pokonana. Odzyskuje siły i wraca do treningu.', t);
        else c = autoDrinkHpPotion(c, c.maxHp + characterBonuses(c, t).maxHp, t);
      }
    }
  }
  c.combatState = state;
  if (group) c.huntGroup = group;
  if (!c.activeBossFight) c.lastSimulatedAt = nextSimulationWatermark(character.lastSimulatedAt, seconds, now);
  if (offline && seconds > 0) {
    const previousOfflineSeconds = Number.isSafeInteger(c.totalOfflineSeconds) ? Math.max(0, c.totalOfflineSeconds) : 0;
    c.totalOfflineSeconds = Math.min(Number.MAX_SAFE_INTEGER, previousOfflineSeconds + seconds);
    c.battleLog = addLog(c.battleLog, `Rozliczono ${formatDuration(seconds)} postępu offline.`, 'info', now);
  }
  return c;
}
/** Number of level-ups affordable with `exp`. Cost per level is strictly increasing, so the loop is bounded
 *  (≤74 linear steps, then cubic growth exhausts any safe-integer EXP within a few thousand levels). */
function levelsAffordableWithExp(level: number, exp: number): { levels: number; spent: number } {
  let levels = 0;
  let spent = 0;
  let current = level;
  while (current < MAX_CHARACTER_LEVEL) {
    const cost = expNeeded(current);
    if (!Number.isSafeInteger(cost) || spent + cost > exp) break;
    spent += cost;
    current += 1;
    levels += 1;
  }
  return { levels, spent };
}

export function grantExp(c: CharacterSave, amount: number, at: number): CharacterSave {
  const currentExp = Number.isSafeInteger(c.exp) ? Math.max(0, c.exp) : 0;
  const safeAmount = Number.isSafeInteger(amount) ? Math.max(0, amount) : 0;
  const safeLevel = Number.isSafeInteger(c.level) && c.level >= 1 ? c.level : 1;
  const previousLevel = safeLevel;
  const availableExp = Math.min(Number.MAX_SAFE_INTEGER, currentExp + safeAmount);
  const { levels: levelsGained, spent: spentExp } = levelsAffordableWithExp(safeLevel, availableExp);
  // D-C1: na maksymalnym poziomie EXP nie jest naliczany (pasek pozostaje pusty z napisem „poziom maksymalny”).
  const remainingExp = isAtLevelCap(safeLevel + levelsGained) ? 0 : availableExp - spentExp;
  const earnedStatusPoints = Math.max(0, statusPointsForLevel(safeLevel + levelsGained) - statusPointsForLevel(safeLevel));
  const next: CharacterSave = {
    ...c,
    level: safeLevel + levelsGained,
    exp: remainingExp,
    skillPoints: Math.min(119, (Number.isSafeInteger(c.skillPoints) ? Math.max(0, c.skillPoints) : 0) + levelsGained),
    statusPoints: Math.min(270, (Number.isSafeInteger(c.statusPoints) ? Math.max(0, c.statusPoints) : 0) + earnedStatusPoints),
    maxHp: c.maxHp + levelsGained * 12,
    maxMp: c.maxMp + levelsGained * IDLE_BALANCE.mpPerLevel,
    attack: c.attack + levelsGained * 2,
    defense: c.defense + levelsGained,
    magicAttack: c.magicAttack + levelsGained * 2,
    magicDefense: c.magicDefense + levelsGained
  };
  if (levelsGained > 0) {
    const bonuses = characterBonuses(next, at);
    next.hp = next.maxHp + bonuses.maxHp;
    next.mp = Math.min(next.maxMp + bonuses.maxMp, c.mp + levelsGained * IDLE_BALANCE.mpPerLevel);
    const loggedLevels = Math.min(levelsGained, 30);
    const levelEvents = Array.from({ length: loggedLevels }, (_, index) => ({
      at: new Date(at).toISOString(),
      text: `Awans na poziom ${next.level - loggedLevels + index + 1}! Statystyki wzrosły.`,
      kind: 'level' as const
    }));
    next.battleLog = [...c.battleLog, ...levelEvents].slice(-30);
  }
  if (previousLevel < 30 && next.level >= 30) {
    const converted = autoConvertDragonSoulFragments(next.inventory, next.alchemy, next.level, at);
    next.inventory = converted.inventory;
    next.alchemy = converted.alchemy;
    if (converted.corCreated > 0) next.battleLog = addLog(next.battleLog, `Smocza Alchemia: automatycznie utworzono ${converted.corCreated} Cor Draconis z odłamków.`, 'loot', at);
  }
  return next;
}
export const EXPEDITION_DIFFICULTIES = {
  normal: { label: 'Normalna', minLevel: 1, rewardMultiplier: 1 },
  hard: { label: 'Trudna', minLevel: 20, rewardMultiplier: 1.25 },
  elite: { label: 'Elitarna', minLevel: 40, rewardMultiplier: 1.5 }
} as const;
export const EXPEDITION_KINDS = {
  training: 'Trening',
  exploration: 'Eksploracja',
  hunt: 'Polowanie'
} as const;

export function expeditionRewards(level: number, durationSeconds: number, difficulty: keyof typeof EXPEDITION_DIFFICULTIES = 'normal') {
  const safeLevel = Number.isSafeInteger(level) ? Math.max(1, level) : 1;
  const safeDuration = Number.isSafeInteger(durationSeconds) ? Math.max(60, durationSeconds) : 60;
  const minutes = Math.max(1, Math.floor(safeDuration / 60));
  const safeDifficulty = Object.prototype.hasOwnProperty.call(EXPEDITION_DIFFICULTIES, difficulty) ? difficulty : 'normal';
  const multiplier = EXPEDITION_DIFFICULTIES[safeDifficulty].rewardMultiplier;
  const safeReward = (value: number) => Number.isFinite(value) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value))) : Number.MAX_SAFE_INTEGER;
  return {
    exp: safeReward(minutes * (8 + safeLevel * 2) * multiplier),
    yang: safeReward(minutes * (3 + safeLevel) * multiplier)
  };
}

export const EXPEDITION_BONUS_DROP_CHANCE = 0.20;
export const EXPEDITION_BONUS_ROLL_SECONDS = 30 * 60;
/** Liczba losowań bonusu wyprawy: jedno za każde pełne 30 minut (co najmniej jedno, najwyżej 48). */
export function expeditionBonusRolls(durationSeconds: number): number {
  const seconds = Number.isSafeInteger(durationSeconds) && durationSeconds > 0 ? durationSeconds : 0;
  return Math.max(1, Math.min(48, Math.floor(seconds / EXPEDITION_BONUS_ROLL_SECONDS)));
}
const EXPEDITION_BONUS_ITEMS: Record<keyof typeof EXPEDITION_KINDS, { vnum?: number; name: string; source?: 'server-proto' | 'game-balance' }[]> = {
  training: [
    { vnum: 71094, name: 'Rada Pustelnika' },
    { vnum: 71001, name: 'Zwój Egzorcyzmu' },
    { vnum: 30006, name: 'Ząb Orka' },
    { vnum: 30047, name: 'Księga Klątw' },
    { vnum: 30220, name: 'Kamień Duszy Jinunggyi' },
    { name: 'Skrzynia Zwierzaka', source: 'game-balance' }
  ],
  exploration: [
    { vnum: 30015, name: 'Pamiątka Po Demonie' },
    { vnum: 30060, name: 'Język Żaby' },
    { vnum: 30165, name: 'Konar Zelkova' },
    { vnum: 71026, name: 'Magiczny Metal' },
    { vnum: 30221, name: 'Świątynny Kamień Duszy' },
    { vnum: 30050, name: 'Matowy Lód' },
    { vnum: 30167, name: 'Czerw. Konar Duchodrzewa' },
    { vnum: 30270, name: 'Odłamek Smocz. Kamienia' },
    { vnum: 110000, name: 'Surowy Smoczy Diament' },
    { vnum: 120000, name: 'Surowy Smoczy Rubin' },
    { vnum: 130000, name: 'Surowy Smoczy Jadeit' },
    { vnum: 140000, name: 'Surowy Smoczy Szafir' },
    { vnum: 150000, name: 'Surowy Smoczy Granat' },
    { vnum: 160000, name: 'Surowy Smoczy Onyks' },
    { name: 'Skrzynia Zwierzaka', source: 'game-balance' }
  ],
  hunt: [
    { vnum: 71026, name: 'Magiczny Metal' },
    { vnum: 71094, name: 'Rada Pustelnika' },
    { vnum: 71001, name: 'Zwój Egzorcyzmu' },
    { vnum: 30086, name: 'Pamiątka Po Demonie+' },
    { vnum: 30166, name: 'Certyfikat Tugyisa' },
    { vnum: 30168, name: 'Notatka Przywódcy' },
    { vnum: 30270, name: 'Odłamek Smocz. Kamienia' },
    { vnum: 110000, name: 'Surowy Smoczy Diament' },
    { vnum: 120000, name: 'Surowy Smoczy Rubin' },
    { vnum: 130000, name: 'Surowy Smoczy Jadeit' },
    { vnum: 140000, name: 'Surowy Smoczy Szafir' },
    { vnum: 150000, name: 'Surowy Smoczy Granat' },
    { vnum: 160000, name: 'Surowy Smoczy Onyks' },
    { name: 'Skrzynia Zwierzaka', source: 'game-balance' }
  ]
};

export function applyExpeditionBonusReward(c: CharacterSave, expedition: ExpeditionSave, at: number, random = Math.random): { character: CharacterSave; reward: string | null } {
  if (!Number.isSafeInteger(at) || at < 0) return { character: c, reward: null };
  const kind = Object.prototype.hasOwnProperty.call(EXPEDITION_BONUS_ITEMS, expedition?.kind) ? expedition.kind! : 'training';
  const roll = () => {
    const value = random();
    return Number.isFinite(value) && value >= 0 && value < 1 ? value : null;
  };
  const chanceRoll = roll();
  if (chanceRoll === null || chanceRoll >= EXPEDITION_BONUS_DROP_CHANCE) return { character: c, reward: null };
  const options = [...EXPEDITION_BONUS_ITEMS[kind], { vnum: 0, name: 'Błogosławieństwo Łowcy (7 dni)' }];
  const selectionRoll = roll();
  if (selectionRoll === null) return { character: c, reward: null };
  const selected = options[Math.min(options.length - 1, Math.floor(selectionRoll * options.length))];
  if (selected.name === 'Błogosławieństwo Łowcy (7 dni)') {
    const current = (c.timedExpeditionBuffs ?? []).find(buff => buff.id === 'hunters-appearance' && buff.expiresAt > at);
    const expiresAt = Math.max(at, current?.expiresAt ?? at) + 7 * 24 * 60 * 60 * 1000;
    return {
      character: { ...c, timedExpeditionBuffs: [...(c.timedExpeditionBuffs ?? []).filter(buff => buff.id !== 'hunters-appearance'), { id: 'hunters-appearance', name: selected.name, expiresAt, maxHp: 2000, monsterDamagePercent: 10 }] },
      reward: selected.name
    };
  }
  const inventory = addInventoryUnitSafely(c.inventory, {
    id: '',
    name: selected.name,
    quantity: 1,
    source: selected.source ?? (selected.vnum ? 'server-proto' : 'game-balance'),
    ...(selected.vnum ? { vnum: selected.vnum } : {})
  });
  if (selected.vnum === DRAGON_SOUL_FRAGMENT_VNUM) {
    const converted = autoConvertDragonSoulFragments(inventory, c.alchemy, c.level, at);
    return {
      character: { ...c, inventory: converted.inventory, ...(converted.corCreated > 0 ? { alchemy: converted.alchemy } : {}) },
      reward: converted.corCreated > 0 ? `${selected.name} + Cor Draconis (surowe) ×${converted.corCreated}` : selected.name
    };
  }
  return { character: { ...c, inventory }, reward: selected.name };
}

export const PET_CHEST_BOCZUS_DROP_CHANCE = 0.10;
export { PET_CHEST_TOTAL_DROP_CHANCE };

export function openPetChest(c: CharacterSave, chestEntryId: string, at: number, random = Math.random): { character: CharacterSave; reward: string | null } {
  if (!Number.isSafeInteger(at) || at < 0) return { character: c, reward: null };
  const chest = c.inventory.find(item => item.id === chestEntryId && item.name === 'Skrzynia Zwierzaka' && Number.isSafeInteger(item.quantity) && item.quantity > 0 && item.expiresAt === undefined && !item.dragonSoulAdditionalApplies?.length && (item.refineLevel ?? 0) === 0);
  if (!chest) return { character: c, reward: null };
  const rewardRoll = random();
  if (!Number.isFinite(rewardRoll) || rewardRoll < 0 || rewardRoll >= 1) return { character: c, reward: null };
  const inventory = c.inventory.map(item => item.id === chest.id ? { ...item, quantity: item.quantity - 1 } : item).filter(item => item.quantity > 0);
  const companion = rollCompanion(rewardRoll);
  if (!companion) return { character: { ...c, inventory }, reward: null };
  const current = (c.timedExpeditionBuffs ?? []).find(buff => buff.id === companion.id && buff.expiresAt > at);
  const expiresAt = Math.max(at, current?.expiresAt ?? at) + companion.durationDays * 24 * 60 * 60 * 1000;
  const timedExpeditionBuffs = [...(c.timedExpeditionBuffs ?? []).filter(buff => buff.id !== companion.id), {
    id: companion.id, name: `${companion.name} (${companion.durationDays} dni)`, expiresAt,
    maxHp: companion.maxHp, monsterDamagePercent: companion.monsterDamagePercent
  }];
  // L4: nowy chowaniec zostaje aktywny tylko wtedy, gdy żaden inny nie działa; inaczej czeka na wybór gracza.
  const activeCompanionId = effectiveCompanionId(c, at) ?? companion.id;
  return { character: { ...c, inventory, timedExpeditionBuffs, activeCompanionId }, reward: `${companion.name} (${companion.durationDays} dni)` };
}

export function startExpedition(c: CharacterSave, name: string, durationSeconds: number, now = Date.now(), kind: keyof typeof EXPEDITION_KINDS = 'training', difficulty: keyof typeof EXPEDITION_DIFFICULTIES = 'normal'): CharacterSave {
  const normalizedName = name.trim();
  const endsAt = now + durationSeconds * 1000;
  if (!normalizedName) throw new Error('Wyprawa musi mieć nazwę.');
  if (!Number.isSafeInteger(durationSeconds) || durationSeconds <= 0 || !Number.isSafeInteger(now) || !Number.isSafeInteger(endsAt)) {
    throw new Error('Czas wyprawy jest nieprawidłowy.');
  }
  if (c.expedition || c.activeBossFight || c.demonTower?.status === 'active') throw new Error('Nie można rozpocząć wyprawy podczas innej aktywności.');
  if (!Object.prototype.hasOwnProperty.call(EXPEDITION_KINDS, kind) || !Object.prototype.hasOwnProperty.call(EXPEDITION_DIFFICULTIES, difficulty)) throw new Error('Nieprawidłowy typ lub trudność wyprawy.');
  if (c.level < EXPEDITION_DIFFICULTIES[difficulty].minLevel) throw new Error(`Wymagany poziom postaci: ${EXPEDITION_DIFFICULTIES[difficulty].minLevel}.`);
  const expedition: ExpeditionSave = { id: crypto.randomUUID(), name: normalizedName, kind, difficulty, startedAt: now, endsAt, durationSeconds };
  return { ...c, expedition, lastSimulatedAt: now, battleLog: addLog(c.battleLog, `Rozpoczęto wyprawę „${normalizedName}”.`, 'info', now) };
}
export function formatDuration(seconds: number) { const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60; return h ? `${h} godz. ${m} min` : m ? `${m} min ${s} sek` : `${s} sek`; }
export function expNeededFor(level: number) { return expNeeded(level); }
