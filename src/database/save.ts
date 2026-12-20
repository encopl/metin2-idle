import { DEFAULT_HP_POTION_THRESHOLD } from '../game/potions';
import { isAtLevelCap } from '../game/expCurve';
import { db, type CharacterSave, type EquipmentSlot, type EquippedItem, type InventoryEntry, type BattleEvent, type HuntGroupSave, type MobCombatTarget, type SkillProgressSave } from './db';
import { initialStatus, statusPointsForLevel, type CharacterStatus } from '../game/status';
import { isAvailableItemData, isUnavailableItemVnum } from '../game/itemRules';
import { readDiscoverySave } from '../game/discovery';
import { readTitleId } from '../game/titles';
import { emptyAlchemySave, normalizeAlchemySave, type AlchemySave, type DragonSoulType } from '../game/alchemy';
import { dragonSoulStoneForVnum } from '../game/dragonSoulAlchemy';
import { emptyBiologistSave, type BiologistSave } from '../game/biologist';
import { repairStoryQuestSave } from '../game/storyQuests';
import { repairSideQuestSave } from '../game/sideQuests';
import { readSocketedStones } from '../game/soulStones';
import { companionForId } from '../game/companions';
import { isWeaponSkinUnlocked } from '../game/weaponSkins';

const equipmentSlots: EquipmentSlot[] = ['weapon', 'body', 'head', 'shield', 'bracelet', 'boots', 'necklace', 'earrings', 'belt', 'costumeBody', 'costumeHair'];
const classSpecs: Record<CharacterSave['classId'], string[]> = {
  warrior: ['body', 'mental'],
  sura: ['weapon', 'black-magic'],
  shaman: ['dragon', 'healer'],
  ninja: ['blade', 'archer']
};
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown, fallback: number, min = 0) => typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
const safeInteger = (value: unknown, fallback: number, min = 0) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : fallback;
const safeFinite = (value: unknown, fallback: number, min = 0) =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && Math.abs(value) <= Number.MAX_SAFE_INTEGER ? value : fallback;
const requiredText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

function readStatus(value: unknown, classId: CharacterSave['classId']): CharacterStatus {
  if (value === undefined) return initialStatus(classId);
  if (!isRecord(value) || !['vit', 'int', 'str', 'dex'].every(key => typeof value[key] === 'number' && Number.isInteger(value[key]) && (value[key] as number) >= 1 && (value[key] as number) <= 90)) {
    throw new Error('Plik zawiera nieprawidłowe statystyki postaci.');
  }
  return { vit: value.vit as number, int: value.int as number, str: value.str as number, dex: value.dex as number };
}

function readInventory(value: unknown): InventoryEntry[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('Nieprawidłowy plecak w pliku zapisu.');
  const ids = new Set<string>();
  return value.map((entry): InventoryEntry => {
    if (!isRecord(entry) || !requiredText(entry.id) || !requiredText(entry.name) ||
      typeof entry.quantity !== 'number' || !Number.isSafeInteger(entry.quantity) || entry.quantity < 1 ||
      (entry.source !== 'game-balance' && entry.source !== 'wiki' && entry.source !== 'server-proto') ||
      (entry.vnum !== undefined && (typeof entry.vnum !== 'number' || !Number.isSafeInteger(entry.vnum) || entry.vnum <= 0)) ||
      (entry.refineLevel !== undefined && (typeof entry.refineLevel !== 'number' || !Number.isInteger(entry.refineLevel) || entry.refineLevel < 0 || entry.refineLevel > 9)) ||
      (entry.expiresAt !== undefined && (typeof entry.expiresAt !== 'number' || !Number.isSafeInteger(entry.expiresAt) || entry.expiresAt <= 0)) ||
      (entry.dragonSoulAdditionalApplies !== undefined && (!Array.isArray(entry.dragonSoulAdditionalApplies) ||
        !entry.dragonSoulAdditionalApplies.every(apply => isRecord(apply) && requiredText(apply.type) && typeof apply.value === 'number' && Number.isFinite(apply.value) && Math.abs(apply.value) <= Number.MAX_SAFE_INTEGER)))) {
      throw new Error('Plik zawiera nieprawidłowy przedmiot w plecaku.');
    }
    if (ids.has(entry.id)) throw new Error('Plik zawiera powtórzony identyfikator przedmiotu w plecaku.');
    ids.add(entry.id);
    return {
      id: entry.id, name: entry.name, quantity: entry.quantity, source: entry.source,
      ...(typeof entry.vnum === 'number' ? { vnum: entry.vnum } : {}),
      refineLevel: typeof entry.refineLevel === 'number' ? entry.refineLevel : 0,
      ...(typeof entry.expiresAt === 'number' ? { expiresAt: entry.expiresAt } : {}),
      ...(Array.isArray(entry.dragonSoulAdditionalApplies) ? {
        dragonSoulAdditionalApplies: entry.dragonSoulAdditionalApplies.map(apply => ({
          type: String((apply as Record<string, unknown>).type),
          value: (apply as Record<string, unknown>).value as number
        }))
      } : {}),
      ...(readSocketedStones(entry.sockets) ? { sockets: readSocketedStones(entry.sockets) } : {})
    };
  }).filter(entry => !isUnavailableItemVnum(entry.vnum) && !/^(ksi[eę]ga|opaska) zapomnienia$/i.test(entry.name.trim()));
}

function readEquipment(value: unknown): CharacterSave['equipment'] {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) throw new Error('Nieprawidłowy ekwipunek w pliku zapisu.');
  const result: NonNullable<CharacterSave['equipment']> = {};
  for (const slot of equipmentSlots) {
    const raw = value[slot];
    if (raw === undefined || raw === null) continue;
    if (!isRecord(raw) || !Number.isSafeInteger(raw.vnum) || (raw.vnum as number) <= 0 ||
      !requiredText(raw.name) || raw.slot !== slot || !Array.isArray(raw.applies) || !Array.isArray(raw.values) ||
      (raw.expiresAt !== undefined && (typeof raw.expiresAt !== 'number' || !Number.isSafeInteger(raw.expiresAt) || raw.expiresAt <= 0)) ||
      (raw.refineLevel !== undefined && (typeof raw.refineLevel !== 'number' || !Number.isInteger(raw.refineLevel) || raw.refineLevel < 0 || raw.refineLevel > 9))) {
      throw new Error('Plik zawiera nieprawidłowy założony przedmiot.');
    }
    if (isUnavailableItemVnum(raw.vnum as number) || /^(ksi[eę]ga|opaska) zapomnienia$/i.test(String(raw.name).trim())) continue;
    const applies = raw.applies.map(apply => {
      if (!isRecord(apply) || !requiredText(apply.type) || typeof apply.value !== 'number' || !Number.isFinite(apply.value) || Math.abs(apply.value) > Number.MAX_SAFE_INTEGER) {
        throw new Error('Plik zawiera nieprawidłowy bonus wyposażenia.');
      }
      return { type: apply.type, value: apply.value };
    });
    if (!raw.values.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER)) throw new Error('Plik zawiera nieprawidłowe wartości przedmiotu.');
    const item: EquippedItem = { ...(typeof raw.expiresAt === 'number' ? { expiresAt: raw.expiresAt } : {}), vnum: raw.vnum as number, name: raw.name, slot, ...(requiredText(raw.weaponType) ? { weaponType: raw.weaponType } : {}), refineLevel: typeof raw.refineLevel === 'number' ? raw.refineLevel : 0, applies, values: raw.values as number[], ...(readSocketedStones(raw.sockets) ? { sockets: readSocketedStones(raw.sockets) } : {}) };
    result[slot] = item;
  }
  return result;
}

function readAlchemy(value: unknown, inventory: InventoryEntry[], now: number): AlchemySave {
  if (value === undefined) return emptyAlchemySave(now);
  if (!isRecord(value)) throw new Error('Plik zawiera nieprawidłowy zapis alchemii.');
  const equippedStoneIds: Partial<Record<DragonSoulType, string>> = {};
  if (isRecord(value.equippedStoneIds)) {
    for (const type of ['diamond', 'ruby', 'jade', 'sapphire', 'garnet', 'onyx'] as const) {
      const id = value.equippedStoneIds[type];
      if (typeof id !== 'string') continue;
      const item = inventory.find(entry => entry.id === id && entry.quantity > 0);
      if (dragonSoulStoneForVnum(item?.vnum)?.type === type) equippedStoneIds[type] = id;
    }
  }
  return normalizeAlchemySave({
    dailyResetAt: finite(value.dailyResetAt, 0),
    dailyFragmentsExchanged: finite(value.dailyFragmentsExchanged, 0),
    activeUntil: finite(value.activeUntil, 0),
    equippedStoneIds
  }, now);
}

function readTimedExpeditionBuffs(value: unknown, now: number): NonNullable<CharacterSave['timedExpeditionBuffs']> {
  if (!Array.isArray(value)) return [];
  const result = new Map<string, NonNullable<CharacterSave['timedExpeditionBuffs']>[number]>();
  for (const raw of value) {
    if (!isRecord(raw) || !requiredText(raw.id) ||
        !Number.isSafeInteger(raw.expiresAt) || (raw.expiresAt as number) <= now) continue;
    if (raw.id === 'hunters-appearance') {
      result.set(raw.id, {
        id: 'hunters-appearance',
        name: requiredText(raw.name) ? raw.name : 'Błogosławieństwo Łowcy (7 dni)',
        expiresAt: raw.expiresAt as number,
        maxHp: 2000,
        monsterDamagePercent: 10
      });
      continue;
    }
    const companion = companionForId(raw.id);
    if (!companion || raw.maxHp !== companion.maxHp || raw.monsterDamagePercent !== companion.monsterDamagePercent) continue;
    result.set(raw.id, {
      id: companion.id,
      name: requiredText(raw.name) ? raw.name : companion.name,
      expiresAt: raw.expiresAt as number,
      maxHp: companion.maxHp,
      monsterDamagePercent: companion.monsterDamagePercent
    });
  }
  return [...result.values()];
}

function readStringIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => requiredText(id) && id.length <= 160))].slice(0, 2000);
}

function readStoryQuests(value: unknown): NonNullable<CharacterSave['storyQuests']> {
  if (!isRecord(value)) return { activeQuestId: null, progress: 0, completedIds: [], pendingDecisionId: null, decisions: {} };
  const decisions: Record<string, string> = {};
  if (isRecord(value.decisions)) {
    for (const [id, choice] of Object.entries(value.decisions)) {
      if (Object.keys(decisions).length >= 200) break;
      if (requiredText(id) && id.length <= 160 && requiredText(choice) && choice.length <= 160) {
        decisions[id] = choice;
      }
    }
  }
  return {
    activeQuestId: value.activeQuestId === null || value.activeQuestId === undefined
      ? null : requiredText(value.activeQuestId) ? value.activeQuestId.slice(0, 160) : null,
    progress: Math.min(1_000_000, safeInteger(value.progress, 0)),
    completedIds: readStringIds(value.completedIds),
    pendingDecisionId: value.pendingDecisionId === null || value.pendingDecisionId === undefined
      ? null : requiredText(value.pendingDecisionId) ? value.pendingDecisionId.slice(0, 160) : null,
    decisions
  };
}

function readSideQuests(value: unknown): NonNullable<CharacterSave['sideQuests']> {
  if (!isRecord(value)) return { activeQuestId: null, progress: 0, completedIds: [] };
  return {
    activeQuestId: value.activeQuestId === null || value.activeQuestId === undefined
      ? null : requiredText(value.activeQuestId) ? value.activeQuestId.slice(0, 160) : null,
    progress: Math.min(1_000_000, safeInteger(value.progress, 0)),
    completedIds: readStringIds(value.completedIds)
  };
}

function readCampaign(value: unknown): NonNullable<CharacterSave['campaign']> {
  if (!isRecord(value)) return { completedChapterIds: [], activeChapterId: null, progress: 0 };
  return {
    completedChapterIds: readStringIds(value.completedChapterIds),
    activeChapterId: value.activeChapterId === null || value.activeChapterId === undefined
      ? null : requiredText(value.activeChapterId) ? value.activeChapterId.slice(0, 160) : null,
    progress: Math.min(1_000_000, safeInteger(value.progress, 0))
  };
}

function readHuntQuests(value: unknown): NonNullable<CharacterSave['huntQuests']> {
  if (!isRecord(value)) return { active: null, completedIds: [] };
  const raw = value.active;
  let active: NonNullable<CharacterSave['huntQuests']>['active'] = null;
  if (isRecord(raw) && requiredText(raw.id) && requiredText(raw.mobName) &&
      Number.isSafeInteger(raw.mobId) && (raw.mobId as number) > 0 &&
      Number.isSafeInteger(raw.mobLevel) && (raw.mobLevel as number) >= 1 &&
      Number.isSafeInteger(raw.requiredKills) && (raw.requiredKills as number) > 0 &&
      Number.isSafeInteger(raw.progress) && (raw.progress as number) >= 0 &&
      Number.isSafeInteger(raw.rewardExp) && (raw.rewardExp as number) >= 0 &&
      Number.isSafeInteger(raw.rewardYang) && (raw.rewardYang as number) >= 0) {
    const requiredKills = Math.min(100_000, raw.requiredKills as number);
    active = {
      id: raw.id.slice(0, 160),
      mobId: raw.mobId as number,
      mobName: raw.mobName.slice(0, 120),
      mobLevel: raw.mobLevel as number,
      requiredKills,
      progress: Math.min(requiredKills, raw.progress as number),
      rewardExp: raw.rewardExp as number,
      rewardYang: raw.rewardYang as number
    };
  }
  return { active, completedIds: readStringIds(value.completedIds) };
}

function readDemonTower(value: unknown): NonNullable<CharacterSave['demonTower']> {
  const empty = { status: 'idle' as const, stageIndex: 0, stageProgress: 0, startedAt: null, upgradeUsed: false, blacksmith: null, completedRuns: 0 };
  if (value === undefined || value === null) return empty;
  if (!isRecord(value) ||
      !['idle', 'active', 'completed'].includes(String(value.status)) ||
      !Number.isSafeInteger(value.stageIndex) || (value.stageIndex as number) < 0 || (value.stageIndex as number) > 9 ||
      (value.stageProgress !== undefined && (!Number.isSafeInteger(value.stageProgress) || (value.stageProgress as number) < 0 || (value.stageProgress as number) > 8)) ||
      !(value.startedAt === null || (Number.isSafeInteger(value.startedAt) && (value.startedAt as number) >= 0)) ||
      (value.upgradeUsed !== undefined && typeof value.upgradeUsed !== 'boolean') ||
      !(value.blacksmith === null || value.blacksmith === undefined || ['jeweler', 'weaponsmith', 'armorer'].includes(String(value.blacksmith))) ||
      (value.completedRuns !== undefined && (!Number.isSafeInteger(value.completedRuns) || (value.completedRuns as number) < 0)) ||
      (value.lastCompletedAt !== undefined && (!Number.isSafeInteger(value.lastCompletedAt) || (value.lastCompletedAt as number) < 0))) {
    throw new Error('Plik zawiera nieprawidłowy zapis Wieży Demonów.');
  }
  const status = value.status as 'idle' | 'active' | 'completed';
  const stageIndex = value.stageIndex as number;
  const stageProgress = safeInteger(value.stageProgress, 0);
  const startedAt = value.startedAt as number | null;
  const maxProgressByStage = [0, 3, 5, 1, 4, 4, 8, 0, 0];
  if ((status === 'active' && (startedAt === null || stageIndex >= 9 || stageProgress > maxProgressByStage[stageIndex])) ||
      (status === 'completed' && (stageIndex !== 9 || stageProgress !== 0)) ||
      (status === 'idle' && (stageIndex !== 0 || stageProgress !== 0))) {
    throw new Error('Plik zawiera niespójny postęp Wieży Demonów.');
  }
  return {
    status,
    stageIndex,
    stageProgress,
    startedAt,
    upgradeUsed: value.upgradeUsed === true,
    blacksmith: value.blacksmith === 'jeweler' || value.blacksmith === 'weaponsmith' || value.blacksmith === 'armorer' ? value.blacksmith : null,
    completedRuns: Math.min(1_000_000_000, safeInteger(value.completedRuns, 0)),
    ...(typeof value.lastCompletedAt === 'number' ? { lastCompletedAt: value.lastCompletedAt } : {})
  };
}

function readBossVictories(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([bossId, count]) =>
    /^[a-z0-9_-]{1,80}$/i.test(bossId) && Number.isSafeInteger(count) && (count as number) >= 0
  ).map(([bossId, count]) => [bossId, count as number]));
}

function readAchievements(value: unknown): NonNullable<CharacterSave['achievements']> {
  if (!isRecord(value)) return { unlockedIds: [], claimedIds: [], claimedItemIds: [] };
  return {
    unlockedIds: readStringIds(value.unlockedIds),
    claimedIds: readStringIds(value.claimedIds),
    claimedItemIds: readStringIds(value.claimedItemIds)
  };
}

function readBiologist(value: unknown): BiologistSave {
  if (value === undefined || value === null) return emptyBiologistSave();
  if (!isRecord(value)) throw new Error('Plik zawiera nieprawidłowy postęp Biologa.');
  const rawBonus = isRecord(value.permanentBonus) ? value.permanentBonus : {};
  const bonusKeys = ['attack', 'attackPercent', 'defense', 'maxHp', 'maxMp', 'moveSpeedPercent', 'attackSpeedPercent', 'monsterDamageReductionPercent', 'playerDamageReductionPercent', 'playerDamageBonusPercent', 'monsterDamageBonusPercent'] as const;
  const permanentBonus = Object.fromEntries(bonusKeys.map(key => [key, safeInteger(rawBonus[key], 0)])) as BiologistSave['permanentBonus'];
  const completedTaskIds = Array.isArray(value.completedTaskIds)
    ? [...new Set(value.completedTaskIds.filter((id): id is string => requiredText(id)))]
    : [];
  const taskId = value.taskId === null || value.taskId === undefined
    ? null
    : requiredText(value.taskId) ? value.taskId : null;
  const acceptedCount = taskId === null ? 0 : safeInteger(value.acceptedCount, 0);
  const awaitingCompletionItem = taskId !== null && value.awaitingCompletionItem === true;
  return {
    taskId,
    acceptedCount,
    nextAttemptAt: safeInteger(value.nextAttemptAt, 0),
    completedTaskIds,
    ...(awaitingCompletionItem ? { awaitingCompletionItem: true } : {}),
    permanentBonus
  };
}

function readBattleLog(value: unknown): BattleEvent[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('Nieprawidłowy dziennik walki w pliku zapisu.');
  return value.slice(-30).map(event => {
    if (!isRecord(event) || !requiredText(event.at) || event.at.length > 40 || !Number.isFinite(Date.parse(event.at)) || typeof event.text !== 'string' ||
      !['hit', 'damage', 'heal', 'critical', 'loot', 'reward', 'level', 'death', 'info'].includes(String(event.kind))) {
      throw new Error('Plik zawiera nieprawidłowy wpis dziennika walki.');
    }
    return { at: event.at, text: event.text.slice(0, 500), kind: event.kind as BattleEvent['kind'] };
  });
}

function skillMasteryFor(basicPoints: number, bookSuccesses: number, stoneSuccesses: number): SkillProgressSave['mastery'] {
  if (stoneSuccesses >= 10) return 'perfect';
  if (bookSuccesses >= 55) return 'grand-master';
  if (basicPoints >= 17) return 'master';
  return 'basic';
}

/** Podsumowanie łupów sesji: tylko poprawne VNUM-y i ilości, najwyżej 200 pozycji. */
function readLootSession(value: unknown): CharacterSave['lootSession'] {
  if (!isRecord(value) || !Number.isSafeInteger(value.since) || (value.since as number) < 0 || !Array.isArray(value.items)) return null;
  const items = value.items.filter((item): item is Record<string, unknown> => isRecord(item) &&
    Number.isSafeInteger(item.vnum) && (item.vnum as number) > 0 && typeof item.name === 'string' &&
    Number.isSafeInteger(item.quantity) && (item.quantity as number) > 0)
    .slice(0, 200)
    .map(item => ({ vnum: item.vnum as number, name: (item.name as string).slice(0, 120), quantity: item.quantity as number }));
  const stats = readLootSessionStats(value.stats);
  return items.length || stats ? { since: value.since as number, items, ...(stats ? { stats } : {}) } : null;
}

function readLootSessionStats(value: unknown): NonNullable<CharacterSave['lootSession']>['stats'] {
  if (!isRecord(value)) return undefined;
  const count = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0 ? v as number : 0;
  const mpPotions = Array.isArray(value.mpPotions) ? value.mpPotions.filter((row): row is Record<string, unknown> => isRecord(row) &&
    Number.isSafeInteger(row.vnum) && (row.vnum as number) > 0 && Number.isSafeInteger(row.count) && (row.count as number) > 0)
    .slice(0, 10).map(row => ({ vnum: row.vnum as number, count: row.count as number })) : [];
  return { kills: count(value.kills), exp: count(value.exp), yang: count(value.yang), mpPotions };
}

export function normalizeCharacter(raw: unknown): CharacterSave {
  if (!isRecord(raw) || !requiredText(raw.id) || !requiredText(raw.name) ||
    !['warrior', 'sura', 'shaman', 'ninja'].includes(String(raw.classId)) ||
    !requiredText(raw.specializationId) ||
    !classSpecs[raw.classId as CharacterSave['classId']].includes(raw.specializationId)) {
    throw new Error('Plik zawiera niekompletną lub nieprawidłową postać.');
  }
  const now = Date.now();
  const classId = raw.classId as CharacterSave['classId'];
  const level = safeInteger(raw.level, 1, 1);
  const status = readStatus(raw.status, classId);
  const statusHpBonus = status.vit * 40;
  const statusPoints = typeof raw.statusPoints === 'number' && Number.isInteger(raw.statusPoints) && raw.statusPoints >= 0 && raw.statusPoints <= 270
    ? raw.statusPoints : statusPointsForLevel(level);
  const skillLevel = Math.min(17, safeInteger(raw.skillLevel, 0));
  const skillBookSuccesses = Math.min(55, safeInteger(raw.skillBookSuccesses, 0));
  const skillStoneSuccesses = Math.min(10, safeInteger(raw.skillStoneSuccesses, 0));
  const skillMastery = skillMasteryFor(skillLevel, skillBookSuccesses, skillStoneSuccesses);
  const combat = isRecord(raw.combatState) ? raw.combatState : {};
  const combatState = {
    enemyHp: safeInteger(combat.enemyHp, 47, 1),
    playerClock: safeFinite(combat.playerClock, 0),
    enemyClock: safeFinite(combat.enemyClock, 0),
    skillClock: safeFinite(combat.skillClock, 0),
    respawn: safeInteger(combat.respawn, 0),
    mpRegenClock: safeFinite(combat.mpRegenClock, 0),
    hpRegenClock: safeFinite(combat.hpRegenClock, 0),
    skillClocks: isRecord(combat.skillClocks) ? Object.fromEntries(Object.entries(combat.skillClocks).filter(([,v]) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0).map(([k,v]) => [k, v as number])) : {},
    poisonSeconds: safeFinite(combat.poisonSeconds, 0), burnSeconds: safeFinite(combat.burnSeconds, 0), stunSeconds: safeFinite(combat.stunSeconds, 0), slowSeconds: safeFinite(combat.slowSeconds, 0), effectClock: safeFinite(combat.effectClock, 0), playerPoisonTicksRemaining: Math.max(0, Math.min(10, Math.floor(finite(combat.playerPoisonTicksRemaining, 0)))), playerPoisonClock: safeFinite(combat.playerPoisonClock, 0), playerStunSeconds: safeFinite(combat.playerStunSeconds, 0)
  };
  const skillProgress: Record<string, SkillProgressSave> = {};
  if (isRecord(raw.skillProgress)) for (const [id, value] of Object.entries(raw.skillProgress)) {
    if (!isRecord(value)) continue;
    const basicPoints = Math.max(0, Math.min(17, Math.floor(finite(value.basicPoints, 0))));
    const bookSuccesses = Math.max(0, Math.min(55, Math.floor(finite(value.bookSuccesses, 0))));
    const stoneSuccesses = Math.max(0, Math.min(10, Math.floor(finite(value.stoneSuccesses, 0))));
    const mastery = skillMasteryFor(basicPoints, bookSuccesses, stoneSuccesses);
    skillProgress[id] = { basicPoints, mastery, bookSuccesses, stoneSuccesses, nextAttemptAt: safeInteger(value.nextAttemptAt, 0) };
  }
  const maxHp = safeFinite(raw.maxHp, 100, 1);
  const maxMp = safeFinite(raw.maxMp, 100 + level * 5 + status.int * 20, 1);
  const equipment = readEquipment(raw.equipment);
  const inventory = readInventory(raw.inventory);
  const alchemy = readAlchemy(raw.alchemy, inventory, now);
  const gearHpBonus = equipmentSlots.reduce((sum, slot) => {
    const equipped = equipment?.[slot];
    return sum + (equipped?.applies.reduce((total, apply) => total + (apply.type === 'APPLY_MAX_HP' ? apply.value : 0), 0) ?? 0);
  }, 0);
  const expedition = (() => {
    if (raw.expedition === null || raw.expedition === undefined) return null;
    const value = raw.expedition;
    if (!isRecord(value) || !requiredText(value.id) || !requiredText(value.name) ||
      typeof value.startedAt !== 'number' || !Number.isSafeInteger(value.startedAt) || value.startedAt < 0 ||
      typeof value.endsAt !== 'number' || !Number.isSafeInteger(value.endsAt) || value.endsAt <= value.startedAt ||
      typeof value.durationSeconds !== 'number' || !Number.isSafeInteger(value.durationSeconds) || value.durationSeconds <= 0 ||
      !Number.isSafeInteger(value.durationSeconds * 1000) ||
      value.endsAt - value.startedAt !== value.durationSeconds * 1000 ||
      (value.kind !== undefined && !['training', 'exploration', 'hunt'].includes(String(value.kind))) ||
      (value.difficulty !== undefined && !['normal', 'hard', 'elite'].includes(String(value.difficulty)))) {
      throw new Error('Plik zawiera nieprawidłową wyprawę.');
    }
    return {
      id: value.id,
      name: value.name,
      kind: value.kind === 'exploration' || value.kind === 'hunt' ? value.kind : 'training',
      difficulty: value.difficulty === 'hard' || value.difficulty === 'elite' ? value.difficulty : 'normal',
      startedAt: value.startedAt,
      endsAt: value.endsAt,
      durationSeconds: value.durationSeconds
    } as NonNullable<CharacterSave['expedition']>;
  })();
  const activeBossFight = (() => {
    if (raw.activeBossFight === null || raw.activeBossFight === undefined) return null;
    const value = raw.activeBossFight;
    if (!isRecord(value) || !requiredText(value.bossId) ||
      typeof value.bossHp !== 'number' || !Number.isSafeInteger(value.bossHp) || value.bossHp < 0 ||
      typeof value.playerClock !== 'number' || !Number.isFinite(value.playerClock) || value.playerClock < 0 || value.playerClock > Number.MAX_SAFE_INTEGER ||
      typeof value.bossClock !== 'number' || !Number.isFinite(value.bossClock) || value.bossClock < 0 || value.bossClock > Number.MAX_SAFE_INTEGER ||
      (value.skillClock !== undefined && (typeof value.skillClock !== 'number' || !Number.isFinite(value.skillClock) || value.skillClock < 0 || value.skillClock > Number.MAX_SAFE_INTEGER))) {
      throw new Error('Plik zawiera nieprawidłową walkę z bossem.');
    }
    return {
      bossId: value.bossId,
      bossHp: value.bossHp,
      playerClock: value.playerClock,
      bossClock: value.bossClock,
      skillClock: safeFinite(value.skillClock, 0),
      skillClocks: isRecord(value.skillClocks) ? Object.fromEntries(Object.entries(value.skillClocks).filter(([, v]) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0).map(([key, v]) => [key, v as number])) : {},
      poisonSeconds: safeFinite(value.poisonSeconds, 0),
      burnSeconds: safeFinite(value.burnSeconds, 0),
      stunSeconds: safeFinite(value.stunSeconds, 0),
      slowSeconds: safeFinite(value.slowSeconds, 0),
      effectClock: safeFinite(value.effectClock, 0),
      playerPoisonTicksRemaining: Math.max(0, Math.min(10, Math.floor(finite(value.playerPoisonTicksRemaining, 0)))),
      playerPoisonClock: safeFinite(value.playerPoisonClock, 0),
      playerStunSeconds: safeFinite(value.playerStunSeconds, 0)
    };
  })();
  const item: CharacterSave = {
    id: raw.id,
    name: raw.name.trim().slice(0, 18),
    classId,
    specializationId: raw.specializationId,
    level,
    // Stage 10F: na poziomie maksymalnym (i w starszych zapisach powyżej 120) EXP nie jest naliczany — pasek EXP jest pusty.
    exp: isAtLevelCap(level) ? 0 : safeInteger(raw.exp, 0),
    skillPoints: Math.min(119, safeInteger(raw.skillPoints, Math.max(0, level - 1))),
    skillLevel,
    skillMastery,
    skillBookSuccesses,
    skillStoneSuccesses,
    skillNextBookAt: safeInteger(raw.skillNextBookAt, 0),
    skillProgress,
    createdAt: requiredText(raw.createdAt) ? raw.createdAt : new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    hp: Math.min(safeFinite(raw.hp, 100), maxHp + gearHpBonus + statusHpBonus),
    maxHp,
    mp: Math.min(safeFinite(raw.mp, maxMp), maxMp),
    maxMp,
    status,
    statusPoints,
    attack: safeFinite(raw.attack, 10),
    defense: safeFinite(raw.defense, 2),
    magicAttack: safeFinite(raw.magicAttack, level * 2, 0),
    magicDefense: safeFinite(raw.magicDefense, level, 0),
    yang: safeInteger(raw.yang, 0),
    kills: safeInteger(raw.kills, 0),
    lastSimulatedAt: now,
    totalOfflineSeconds: safeInteger(raw.totalOfflineSeconds, 0),
    battleLog: readBattleLog(raw.battleLog),
    inventory,
    alchemy,
    biologist: readBiologist(raw.biologist),
    huntQuests: readHuntQuests(raw.huntQuests),
    campaign: readCampaign(raw.campaign),
    storyQuests: repairStoryQuestSave(readStoryQuests(raw.storyQuests)),
    sideQuests: repairSideQuestSave(readSideQuests(raw.sideQuests)),
    achievements: readAchievements(raw.achievements),
    demonTower: readDemonTower(raw.demonTower),
    equipment,
    weaponSkinId: isWeaponSkinUnlocked(raw.weaponSkinId, level, readAchievements(raw.achievements).unlockedIds) ? raw.weaponSkinId as string : null,
    bossVictories: readBossVictories(raw.bossVictories),
    timedExpeditionBuffs: readTimedExpeditionBuffs(raw.timedExpeditionBuffs, now),
    expedition,
    autoCombat: typeof raw.autoCombat === 'boolean' ? raw.autoCombat : true,
    autoMpPotions: typeof raw.autoMpPotions === 'boolean' ? raw.autoMpPotions : true,
    autoHpPotionPercent: typeof raw.autoHpPotionPercent === 'number' && Number.isFinite(raw.autoHpPotionPercent) ? Math.max(0, Math.min(90, Math.round(raw.autoHpPotionPercent))) : DEFAULT_HP_POTION_THRESHOLD,
    activeCompanionId: typeof raw.activeCompanionId === 'string' && raw.activeCompanionId.trim() ? raw.activeCompanionId : null,
    lootSession: readLootSession(raw.lootSession),
    combatState,
    bossCooldowns: isRecord(raw.bossCooldowns) ? Object.fromEntries(Object.entries(raw.bossCooldowns).filter(([, timestamp]) => typeof timestamp === 'number' && Number.isSafeInteger(timestamp) && timestamp >= 0)) as Record<string, number> : {},
    activeBossFight,
    targetMob: raw.targetMob === null || raw.targetMob === undefined ? null : readTargetMob(raw.targetMob),
    huntGroup: readHuntGroup(raw.huntGroup),
    discovery: readDiscoverySave(raw.discovery),
    titleId: readTitleId(raw.titleId)
  };
  return item;
}

function readMobDrops(value: unknown): NonNullable<MobCombatTarget['drops']> {
  if (!Array.isArray(value)) return [];
  const groups = value.flatMap(rawGroup => {
    if (!isRecord(rawGroup) || !['drop', 'kill', 'limit'].includes(String(rawGroup.type)) || !Array.isArray(rawGroup.entries)) return [];
    const type = rawGroup.type as 'drop' | 'kill' | 'limit';
    if (type === 'kill' && (!Number.isSafeInteger(rawGroup.killDrop) || (rawGroup.killDrop as number) <= 0)) return [];
    if (type === 'limit' && (!Number.isSafeInteger(rawGroup.levelLimit) || (rawGroup.levelLimit as number) < 0)) return [];
    const entries = rawGroup.entries.filter((entry): entry is Record<string, unknown> => {
      if (!isRecord(entry)) return false;
      const validExtraRaw = entry.extraRaw === undefined ||
        (Array.isArray(entry.extraRaw) && entry.extraRaw.every(value => Number.isSafeInteger(value)));
      return Number.isSafeInteger(entry.itemVnum) && (entry.itemVnum as number) > 0 &&
        isAvailableItemData({ id: entry.itemVnum as number, name: typeof entry.itemName === 'string' ? entry.itemName : undefined }) &&
        Number.isSafeInteger(entry.quantity) && (entry.quantity as number) > 0 &&
        typeof entry.chanceRaw === 'number' && Number.isFinite(entry.chanceRaw) &&
        entry.chanceRaw >= 0 && entry.chanceRaw <= Number.MAX_SAFE_INTEGER &&
        (entry.itemName === null || typeof entry.itemName === 'string') &&
        validExtraRaw;
    }).map(entry => ({
      itemVnum: entry.itemVnum as number,
      itemName: typeof entry.itemName === 'string' ? entry.itemName : null,
      quantity: entry.quantity as number,
      chanceRaw: entry.chanceRaw as number,
      extraRaw: Array.isArray(entry.extraRaw) ? entry.extraRaw as number[] : []
    }));
    if (!entries.length) return [];
    return [{
      type,
      killDrop: type === 'kill' ? rawGroup.killDrop as number : null,
      ...(type === 'limit' ? { levelLimit: rawGroup.levelLimit as number } : {}),
      entries
    }];
  });
  return groups;
}

function readMobEnchant(value: unknown): MobCombatTarget['enchant'] {
  if (!isRecord(value)) return null;
  const keys = ['curse', 'slow', 'poison', 'stun', 'critical', 'penetrate'] as const;
  const result: NonNullable<MobCombatTarget['enchant']> = {};
  for (const key of keys) {
    const raw = value[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) result[key] = Math.max(0, Math.min(100, raw));
  }
  return result;
}

/** Stage 14: grupa polowania. Uszkodzona grupa nie blokuje wczytania zapisu — postać wraca wtedy do jednego celu. */
function readHuntGroup(value: unknown): HuntGroupSave | null {
  if (!isRecord(value) || !Array.isArray(value.targets) || !value.targets.length || value.targets.length > 3 || !Array.isArray(value.members)) return null;
  try {
    const targets = value.targets.map(readTargetMob);
    const ids = new Set(targets.map(target => target.id));
    const members = value.members.filter(isRecord).slice(0, 2).flatMap(member => Number.isSafeInteger(member.targetId) && ids.has(member.targetId as number) && Number.isSafeInteger(member.hp) && (member.hp as number) > 0
      ? [{ targetId: member.targetId as number, hp: member.hp as number, enemyClock: Number.isSafeInteger(member.enemyClock) && (member.enemyClock as number) >= 0 ? member.enemyClock as number : 0 }]
      : []);
    const respawn = Number.isSafeInteger(value.respawn) && (value.respawn as number) >= 0 ? Math.min(60, value.respawn as number) : 0;
    return { targets, members, respawn };
  } catch { return null; }
}
function readTargetMob(value: unknown): MobCombatTarget {
  if (!isRecord(value) || !Number.isSafeInteger(value.id) || (value.id as number) <= 0 || !requiredText(value.name) ||
    !Number.isSafeInteger(value.hp) || (value.hp as number) < 1 ||
    !Number.isSafeInteger(value.damageMin) || (value.damageMin as number) < 0 ||
    !Number.isSafeInteger(value.damageMax) || (value.damageMax as number) < 0 ||
    !Number.isSafeInteger(value.defense) || (value.defense as number) < 0 ||
    !Number.isSafeInteger(value.exp) || (value.exp as number) < 0 ||
    !Number.isSafeInteger(value.goldMin) || (value.goldMin as number) < 0 ||
    !Number.isSafeInteger(value.goldMax) || (value.goldMax as number) < 0 ||
    (value.level !== null && value.level !== undefined && (!Number.isSafeInteger(value.level) || (value.level as number) < 0)) ||
    (value.damageMax as number) < (value.damageMin as number) ||
    (value.goldMax as number) < (value.goldMin as number)) {
    throw new Error('Plik zawiera nieprawidłowy cel polowania.');
  }
  const rawResistances = isRecord(value.resistances) ? value.resistances : {};
  const resistances = Object.fromEntries(Object.entries(rawResistances).map(([key, resistance]) => [
    key,
    typeof resistance === 'number' && Number.isFinite(resistance) ? Math.max(-100, Math.min(100, resistance)) : null
  ])) as Record<string, number | null>;
  const raceBonuses: NonNullable<MobCombatTarget['raceBonus']>[] = [
    'APPLY_ATTBONUS_UNDEAD', 'APPLY_ATTBONUS_DEVIL', 'APPLY_ATTBONUS_ANIMAL',
    'APPLY_ATTBONUS_ORC', 'APPLY_ATTBONUS_MILGYO', 'APPLY_ATTBONUS_INSECT',
    'APPLY_ATTBONUS_DESERT', 'APPLY_ATTBONUS_HUMAN', 'APPLY_ATTBONUS_MONSTER'
  ];
  const elements: NonNullable<MobCombatTarget['element']>[] = ['fire', 'wind', 'lightning', 'ice', 'earth', 'dark', 'neutral'];
  return {
    ...(value as unknown as MobCombatTarget),
    battleType: requiredText(value.battleType) ? value.battleType : 'MELEE',
    regenCycle: Number.isSafeInteger(value.regenCycle) && (value.regenCycle as number) > 0 ? value.regenCycle as number : null,
    regenPercent: Number.isSafeInteger(value.regenPercent) && (value.regenPercent as number) >= 0 && (value.regenPercent as number) <= 100 ? value.regenPercent as number : null,
    raceBonus: raceBonuses.includes(value.raceBonus as NonNullable<MobCombatTarget['raceBonus']>) ? value.raceBonus as NonNullable<MobCombatTarget['raceBonus']> : null,
    element: elements.includes(value.element as NonNullable<MobCombatTarget['element']>) ? value.element as NonNullable<MobCombatTarget['element']> : 'neutral',
    resistances,
    enchant: readMobEnchant(value.enchant),
    drops: readMobDrops(value.drops)
  };
}

// Stage 17: do 4 postaci (prośba właściciela 20.12.2026). Wszystkie są w tabeli `characters` (bez zmiany schematu Dexie);
// która jest aktywna, pamięta urządzenie (localStorage), jak inne ustawienia widoku. Zapis i eksport obejmują wszystkie postacie.
export const MAX_CHARACTERS = 4;
const ACTIVE_CHARACTER_KEY = 'stones-chronicles:active-character';
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
const deviceStorage = (): StorageLike | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export function activeCharacterId(store: StorageLike | null = deviceStorage()): string | null {
  try { return store?.getItem(ACTIVE_CHARACTER_KEY) || null; } catch { return null; }
}
export function setActiveCharacterId(id: string, store: StorageLike | null = deviceStorage()): void {
  try { store?.setItem(ACTIVE_CHARACTER_KEY, id); } catch { /* tryb prywatny Safari: zostaje ostatnio grana postać */ }
}
/** Aktywna postać: zapamiętana na urządzeniu, a gdy jej brak (stary zapis, import) — ostatnio zapisana. */
export function pickActiveCharacter<T extends { id: string; updatedAt?: string }>(characters: readonly T[], activeId: string | null): T | null {
  if (!characters.length) return null;
  return characters.find(row => row.id === activeId) ?? [...characters].sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')))[0];
}
export async function listCharacters(): Promise<CharacterSave[]> {
  return (await db.characters.toArray()).sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
}
export async function getCharacter() { return pickActiveCharacter(await db.characters.toArray(), activeCharacterId()); }
/** Usuwa postać (prośba właściciela 20.12.2026). Czeka na zapisy w kolejce, żeby autozapis nie przywrócił usuniętej postaci. */
export async function deleteCharacter(id: string): Promise<void> {
  await enqueueCharacterWrite(id, async () => { await db.characters.delete(id); });
}

// Serialize every character mutation through one queue. A mutation reads the latest
// persisted value inside a Dexie read/write transaction, so it cannot apply a
// stale React closure over a newer inventory/Yang snapshot.
const pendingCharacterWrites = new Map<string, Promise<unknown>>();
// Imports replace the whole character table. Writes queued during an import must
// wait until its transaction commits, otherwise a stale autosave can restore old data.
let characterWriteGate: Promise<void> = Promise.resolve();

function enqueueCharacterWrite<T>(characterId: string, operation: () => Promise<T>): Promise<T> {
  const previous = pendingCharacterWrites.get(characterId) ?? Promise.resolve();
  const write = previous.catch(() => undefined).then(() => characterWriteGate).then(operation);
  pendingCharacterWrites.set(characterId, write);
  void write.finally(() => {
    if (pendingCharacterWrites.get(characterId) === write) pendingCharacterWrites.delete(characterId);
  }).catch(() => undefined);
  return write;
}

export async function flushCharacterWrites() {
  // Drain writes that were queued while an earlier batch was still settling.
  while (pendingCharacterWrites.size > 0) {
    const batch = [...pendingCharacterWrites.values()];
    await Promise.all(batch.map(write => write.catch(() => undefined)));
  }
}

export async function updateCharacter(
  updater: (current: CharacterSave) => CharacterSave | null
): Promise<CharacterSave | null> {
  const current = await getCharacter();
  if (!current) return null;
  return enqueueCharacterWrite(current.id, () => db.transaction('rw', db.characters, async () => {
    const latest = await db.characters.get(current.id);
    if (!latest) return null;
    const updated = updater(latest);
    if (!updated || updated.id !== latest.id) return latest;
    const snapshot = { ...updated, updatedAt: new Date().toISOString() };
    await db.characters.put(snapshot);
    return snapshot;
  }));
}

export async function saveCharacter(character: CharacterSave) {
  const snapshot = { ...character, updatedAt: new Date().toISOString() };
  await enqueueCharacterWrite(character.id, async () => {
    await db.characters.put(snapshot);
  });
}
export async function exportSave() {
  await flushCharacterWrites();
  const payload = { format: 'metin2-idle-save', version: 2, exportedAt: new Date().toISOString(), characters: await db.characters.toArray() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'metin2-idle-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function normalizeImportedCharacters(values: unknown[]): CharacterSave[] {
  if (!values.length) throw new Error('Plik zapisu nie zawiera żadnej postaci.');
  const characters = values.map(normalizeCharacter);
  const ids = new Set<string>();
  for (const character of characters) {
    if (ids.has(character.id)) throw new Error('Plik zapisu zawiera powtórzoną postać.');
    ids.add(character.id);
  }
  return characters;
}

export async function importSave(file: File) {
  let parsed: unknown;
  try { parsed = JSON.parse(await file.text()); } catch { throw new Error('Plik zapisu nie zawiera prawidłowego JSON.'); }
  if (!isRecord(parsed) || parsed.format !== 'metin2-idle-save' || ![1, 2].includes(Number(parsed.version)) || !Array.isArray(parsed.characters)) {
    throw new Error('Nieprawidłowy plik zapisu.');
  }
  // Validate before locking writes; malformed imports must not pause normal gameplay.
  const characters = normalizeImportedCharacters(parsed.characters);
  // Drain writes already in flight, then gate all new writes until the replacement
  // transaction commits. This prevents a stale autosave racing the import.
  await flushCharacterWrites();
  const previousGate = characterWriteGate;
  let releaseImport!: () => void;
  const importGate = new Promise<void>(resolve => { releaseImport = resolve; });
  characterWriteGate = previousGate.then(() => importGate);
  await previousGate;
  try {
    await db.transaction('rw', db.characters, async () => {
      await db.characters.clear();
      for (const character of characters) await db.characters.put(character);
    });
  } finally {
    releaseImport();
  }
}
