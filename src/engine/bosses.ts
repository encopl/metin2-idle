import type { BossFightSave, BossRecord, CharacterSave, MobCombatTarget, MobDropEntry, MobDropGroup } from '../database/db';
import { activeEquippedItems, addSafeIntegerCount, addYangReward, applyDragonSoulKillRecovery, autoDrinkHpPotion, applyDragonSoulSteal, applyMobWeaponResistance, characterBonuses, combatChanceAfterResistance, equipmentApplyResistance, grantExp, IDLE_BALANCE, isMobNameUsable, metin2CombatChance, mobWeaponResistance, nextSimulationWatermark, POISON_LEVEL_ADJUST, pveMonsterDamageBonus, regenBonusPercent, rollDropGroups, rollMonsterExp, selectCombatSkillWithPotion } from './idle';
import { recordLoot } from '../game/lootSession';
import { rollBiologistQuestDrops } from '../game/questItemDrops';
import { bossPowerMultiplier } from '../game/bossPower';
import { bossYangReward } from '../game/bossRewards';
import { expRewardText, isAtLevelCap } from '../game/expCurve';
import { activeDragonSoulBonuses, BOSS_COR_DRACONIS_NAME, BOSS_COR_DRACONIS_DROP_CHANCE } from '../game/alchemy';
import { rollDragonSoulBeanDrop } from '../game/dragonSoulAlchemy';
import { skillAttributeDamageMultiplier, skillDamageRatio, skillForSpecialization, skillsForSpecialization, skillProgressFor } from '../game/classSkills';
import { rollRefineScrollDrop } from '../game/refineScrollDrops';
import { addInventoryUnitSafely } from '../game/inventory';
import { isAvailableItemData } from '../game/itemRules';
import { removeExpiredEquipment } from '../game/timedCostumes';
import { recordCampaignKill } from '../game/campaign';
import { recordStoryQuestKill } from '../game/storyQuests';
import { recordSideQuestKill } from '../game/sideQuests';
import { evaluateAchievements } from '../game/achievements';

export const BOSS_MAX_ELEMENTAL_RESISTANCE = 75;
export const BOSS_MAX_RACE_DAMAGE_BONUS = 100;

export interface BossDropTableRow {
  mobId: number | null;
  type: string | null;
  killDrop: number | null;
  levelLimit?: number;
  entries: MobDropEntry[];
}

export function enrichBossesWithProto<T extends BossRecord>(
  bosses: T[],
  mobs: (Omit<Pick<MobCombatTarget, 'id' | 'battleType' | 'resistances' | 'enchant' | 'regenCycle' | 'regenPercent'>, 'regenCycle' | 'regenPercent'> & { type?: string; aiFlags?: string | null; regenCycle?: number | null; regenPercent?: number | null })[]
): T[] {
  const byId = new Map(mobs.map(mob => [mob.id, mob]));
  return bosses.map(boss => {
    const mob = byId.get(Number(boss.id));
    if (!mob) return boss;
    const resistances = mob.resistances ?? {};
    const current = boss.resistances ?? {};
    const sameResistances = Object.keys(resistances).length === Object.keys(current).length &&
      Object.entries(resistances).every(([key, value]) => current[key] === value);
    const enchant = mob.enchant ?? null;
    const sameEnchant = JSON.stringify(boss.enchant ?? null) === JSON.stringify(enchant);
    if (boss.mobType === mob.type && boss.aiFlags === mob.aiFlags && boss.battleType === mob.battleType && boss.regenCycle === mob.regenCycle && boss.regenPercent === mob.regenPercent && sameResistances && sameEnchant) return boss;
    return { ...boss, mobType: mob.type, aiFlags: mob.aiFlags, battleType: mob.battleType, regenCycle: mob.regenCycle, regenPercent: mob.regenPercent, resistances, enchant };
  });
}

/** Joins server drop groups to bosses by exact mob_proto VNUM, retaining level-gated groups. */
export function enrichBossesWithDropTables(bosses: BossRecord[], rows: BossDropTableRow[]): BossRecord[] {
  const groupsByMob = new Map<number, MobDropGroup[]>();
  for (const row of rows) {
    if (!Number.isSafeInteger(row.mobId) || row.mobId === null || (row.type !== 'drop' && row.type !== 'kill' && row.type !== 'limit')) continue;
    if (row.type === 'limit' && (!Number.isSafeInteger(row.levelLimit) || (row.levelLimit ?? -1) < 0)) continue;
    const groups = groupsByMob.get(row.mobId) ?? [];
    groups.push({ type: row.type, killDrop: row.killDrop, levelLimit: row.type === 'limit' ? row.levelLimit : undefined, entries: Array.isArray(row.entries) ? row.entries.filter(entry => isAvailableItemData({ id: entry.itemVnum, name: entry.itemName })) : [] });
    groupsByMob.set(row.mobId, groups);
  }
  return bosses.map(boss => {
    const id = Number(boss.id);
    const drops = Number.isSafeInteger(id) ? groupsByMob.get(id) : undefined;
    return { ...boss, drops: drops?.length ? drops : [] };
  });
}

export interface WikiBossMetadata {
  id?: string;
  name: string;
  normalized?: { grade?: number | null; race?: string | null; element?: string | null };
}

const WIKI_RACE_BONUS: Record<string, NonNullable<BossRecord['raceBonus']>> = {
  'Nieumarli': 'APPLY_ATTBONUS_UNDEAD',
  'Diabły': 'APPLY_ATTBONUS_DEVIL',
  'Zwierzęta': 'APPLY_ATTBONUS_ANIMAL',
  'Orki': 'APPLY_ATTBONUS_ORC',
  'Mistycy': 'APPLY_ATTBONUS_MILGYO',
  'Insekty': 'APPLY_ATTBONUS_INSECT',
  'Potwory Pustyni': 'APPLY_ATTBONUS_DESERT',
  'Ludzie': 'APPLY_ATTBONUS_HUMAN',
  'Nieunarli': 'APPLY_ATTBONUS_UNDEAD'
};

const WIKI_ELEMENT: Record<string, NonNullable<BossRecord['element']>> = {
  'Element Ognia': 'fire',
  'Element Wiatru': 'wind',
  'Element Błyskawicy': 'lightning',
  'Element Błyskawice': 'lightning',
  'Element Lodu': 'ice',
  'Element Ziemi': 'earth',
  'Element Mroku': 'dark',
  'Brak': 'neutral'
};

export function enrichBossesFromWiki<T extends BossRecord>(bosses: T[], wikiRows: WikiBossMetadata[]): T[] {
  const byName = new Map(wikiRows.filter(row => row.normalized?.grade === 5).map(row => [row.name.trim().toLocaleLowerCase('pl'), row]));
  return bosses.map(boss => {
    const wiki = byName.get(boss.name.trim().toLocaleLowerCase('pl'));
    if (!wiki) return boss;
    const raceBonus = wiki.normalized?.race ? WIKI_RACE_BONUS[wiki.normalized.race] ?? 'APPLY_ATTBONUS_MONSTER' : 'APPLY_ATTBONUS_MONSTER';
    const element = wiki.normalized?.element ? WIKI_ELEMENT[wiki.normalized.element] ?? 'neutral' : 'neutral';
    return {
      ...boss,
      raceBonus: boss.raceBonus && boss.raceBonus !== 'APPLY_ATTBONUS_MONSTER' ? boss.raceBonus : raceBonus ?? boss.raceBonus ?? 'APPLY_ATTBONUS_MONSTER',
      element: boss.element && boss.element !== 'neutral' ? boss.element : element ?? boss.element ?? 'neutral'
    };
  });
}


const ELEMENT_RESIST_APPLY: Partial<Record<NonNullable<BossRecord['element']>, string>> = {
  fire: 'APPLY_RESIST_FIRE',
  wind: 'APPLY_RESIST_WIND',
  lightning: 'APPLY_RESIST_ELEC',
  ice: 'APPLY_RESIST_ICE',
  earth: 'APPLY_RESIST_EARTH',
  dark: 'APPLY_RESIST_DARK'
};

const RACE_BONUS_LABELS: Record<NonNullable<BossRecord['raceBonus']>, string> = {
  APPLY_ATTBONUS_UNDEAD: 'Nieumarli',
  APPLY_ATTBONUS_DEVIL: 'Diabły',
  APPLY_ATTBONUS_ANIMAL: 'Zwierzęta',
  APPLY_ATTBONUS_ORC: 'Orki',
  APPLY_ATTBONUS_MILGYO: 'Mistycy',
  APPLY_ATTBONUS_INSECT: 'Insekty',
  APPLY_ATTBONUS_DESERT: 'Potwory pustyni',
  APPLY_ATTBONUS_HUMAN: 'Ludzie',
  APPLY_ATTBONUS_MONSTER: 'Potwory'
};

const RESISTANCE_LABELS: Record<string, string> = {
  APPLY_RESIST_FIRE: 'Ogień',
  APPLY_RESIST_WIND: 'Wiatr',
  APPLY_RESIST_ELEC: 'Błyskawice',
  APPLY_RESIST_ICE: 'Lód',
  APPLY_RESIST_EARTH: 'Ziemia',
  APPLY_RESIST_DARK: 'Mrok'
};

export function equipmentBossBonusSummary(c: CharacterSave): string[] {
  const totals = new Map<string, number>();
  for (const item of Object.values(c.equipment ?? {})) {
    for (const apply of item?.applies ?? []) {
      if (!Number.isFinite(apply.value) || apply.value <= 0) continue;
      if (apply.type in RACE_BONUS_LABELS || apply.type in RESISTANCE_LABELS) {
        totals.set(apply.type, (totals.get(apply.type) ?? 0) + apply.value);
      }
    }
  }
  return [...totals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([type, value]) => {
    if (type in RACE_BONUS_LABELS) return `Silny przeciwko ${RACE_BONUS_LABELS[type as keyof typeof RACE_BONUS_LABELS]} +${Math.min(BOSS_MAX_RACE_DAMAGE_BONUS, value)}%`;
    return `Odporność na ${RESISTANCE_LABELS[type]} ${Math.min(BOSS_MAX_ELEMENTAL_RESISTANCE, value)}%`;
  });
}

export function bossRaceDamageBonus(c: CharacterSave, boss: BossRecord, at = Date.now()): number {
  const total = boss.raceBonus ? activeEquippedItems(c, at).reduce((sum, item) =>
    sum + (item.applies ?? []).reduce((value, apply) =>
      value + ((apply.type === boss.raceBonus || apply.type === 'APPLY_ATTBONUS_MONSTER') && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0) : 0;
  return Math.max(0, Math.min(BOSS_MAX_RACE_DAMAGE_BONUS, total + pveMonsterDamageBonus(c, at)));
}

export function bossElementResistance(c: CharacterSave, boss: BossRecord): number {
  if (!boss.element) return 0;
  const applyType = ELEMENT_RESIST_APPLY[boss.element];
  if (!applyType) return 0;
  const equipmentTotal = Object.values(c.equipment ?? {}).reduce((sum, item) =>
    sum + (item?.applies ?? []).reduce((value, apply) =>
      value + (apply.type === applyType && Number.isFinite(apply.value) ? Math.max(0, apply.value) : 0), 0), 0);
  const alchemyTotal = (activeDragonSoulBonuses(c.alchemy, c.inventory).resistances as Record<string, number>)[boss.element] ?? 0;
  return Math.max(0, Math.min(BOSS_MAX_ELEMENTAL_RESISTANCE, equipmentTotal + alchemyTotal));
}

export function applyBossElementResistance(incomingDamage: number, resistancePercent: number): number {
  const resistance = Math.max(0, Math.min(BOSS_MAX_ELEMENTAL_RESISTANCE, resistancePercent));
  if (incomingDamage <= 0) return 0;
  return Math.max(1, Math.floor(incomingDamage * (1 - resistance / 100)));
}

export const BOSS_RESPAWN_MS = 30 * 60 * 1000;
// Solo balance: a baseline character can finish a boss in at most about six minutes; stronger equipment shortens the fight and reduces incoming damage.
export const BOSS_TARGET_HITS = 180;
// Endgame tuning is intentionally separate from imported mob_proto values.
// Beran-Setaou is a long-form Yang farm and should reward a complete endgame setup.
export const BOSS_TARGET_HITS_BY_ID: Readonly<Record<string, number>> = { '2493': 900 };
export const BOSS_ATTACK_EVERY = 4;
export const BOSS_SLOW_ATTACK_EVERY = 6;

export function bossTargetHits(boss: Pick<BossRecord, 'id'>): number {
  const configured = BOSS_TARGET_HITS_BY_ID[boss.id];
  return Number.isSafeInteger(configured) && configured > 0 ? configured : BOSS_TARGET_HITS;
}

/**
 * Regeneracja bossa przypadająca na jeden zwykły cios gracza (co `playerAttackEvery` s).
 * Decyzja właściciela 18.12.2026: minimalne obrażenia solo pokrywają też regenerację,
 * aby gwarancja „ok. 180 ciosów” obowiązywała również wobec bossów, którzy szybko się leczą.
 */
export function bossRegenPerHit(boss: Pick<BossRecord, 'hp' | 'regenCycle' | 'regenPercent'>): number {
  const hp = Number.isSafeInteger(boss.hp) ? Math.max(0, boss.hp!) : 0;
  const cycle = Number.isSafeInteger(boss.regenCycle) ? boss.regenCycle! : 0;
  const percent = Number.isSafeInteger(boss.regenPercent) ? Math.max(0, boss.regenPercent!) : 0;
  if (hp <= 0 || cycle <= 0) return 0;
  const perCycle = Math.max(1, Math.floor(hp * percent / 100));
  return Math.ceil(perCycle / Math.max(1, cycle) * IDLE_BALANCE.playerAttackEvery);
}

export function soloBossDamage(playerAttack: number, bossDefense: number, bossHp: number, skillBonus = 0, targetHits = BOSS_TARGET_HITS): number {
  const attackDamage = Math.max(1, playerAttack - Math.max(0, bossDefense)) + Math.max(0, skillBonus);
  const safeTargetHits = Number.isSafeInteger(targetHits) && targetHits > 0 ? targetHits : BOSS_TARGET_HITS;
  const soloProgressFloor = Math.max(1, Math.ceil(bossHp / safeTargetHits));
  return Math.max(soloProgressFloor, Math.floor(attackDamage));
}

/**
 * Decyzja właściciela (19.12.2026): w walce z bossem leczenie działa ze skutecznością BOSS_HEAL_RATIO, żeby Szaman Healer
 * nie był niezniszczalny. Skalibrowane `scripts/boss-gear-audit.ts` tak, by Healer z +7 wygrywał podobnie jak inne
 * specjalizacje (na styk), a z +0 — wyraźnie rzadziej. Leczenie w polowaniu bez zmian.
 */
export const BOSS_HEAL_RATIO = 0.05;

export function bossFightHeal(magicAttack: number, basicPoints: number): number {
  const full = Math.max(20, Math.max(0, magicAttack) * 3 + Math.max(0, basicPoints) * 5);
  return Math.max(1, Math.floor(full * BOSS_HEAL_RATIO));
}

/** B1: minimalny cios bossa jako ułamek jego mocy ataku — wysoka obrona zmniejsza, ale nie zeruje obrażeń. */
export const BOSS_MIN_HIT_RATIO = 0.15;

/** B1: moc ataku bossa = średni atak z mob_proto × skalibrowany mnożnik (src/game/bossPower.ts). */
export function bossPowerAttack(boss: Pick<BossRecord, 'id' | 'attack_min' | 'attack_max'>): number {
  const min = Number.isFinite(boss.attack_min) ? Math.max(0, boss.attack_min!) : 0;
  const max = Number.isFinite(boss.attack_max) ? Math.max(0, boss.attack_max!) : 0;
  return Math.floor((min + max) / 2 * bossPowerMultiplier(boss.id));
}

/**
 * Obrażenia ciosu bossa (decyzja B1, 18.12.2026): moc ataku − obrona gracza, co najmniej 15% mocy; przebicie ignoruje
 * obronę (cios w pełnej mocy), krytyk ×2. Bez limitu % maks. PŻ — PŻ i obrona z wyposażenia decydują o przeżyciu.
 */
export function soloBossIncomingDamage(bossPower: number, playerDefense: number, penetrationBonus = 0, criticalMultiplier = 1): number {
  if (!Number.isFinite(bossPower) || bossPower <= 0) return 0;
  const defense = Number.isFinite(playerDefense) ? Math.max(0, playerDefense) : 0;
  // Przebicie: cios ignoruje obronę (penetrationBonus = obrona gracza), nigdy nie przekracza pełnej mocy.
  const effectiveDefense = Math.max(0, defense - Math.max(0, Number.isFinite(penetrationBonus) ? penetrationBonus : 0));
  const net = Math.max(Math.ceil(bossPower * BOSS_MIN_HIT_RATIO), bossPower - effectiveDefense);
  return Math.max(1, Math.floor(net * Math.max(1, criticalMultiplier)));
}

/** B1: tick trucizny bossa = 20% mocy ataku przy bazowej sile 50 (odporność na truciznę ją zmniejsza). */
export function bossPoisonTick(bossPower: number, poisonRate: number): number {
  return Math.max(0, Math.floor(Math.max(0, bossPower) * Math.max(0, poisonRate) / 250));
}
export function bossCooldownLeft(c: CharacterSave, bossId: string, now = Date.now()) {
  return Math.max(0, (c.bossCooldowns?.[bossId] ?? 0) - now);
}
/** Rejects placeholder and map-coordinate labels accidentally imported as boss names. */
export function isBossNameUsable(name: string | null | undefined): boolean {
  return isMobNameUsable(name);
}

const bossHasAiFlag = (boss: BossRecord, flag: string): boolean =>
  (boss.aiFlags ?? '').split(',').some(value => value.trim().toUpperCase() === flag);

export function isBossCombatDataValid(boss: BossRecord): boss is BossRecord & { hp: number; attack_min: number; attack_max: number; defense: number; exp: number; yang: number } {
  if (!isBossNameUsable(boss.name)) return false;
  if (boss.mobType !== 'MONSTER' && boss.mobType !== 'STONE') return false;
  // COWARD targets flee instead of remaining in a stationary solo boss encounter.
  if (bossHasAiFlag(boss, 'COWARD')) return false;
  const values: (number | null)[] = [boss.hp, boss.attack_min, boss.attack_max, boss.defense, boss.exp, boss.yang];
  if (values.some(value => value === null || typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)) return false;
  return boss.hp! > 0 && boss.attack_max! >= boss.attack_min!;
}
export function canFightBoss(c: CharacterSave, boss: BossRecord, now = Date.now()) {
  return isBossCombatDataValid(boss) && bossCooldownLeft(c, boss.id, now) === 0 && !c.activeBossFight && !c.expedition && c.demonTower?.status !== 'active';
}
export function startBossFight(c: CharacterSave, boss: BossRecord, now = Date.now()): CharacterSave {
  if (!canFightBoss(c, boss, now)) return c;
  const fight: BossFightSave = { bossId: boss.id, bossHp: boss.hp!, playerClock: 0, bossClock: 0, skillClock: 0, skillClocks: {} };
  return { ...c, activeBossFight: fight, lastSimulatedAt: now, battleLog: [...c.battleLog, { at: new Date(now).toISOString(), text: `Rozpoczęto walkę z bossem: ${boss.name}.`, kind: 'info' as const }].slice(-30) };
}
/**
 * Wycofanie się z walki z bossem: bez nagrody i bez cooldownu bossa.
 * Chroni przed trwałą blokadą postaci, gdy regeneracja bossa przewyższa jej obrażenia
 * (walka bez rozstrzygnięcia blokowała polowanie, wyprawy i Wieżę Demonów).
 */
export function retreatFromBossFight(c: CharacterSave, bossName: string | undefined, now = Date.now()): CharacterSave {
  if (!c.activeBossFight) return c;
  const name = bossName?.trim() || 'bossem';
  return {
    ...c,
    activeBossFight: null,
    lastSimulatedAt: now,
    battleLog: [...c.battleLog, { at: new Date(now).toISOString(), text: `Wycofano się z walki z ${name}. Brak nagrody; boss pozostaje dostępny.`, kind: 'info' as const }].slice(-30)
  };
}
function grantBossExp(c: CharacterSave, amount: number, at: number): CharacterSave {
  return grantExp(c, amount, at);
}
export function simulateBossFight(c: CharacterSave, boss: BossRecord | undefined, elapsedSeconds: number, now = Date.now()): CharacterSave {
  // No fight: keep a sub-second remainder left by simulate(), otherwise jump to now.
  if (!c.activeBossFight) return { ...c, lastSimulatedAt: nextSimulationWatermark(c.lastSimulatedAt, 0, now) };
  // Keep the unprocessed interval when boss data is temporarily unavailable or mismatched.
  if (!boss || boss.id !== c.activeBossFight.bossId) return c;
  // Older saves may contain an encounter started before COWARD targets were excluded.
  if (bossHasAiFlag(boss, 'COWARD')) {
    return { ...c, activeBossFight: null, lastSimulatedAt: now, battleLog: [...c.battleLog, { at: new Date(now).toISOString(), text: `Boss ${boss.name} ucieka. Walka solo została zakończona bez nagrody.`, kind: 'info' as const }].slice(-30) };
  }
  if (!isBossCombatDataValid(boss)) return c;
  // Copy every nested object the loop mutates, so the caller's save is never changed in place.
  let n: CharacterSave = { ...c, bossCooldowns: { ...(c.bossCooldowns ?? {}) }, combatState: { ...c.combatState }, activeBossFight: { ...c.activeBossFight, skillClocks: { ...(c.activeBossFight.skillClocks ?? {}) } }, battleLog: [...c.battleLog] };
  const fight = n.activeBossFight!;
  // When the fight ends early, the rest of the window belongs to normal training (processed by simulate()).
  let endedAt: number | null = null;
  const resolveBossVictory = (at: number) => {
    n.kills = addSafeIntegerCount(n.kills, 1);
    const bossVictories = { ...(n.bossVictories ?? {}) };
    bossVictories[boss.id] = addSafeIntegerCount(bossVictories[boss.id] ?? 0, 1);
    n.bossVictories = bossVictories;
    n = applyDragonSoulKillRecovery(n, at);
    n.yang = addYangReward(n.yang, bossYangReward(boss));
    const bossReward = rollMonsterExp(n, boss.exp!, at);
    const bossCappedBefore = isAtLevelCap(n.level);
    n = grantBossExp(n, bossReward.exp, at);
    n.bossCooldowns![boss.id] = at + BOSS_RESPAWN_MS;
    n.activeBossFight = null;
    endedAt = at;
    const loot = rollDropGroups(n.inventory, boss.drops ?? [], n.level);
    n.inventory = loot.inventory;
    if (Math.random() < BOSS_COR_DRACONIS_DROP_CHANCE) {
      n.inventory = addInventoryUnitSafely(n.inventory, {
        id: '',
        name: BOSS_COR_DRACONIS_NAME,
        quantity: 1,
        source: 'game-balance'
      });
      loot.dropped.push({ id: crypto.randomUUID(), name: BOSS_COR_DRACONIS_NAME, quantity: 1, source: 'game-balance' });
    }
    // Smocza Fasola (materiał wzmocnienia „+” kamieni Smoczej Alchemii) — decyzja właściciela 20.12.2026.
    const bean = rollDragonSoulBeanDrop(boss.level);
    if (bean) {
      const beanEntry = { id: '', name: bean.name, quantity: 1, source: 'server-proto' as const, vnum: bean.vnum };
      n.inventory = addInventoryUnitSafely(n.inventory, beanEntry);
      loot.dropped.push({ ...beanEntry, id: crypto.randomUUID() });
    }
    const scrollLoot = rollRefineScrollDrop(n.inventory, {
      source: 'boss',
      characterLevel: n.level,
      sourceLevel: boss.level
    }, Math.random() * 100, Math.random());
    n.inventory = scrollLoot.inventory;
    n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: (bossCappedBefore ? `Pokonano bossa ${boss.name}: +${bossYangReward(boss)} Yang (poziom maksymalny — bez EXP). Respawn za 30 minut.` : `Pokonano bossa ${boss.name}: +${bossReward.exp} EXP${bossReward.doubled ? ' (podwójny EXP!)' : ''}, +${bossYangReward(boss)} Yang. Respawn za 30 minut.`), kind: 'reward' as const }].slice(-30);
    if (loot.dropped.length) n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🎁 Zdobyto: ${loot.dropped.map(item => `${item.name} ×${item.quantity}`).join(', ')}.`, kind: 'loot' as const }].slice(-30);
    if (scrollLoot.dropped.length) n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `📜 Zdobyto: ${scrollLoot.dropped[0].name} ×1.`, kind: 'loot' as const }].slice(-30);
    // Decyzja L1: przedmiot zadania Biologa (np. Notatka Przywódcy) może wypaść także z bossa.
    for (const drop of rollBiologistQuestDrops(n.biologist, { id: Number(boss.id), mobType: boss.mobType })) {
      const entry = { id: '', name: drop.name, quantity: drop.quantity, source: 'server-proto' as const, vnum: drop.vnum };
      n.inventory = addInventoryUnitSafely(n.inventory, entry);
      loot.dropped.push({ ...entry, id: crypto.randomUUID() });
      n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🧪 Przedmiot Biologa: ${drop.name} ×1.`, kind: 'loot' as const }].slice(-30);
    }
    n.lootSession = recordLoot(n.lootSession, [...loot.dropped, ...scrollLoot.dropped], at);

    // Boss victories must advance the same kill-based progression as ordinary combat.
    const campaignResult = recordCampaignKill(n.campaign, n.level);
    n.campaign = campaignResult.save;
    if (campaignResult.completed) {
      const campaignResultLevel = n.level;
      n = grantExp(n, campaignResult.completed.rewardExp, at);
      n.yang = addYangReward(n.yang, campaignResult.completed.rewardYang);
      n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `📖 Ukończono rozdział „${campaignResult.completed.title}”: ${expRewardText(campaignResultLevel, campaignResult.completed.rewardExp, String)} i +${campaignResult.completed.rewardYang} Yang.`, kind: 'reward' as const }].slice(-30);
    }
    const bossMobId = /^\d+$/.test(boss.id) ? Number(boss.id) : null;
    const storyResult = recordStoryQuestKill(n.storyQuests, n.level, bossMobId, loot.dropped, n.inventory);
    n.storyQuests = storyResult.save;
    n.inventory = storyResult.inventory;
    if (storyResult.completed) {
      const storyResultLevel = n.level;
      n = grantExp(n, storyResult.completed.rewardExp, at);
      n.yang = addYangReward(n.yang, storyResult.completed.rewardYang);
      n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `📖 Ukończono zadanie „${storyResult.completed.title}”: ${expRewardText(storyResultLevel, storyResult.completed.rewardExp, String)} i +${storyResult.completed.rewardYang} Yang.`, kind: 'reward' as const }].slice(-30);
    }
    const sideQuestResult = recordSideQuestKill(n.sideQuests, bossMobId);
    n.sideQuests = sideQuestResult.save;
    if (sideQuestResult.completed) {
      const sideQuestResultLevel = n.level;
      n = grantExp(n, sideQuestResult.completed.rewardExp, at);
      n.yang = addYangReward(n.yang, sideQuestResult.completed.rewardYang);
      n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `📜 Ukończono zadanie poboczne „${sideQuestResult.completed.title}”: ${expRewardText(sideQuestResultLevel, sideQuestResult.completed.rewardExp, String)} i +${sideQuestResult.completed.rewardYang} Yang.`, kind: 'reward' as const }].slice(-30);
    }
    const achievementResult = evaluateAchievements(n);
    n.achievements = achievementResult.save;
    for (const achievement of achievementResult.unlocked) {
      n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🏆 Odblokowano osiągnięcie „${achievement.title}”. Odbierz nagrodę w dzienniku dokonań.`, kind: 'info' as const }].slice(-30);
    }
  };
  const seconds = Number.isFinite(elapsedSeconds)
    ? Math.max(0, Math.min(IDLE_BALANCE.offlineCapSeconds, Math.floor(elapsedSeconds)))
    : 0;
  const activeSkill = skillForSpecialization(n.specializationId);
  const activeSkills = skillsForSpecialization(n.specializationId);
  fight.skillClocks ??= {};
  if (activeSkill && fight.skillClocks[activeSkill.id] === undefined) fight.skillClocks[activeSkill.id] = fight.skillClock ?? 0;
  for (let sec = 0; sec < seconds; sec++) {
    const at = now - (seconds - sec - 1) * 1000;
    if (!n.activeBossFight) break;
    // Przedmioty czasowe wygasają w swojej sekundzie także w walce z bossem (jak w simulate()),
    // aby premie rasowe, odporności i kradzież z wygasłego kostiumu nie działały do końca walki.
    const expiredNow = removeExpiredEquipment(n.equipment, at);
    if (expiredNow.expired.length) {
      n.equipment = expiredNow.equipment;
      for (const item of expiredNow.expired) n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `Wygasł czasowy przedmiot: ${item.name}.`, kind: 'info' as const }].slice(-30);
    }
    const effectiveMaxHp = n.maxHp + characterBonuses(n, at).maxHp;
    if (n.hp > effectiveMaxHp) n.hp = effectiveMaxHp;
    n.combatState.mpRegenClock = (n.combatState.mpRegenClock ?? 0) + 1 + regenBonusPercent(n, 'SP_REGEN', at) / 100;
    if (n.combatState.mpRegenClock >= IDLE_BALANCE.mpRegenEvery) {
      n.combatState.mpRegenClock = Math.min(IDLE_BALANCE.mpRegenEvery, n.combatState.mpRegenClock - IDLE_BALANCE.mpRegenEvery);
      n.mp = Math.min(n.maxMp + characterBonuses(n, at).maxMp, n.mp + 1);
    }
    if (n.hp <= 0) { n.hp = n.maxHp + characterBonuses(n, at).maxHp; fight.playerPoisonTicksRemaining = 0; fight.playerStunSeconds = 0; n.activeBossFight = null; endedAt = at; n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `Nie udało się pokonać bossa ${boss.name}. Walka zakończona porażką.`, kind: 'death' as const }].slice(-30); break; }
    // Keep the fractional remainder (attack speed below +100% must matter); at most one attack per second.
    fight.playerClock = Math.min(fight.playerClock + Math.max(0.01, (100 + characterBonuses(n, at).attackSpeedPercent) / 100), IDLE_BALANCE.playerAttackEvery * 2); fight.bossClock++; fight.skillClock = (fight.skillClock ?? 0) + 1;
    fight.effectClock = (fight.effectClock ?? 0) + 1;
    if (fight.stunSeconds && fight.stunSeconds > 0) fight.stunSeconds--;
    if (fight.slowSeconds && fight.slowSeconds > 0) fight.slowSeconds--;
    if ((fight.playerStunSeconds ?? 0) > 0) fight.playerStunSeconds = Math.max(0, fight.playerStunSeconds! - 1);
    if ((fight.playerPoisonTicksRemaining ?? 0) > 0) {
      fight.playerPoisonClock = (fight.playerPoisonClock ?? 0) + 1;
      if (fight.playerPoisonClock >= 3) {
        fight.playerPoisonClock = 0;
        fight.playerPoisonTicksRemaining = Math.max(0, fight.playerPoisonTicksRemaining! - 1);
        const poisonRate = Math.max(0, 50 - equipmentApplyResistance(n, 'APPLY_POISON_REDUCE'));
        const poisonDamage = bossPoisonTick(bossPowerAttack(boss), poisonRate);
        if (poisonDamage > 0) {
          n.hp = Math.max(0, n.hp - poisonDamage);
          n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `☠️ Trucizna odbiera Ci ${poisonDamage} PŻ.`, kind: 'hit' as const }].slice(-30);
        }
        if (n.hp <= 0) {
          n.hp = n.maxHp + characterBonuses(n, at).maxHp; fight.playerPoisonTicksRemaining = 0; fight.playerStunSeconds = 0; n.activeBossFight = null; endedAt = at;
          n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `Nie udało się pokonać bossa ${boss.name}. Walka zakończona porażką.`, kind: 'death' as const }].slice(-30);
          break;
        }
        n = autoDrinkHpPotion(n, n.maxHp + characterBonuses(n, at).maxHp, at);
      }
    }
    if (fight.bossHp < boss.hp! && (fight.poisonSeconds ?? 0) <= 0) {
      const regenCycle = Number.isSafeInteger(boss.regenCycle) ? Math.max(1, boss.regenCycle!) : 0;
      const regenPercent = Number.isSafeInteger(boss.regenPercent) ? Math.max(0, boss.regenPercent!) : 0;
      if (regenCycle > 0) {
        fight.bossRegenClock = (fight.bossRegenClock ?? 0) + 1;
        if (fight.bossRegenClock >= regenCycle) {
          fight.bossRegenClock = 0;
          fight.bossHp = Math.min(boss.hp!, fight.bossHp + Math.max(1, Math.floor(boss.hp! * regenPercent / 100)));
        }
      }
    } else {
      fight.bossRegenClock = 0;
    }
    if (fight.effectClock >= 3) {
      fight.effectClock = 0;
      if ((fight.poisonSeconds ?? 0) > 0) { const dot = Math.max(1, Math.floor(boss.hp! * 0.008)); fight.bossHp -= dot; n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `☠️ Trucizna zadaje bossowi ${dot} obrażeń.`, kind: 'hit' as const }].slice(-30); }
      if ((fight.burnSeconds ?? 0) > 0) { const dot = Math.max(1, Math.floor(boss.hp! * 0.01)); fight.bossHp -= dot; n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🔥 Ogień zadaje bossowi ${dot} obrażeń.`, kind: 'hit' as const }].slice(-30); }
    }
    if ((fight.poisonSeconds ?? 0) > 0) fight.poisonSeconds = Math.max(0, fight.poisonSeconds! - 1);
    if ((fight.burnSeconds ?? 0) > 0) fight.burnSeconds = Math.max(0, fight.burnSeconds! - 1);
    if (fight.bossHp <= 0) {
      resolveBossVictory(at);
      break;
    }
    for (const candidate of activeSkills) if (candidate.role !== 'passive' && candidate.cooldownSeconds !== null && skillProgressFor(n, candidate).basicPoints > 0) fight.skillClocks![candidate.id] = (fight.skillClocks![candidate.id] ?? 0) + 1;
    const gear = characterBonuses(n, at);
    if (fight.playerClock >= IDLE_BALANCE.playerAttackEvery && (fight.playerStunSeconds ?? 0) <= 0) {
      fight.playerClock = Math.max(0, fight.playerClock - IDLE_BALANCE.playerAttackEvery);
      const selection = selectCombatSkillWithPotion(n, activeSkills, fight.skillClocks!, n.maxHp + gear.maxHp, n.maxMp + gear.maxMp, at);
      n = selection.character;
      const skill = selection.skill;
      const skillProgress = skill ? skillProgressFor(n, skill) : null;
      if (skill && skillProgress) {
        fight.skillClocks![skill.id] = 0;
        if (skill.id === activeSkill?.id) fight.skillClock = 0;
        n.mp -= skill.manaCostWiki;
        n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `Użyto umiejętności: ${skill.name} (-${skill.manaCostWiki} PE).`, kind: 'hit' as const }].slice(-30);
      }
      const attack = n.attack + gear.attack;
      const magicAttack = n.magicAttack + gear.magicAttack;
      if (skill?.role === 'heal') {
        const beforeHeal = n.hp;
        n.hp = Math.min(n.maxHp + gear.maxHp, n.hp + bossFightHeal(magicAttack, skillProgress?.basicPoints ?? 0));
        const healed = n.hp - beforeHeal;
        if (healed > 0) n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `✚ Leczenie: odzyskano ${healed} PŻ.`, kind: 'heal' as const }].slice(-30);
      }
      const isMagicalSkill = skill?.role === 'attack' && skill.damageType === 'magical';
      const bossMagicResistance = typeof boss.resistances?.magic === 'number' ? Math.max(0, Math.min(100, boss.resistances.magic)) : 0;
      const skillBase = isMagicalSkill ? Math.floor(magicAttack * (1 - bossMagicResistance / 100)) : attack;
      const skillBonus = skill?.role === 'attack'
        ? Math.floor(skillBase * skillDamageRatio(skill, (skillProgress?.basicPoints ?? 0) + (skillProgress?.bookSuccesses ?? 0) + (skillProgress?.stoneSuccesses ?? 0)) * skillAttributeDamageMultiplier(n) * (1 + gear.skillDamageBonusPercent / 100))
        : 0;
      const penetrateChance = metin2CombatChance(gear.penetrateChance);
      // Magical skills already ignore defence, so only physical hits roll penetration.
      const penetrates = !isMagicalSkill && penetrateChance > 0 && Math.random() * 100 < penetrateChance;
      let damage = soloBossDamage(skillBase, isMagicalSkill || penetrates ? 0 : boss.defense!, boss.hp!, skillBonus, bossTargetHits(boss));
      if (skill?.role !== 'attack') damage = Math.floor(damage * (1 + gear.normalHitDamageBonusPercent / 100));
      if (!isMagicalSkill) damage = applyMobWeaponResistance(damage, mobWeaponResistance(n, boss));
      damage = Math.floor(damage * (1 + bossRaceDamageBonus(n, boss, at) / 100));
      if (penetrates) n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: '🛡️ Przebicie obrony bossa!', kind: 'info' as const }].slice(-30);
      if (skill?.role === 'attack') {
        const signature = (skill.name + ' ' + skill.effect).toLowerCase();
        if (/truj|otruc|trucizn/.test(signature) && Math.random() < 0.18) { fight.poisonSeconds = Math.max(fight.poisonSeconds ?? 0, 12); n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `☠️ Boss ${boss.name} został zatruty!`, kind: 'hit' as const }].slice(-30); }
        if (/ognist|ogień|ognia|płomien/.test(signature) && Math.random() < 0.16) { fight.burnSeconds = Math.max(fight.burnSeconds ?? 0, 9); n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🔥 Boss ${boss.name} został podpalony!`, kind: 'hit' as const }].slice(-30); }
        if (/spowoln/.test(signature) && Math.random() < 0.2) { fight.slowSeconds = Math.max(fight.slowSeconds ?? 0, 6); n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🐌 Boss ${boss.name} został spowolniony!`, kind: 'hit' as const }].slice(-30); }
      }
      const skillSignature = skill?.role === 'attack' ? (skill.name + ' ' + skill.effect).toLowerCase() : '';
      const skillStunChance = /omdlen|ogłus|stun/.test(skillSignature) ? 0.12 : 0;
      const stunChance = Math.max(0, Math.min(1, skillStunChance + gear.stunChance / 100));
      if (stunChance > 0 && Math.random() < stunChance) {
        fight.stunSeconds = Math.max(fight.stunSeconds ?? 0, 2);
        n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `💫 Boss ${boss.name} został ogłuszony!`, kind: 'hit' as const }].slice(-30);
      }
      const criticalChance = Math.max(0, Math.min(1, 0.1 + (skillProgress?.basicPoints ?? 0) * 0.002 + metin2CombatChance(gear.criticalChance) / 100));
      const critical = Math.random() < criticalChance;
      if (critical) { damage = Math.floor(damage * 2); n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `💥 CIOS KRYTYCZNY: ${damage} obrażeń bossowi.`, kind: 'critical' as const }].slice(-30); }
      else n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `⚔️ Zadajesz bossowi ${damage} obrażeń.`, kind: 'damage' as const }].slice(-30);
      // D4: minimalne obrażenia solo liczone po odjęciu regeneracji — cios nigdy nie jest słabszy niż
      // PŻ/180 + regeneracja przypadająca na cios. Silniejsze ciosy nie dostają premii, a bossy bez regeneracji bez zmian.
      const regenPerHit = bossRegenPerHit(boss);
      if (regenPerHit > 0) damage = Math.max(damage, Math.ceil(boss.hp! / bossTargetHits(boss)) + regenPerHit);
      n = applyDragonSoulSteal(n, Math.min(damage, Math.max(0, fight.bossHp)), at);
      fight.bossHp -= damage;
    }
    if (fight.bossHp <= 0) {
      resolveBossVictory(at);
      break;
    }
    if ((fight.stunSeconds ?? 0) <= 0 && fight.bossClock >= (fight.slowSeconds && fight.slowSeconds > 0 ? BOSS_SLOW_ATTACK_EVERY : BOSS_ATTACK_EVERY)) {
      fight.bossClock = 0;
      const battleType = String(boss.battleType ?? 'MELEE').toUpperCase();
      const magicBoss = battleType === 'MAGIC';
      const rangedBoss = battleType === 'RANGE';
      const specialBoss = battleType === 'SPECIAL';
      const hasBaseAttack = boss.attack_min! > 0 || boss.attack_max! > 0;
      const enchant = boss.enchant;
      if (!specialBoss && enchant) {
        const poisonChance = Math.max(0, Math.min(100, enchant.poison ?? 0));
        if (poisonChance > 0 && (fight.playerPoisonTicksRemaining ?? 0) <= 0 && Math.random() * 100 < poisonChance) {
          const levelGap = boss.level === null ? 0 : n.level - boss.level;
          const levelAdjust = levelGap > 0 ? POISON_LEVEL_ADJUST[Math.min(8, levelGap)] : 100;
          if (levelGap <= 0 || Math.random() * 100 < levelAdjust) {
            fight.playerPoisonTicksRemaining = 10;
            fight.playerPoisonClock = 2;
            n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `☠️ Boss ${boss.name} zatruwa Cię!`, kind: 'hit' as const }].slice(-30);
          }
        }
        const stunChance = Math.max(0, Math.min(100, enchant.stun ?? 0));
        if (stunChance > 0 && (fight.playerStunSeconds ?? 0) <= 0 && Math.random() * 100 < stunChance) {
          fight.playerStunSeconds = 2;
          n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `💫 Boss ${boss.name} ogłusza Cię!`, kind: 'hit' as const }].slice(-30);
        }
      }
      const blocked = hasBaseAttack && !magicBoss && !rangedBoss && !specialBoss && gear.blockChance > 0 && Math.random() * 100 < Math.min(100, gear.blockChance);
      const dodged = hasBaseAttack && rangedBoss && gear.dodge > 0 && Math.random() * 100 < Math.min(100, gear.dodge);
      if (blocked || dodged) {
        n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: blocked ? '🛡️ Zablokowano atak bossa!' : '💨 Uniknięto dystansowego ataku bossa!', kind: 'info' as const }].slice(-30);
      } else if (hasBaseAttack && !specialBoss) {
        const incomingDefense = magicBoss ? n.magicDefense + gear.magicDefense : n.defense + gear.defense;
        let penetrationBonus = 0;
        let criticalMultiplier = 1;
        if (enchant) {
          const penetrateChance = combatChanceAfterResistance(enchant.penetrate ?? 0, gear.resistPenetrateChance);
          const criticalChance = combatChanceAfterResistance(enchant.critical ?? 0, gear.resistCriticalChance);
          if (penetrateChance > 0 && Math.random() * 100 < penetrateChance) {
            penetrationBonus = n.defense + gear.defense;
            n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🛡️ Boss ${boss.name} przebija Twoją obronę!`, kind: 'info' as const }].slice(-30);
          }
          if (criticalChance > 0 && Math.random() * 100 < criticalChance) {
            criticalMultiplier = 2;
            n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `💥 Boss ${boss.name} zadaje cios krytyczny!`, kind: 'critical' as const }].slice(-30);
          }
        }
        const rawIncoming = soloBossIncomingDamage(bossPowerAttack(boss), incomingDefense, penetrationBonus, criticalMultiplier);
        const attackResistance = magicBoss
          ? equipmentApplyResistance(n, 'APPLY_RESIST_MAGIC')
          : rangedBoss ? equipmentApplyResistance(n, 'APPLY_RESIST_BOW') : 0;
        const resistedIncoming = applyMobWeaponResistance(rawIncoming, attackResistance);
        const elementalIncoming = applyBossElementResistance(resistedIncoming, bossElementResistance(n, boss));
        const totalDamageReduction = Math.min(90, gear.monsterDamageReductionPercent + gear.normalHitDefendBonusPercent);
        const incoming = elementalIncoming <= 0 ? 0 : Math.max(1, Math.floor(elementalIncoming * (1 - totalDamageReduction / 100)));
        n.hp = Math.max(0, n.hp - incoming);
        if (n.hp > 0) n = autoDrinkHpPotion(n, n.maxHp + gear.maxHp, at);
        if (!magicBoss && !rangedBoss && !specialBoss && incoming > 0 && gear.reflectMeleePercent > 0) {
          const reflected = Math.floor(incoming * gear.reflectMeleePercent / 100);
          if (reflected > 0) {
            fight.bossHp = Math.max(0, fight.bossHp - reflected);
            n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🔁 Odbijasz ${reflected} obrażeń w ${boss.name}.`, kind: 'hit' as const }].slice(-30);
          }
        }
        if (fight.bossHp <= 0) {
          resolveBossVictory(at);
          break;
        }
        if (incoming > 0) n.battleLog = [...n.battleLog, { at: new Date(at).toISOString(), text: `🩸 ${boss.name} zadaje Ci ${incoming} obrażeń.`, kind: 'hit' as const }].slice(-30);
      }
    }
  }
  n.activeBossFight = n.activeBossFight ? fight : null;
  n.lastSimulatedAt = endedAt !== null ? endedAt : nextSimulationWatermark(c.lastSimulatedAt, seconds, now);
  return n;
}
export function formatCooldown(ms: number) { const total = Math.ceil(ms / 1000); const m = Math.floor(total / 60), s = total % 60; return `${m}:${String(s).padStart(2, '0')}`; }
