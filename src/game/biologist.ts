import type { InventoryEntry } from '../database/db';
import { addInventoryItem, addInventoryUnitSafely } from './inventory';
import { isStackableItem } from './itemRules';

export interface BiologistBonus { attack?: number; attackPercent?: number; defense?: number; maxHp?: number; maxMp?: number; moveSpeedPercent?: number; attackSpeedPercent?: number; monsterDamageReductionPercent?: number; playerDamageReductionPercent?: number; playerDamageBonusPercent?: number; monsterDamageBonusPercent?: number }
export interface BiologistProtoItem { id: number; type?: string | null; antiFlag?: string | null; wear?: string | null }
export interface BiologistTask {
  id: string; title: string; levelRequired: number; itemVnum: number; itemName: string;
  requiredCount: number; acceptanceChance: number; cooldownMs: number; reward: BiologistBonus;
  rewardItems?: { vnum: number; name: string; quantity: number }[];
  completionItemVnum?: number; completionItemName?: string; requiresTaskId?: string;
  source: 'wiki' | 'idle-balance'; sourceUrl?: string;
}
export interface BiologistSave { taskId: string | null; acceptedCount: number; nextAttemptAt: number; completedTaskIds: string[]; awaitingCompletionItem?: boolean; permanentBonus: Required<Omit<BiologistBonus, 'monsterDamageBonusPercent'>> & { monsterDamageBonusPercent?: number } }
export interface BiologistTurnInResult { ok: boolean; reason?: 'invalid-task' | 'level' | 'cooldown' | 'missing-item' | 'missing-completion-item'; inventory: InventoryEntry[]; progress: BiologistSave; accepted: boolean; completed: boolean; chance: number }

const BONUS_KEYS = ['attack', 'attackPercent', 'defense', 'maxHp', 'maxMp', 'moveSpeedPercent', 'attackSpeedPercent', 'monsterDamageReductionPercent', 'playerDamageReductionPercent', 'playerDamageBonusPercent', 'monsterDamageBonusPercent'] as const;
export const emptyBiologistSave = (): BiologistSave => ({ taskId: null, acceptedCount: 0, nextAttemptAt: 0, completedTaskIds: [], permanentBonus: { attack: 0, attackPercent: 0, defense: 0, maxHp: 0, maxMp: 0, moveSpeedPercent: 0, attackSpeedPercent: 0, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0, monsterDamageBonusPercent: 0 } });

function validTask(task: BiologistTask): boolean {
  if (!task || typeof task !== 'object' || !task.reward || typeof task.reward !== 'object') return false;
  if (typeof task.id !== 'string' || !task.id.trim() || typeof task.title !== 'string' || !task.title.trim() ||
      typeof task.itemName !== 'string' || !task.itemName.trim() || (task.requiresTaskId !== undefined &&
      (typeof task.requiresTaskId !== 'string' || !task.requiresTaskId.trim() || task.requiresTaskId === task.id))) return false;
  if (!Number.isSafeInteger(task.levelRequired) || task.levelRequired < 1 ||
      !Number.isSafeInteger(task.itemVnum) || task.itemVnum <= 0 ||
      !Number.isSafeInteger(task.requiredCount) || task.requiredCount <= 0 ||
      !Number.isFinite(task.acceptanceChance) || task.acceptanceChance < 0 || task.acceptanceChance > 100 ||
      !Number.isSafeInteger(task.cooldownMs) || task.cooldownMs < 0 ||
      !['wiki', 'idle-balance'].includes(task.source)) return false;
  if (!BONUS_KEYS.every(key => task.reward[key] === undefined ||
      (Number.isSafeInteger(task.reward[key]) && (task.reward[key] as number) >= 0))) return false;
  if (task.rewardItems !== undefined && (!Array.isArray(task.rewardItems) || !task.rewardItems.every(item =>
    Boolean(item && Number.isSafeInteger(item.vnum) && item.vnum > 0 &&
      typeof item.name === 'string' && item.name.trim() &&
      Number.isSafeInteger(item.quantity) && item.quantity > 0)))) return false;
  if ((task.completionItemVnum === undefined) !== (task.completionItemName === undefined)) return false;
  if (task.completionItemVnum !== undefined &&
      (!Number.isSafeInteger(task.completionItemVnum) || task.completionItemVnum <= 0 ||
       typeof task.completionItemName !== 'string' || !task.completionItemName.trim())) return false;
  return true;
}

function validInventory(inventory: InventoryEntry[]): boolean {
  if (!Array.isArray(inventory)) return false;
  const valid = inventory.every(item => {
    if (!item || typeof item.id !== 'string' || !item.id.trim() ||
        typeof item.name !== 'string' || !item.name.trim() ||
        !['game-balance', 'wiki', 'server-proto'].includes(item.source) ||
        !Number.isSafeInteger(item.quantity) || item.quantity <= 0) return false;
    if (item.vnum !== undefined && (!Number.isSafeInteger(item.vnum) || item.vnum <= 0)) return false;
    if (item.refineLevel !== undefined && (!Number.isSafeInteger(item.refineLevel) || item.refineLevel < 0 || item.refineLevel > 9)) return false;
    if (item.expiresAt !== undefined && (!Number.isSafeInteger(item.expiresAt) || item.expiresAt <= 0)) return false;
    if (item.dragonSoulAdditionalApplies !== undefined &&
        (!Array.isArray(item.dragonSoulAdditionalApplies) ||
         !item.dragonSoulAdditionalApplies.every(apply => Boolean(apply && typeof apply.type === 'string' && Number.isFinite(apply.value))))) return false;
    return true;
  });
  return valid && new Set(inventory.map(item => item.id)).size === inventory.length;
}

function validProgress(progress: BiologistSave): boolean {
  return Boolean(progress && typeof progress === 'object' &&
    (progress.taskId === null || (typeof progress.taskId === 'string' && progress.taskId.length > 0)) &&
    Number.isSafeInteger(progress.acceptedCount) && progress.acceptedCount >= 0 &&
    Number.isSafeInteger(progress.nextAttemptAt) && progress.nextAttemptAt >= 0 &&
    Array.isArray(progress.completedTaskIds) &&
    progress.completedTaskIds.every(id => typeof id === 'string' && id.length > 0) &&
    new Set(progress.completedTaskIds).size === progress.completedTaskIds.length &&
    typeof progress.permanentBonus === 'object' && progress.permanentBonus !== null &&
    BONUS_KEYS.every(key => Number.isSafeInteger(progress.permanentBonus[key] ?? 0) && (progress.permanentBonus[key] ?? 0) >= 0) &&
    (progress.awaitingCompletionItem === undefined || typeof progress.awaitingCompletionItem === 'boolean') &&
    (progress.taskId !== null || progress.acceptedCount === 0) &&
    (progress.awaitingCompletionItem !== true || progress.taskId !== null));
}

function cloneProgress(progress: BiologistSave): BiologistSave {
  return { ...progress, completedTaskIds: [...progress.completedTaskIds], permanentBonus: { ...progress.permanentBonus } };
}

function grantRewardItems(
  inventory: InventoryEntry[],
  task: BiologistTask,
  protoItems: BiologistProtoItem[]
): InventoryEntry[] {
  let next = inventory.map(item => ({ ...item }));
  for (const reward of task.rewardItems ?? []) {
    const protoItem = protoItems.find(item => item.id === reward.vnum);
    // Missing metadata is treated conservatively: never merge an unverified item.
    const stackable = protoItem ? isStackableItem(protoItem.antiFlag, protoItem.type, protoItem.wear) : false;
    const item = { id: '', name: reward.name, quantity: 1, source: 'server-proto' as const, vnum: reward.vnum };
    if (!stackable) {
      // Pierwsza jednostka dostaje własny identyfikator: pusty `id` psuł kolejne oddania u Biologa
      // (walidacja plecaka) i eksport/import zapisu, gdy dane item_proto nie były jeszcze wczytane.
      next = addInventoryItem(next, { ...item, id: crypto.randomUUID(), quantity: reward.quantity }, { stackable: false });
    } else {
      // Unit-safe insertion avoids failing the entire quest when an old stack is at MAX_SAFE_INTEGER.
      for (let unit = 0; unit < reward.quantity; unit += 1) {
        next = addInventoryUnitSafely(next, item, { stackable: true });
      }
    }
  }
  return next;
}

function consumeOne(inventory: InventoryEntry[], vnum: number): InventoryEntry[] | null {
  const index = inventory.findIndex(item => item.vnum === vnum &&
    Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
    (item.refineLevel ?? 0) === 0 && item.expiresAt === undefined && !item.dragonSoulAdditionalApplies?.length);
  if (index < 0) return null;
  const next = inventory.map(item => ({ ...item }));
  next[index].quantity -= 1;
  if (next[index].quantity === 0) next.splice(index, 1);
  return next;
}

function applyPermanentReward(progress: BiologistSave, task: BiologistTask): BiologistSave {
  const next = cloneProgress(progress);
  for (const key of BONUS_KEYS) next.permanentBonus[key] = (next.permanentBonus[key] ?? 0) + (task.reward[key] ?? 0);
  return next;
}

/** One attempt consumes exactly one quest item, whether accepted or rejected. */
export function turnInBiologistItem(input: { level: number; inventory: InventoryEntry[]; progress?: BiologistSave | null; task: BiologistTask; protoItems?: BiologistProtoItem[]; now?: number; random?: () => number }): BiologistTurnInResult {
  const { task } = input;
  const protoItems = Array.isArray(input.protoItems) ? input.protoItems : [];
  const now = input.now ?? Date.now();
  const progress = input.progress ?? emptyBiologistSave();
  const chance = validTask(task) ? task.acceptanceChance : 0;
  const safeInventory = validInventory(input.inventory);
  const safeProgress = validProgress(progress);
  const fail = (reason: BiologistTurnInResult['reason']): BiologistTurnInResult => ({
    ok: false, reason,
    inventory: Array.isArray(input.inventory) ? input.inventory.map(item => ({ ...item })) : [],
    progress: safeProgress ? cloneProgress(progress) : emptyBiologistSave(),
    accepted: false, completed: false, chance
  });
  if (!validTask(task) || !safeInventory || !safeProgress || !Number.isSafeInteger(now) || now < 0 ||
      !Number.isSafeInteger(now + task.cooldownMs) ||
      !BONUS_KEYS.every(key => Number.isSafeInteger((progress.permanentBonus[key] ?? 0) + (task.reward[key] ?? 0)))) return fail('invalid-task');
  if (!Number.isSafeInteger(input.level) || input.level < task.levelRequired) return fail('level');
  if (progress.nextAttemptAt > now) return fail('cooldown');
  if (progress.completedTaskIds.includes(task.id) ||
      (task.requiresTaskId && !progress.completedTaskIds.includes(task.requiresTaskId))) return fail('invalid-task');
  if (progress.taskId === task.id && progress.awaitingCompletionItem) {
    if (task.completionItemVnum === undefined) return fail('invalid-task');
    const finalInventory = consumeOne(input.inventory, task.completionItemVnum);
    if (!finalInventory) return fail('missing-completion-item');
    const completedProgress = applyPermanentReward({
      ...progress, taskId: null, acceptedCount: 0, awaitingCompletionItem: false,
      nextAttemptAt: 0, completedTaskIds: [...progress.completedTaskIds, task.id]
    }, task);
    return { ok: true, inventory: grantRewardItems(finalInventory, task, protoItems), progress: completedProgress, accepted: true, completed: true, chance };
  }
  if (progress.taskId !== null && progress.taskId !== task.id && (progress.acceptedCount > 0 || progress.awaitingCompletionItem)) return fail('invalid-task');
  if (progress.taskId === task.id && progress.acceptedCount >= task.requiredCount) return fail('invalid-task');
  const inventory = consumeOne(input.inventory, task.itemVnum);
  if (!inventory) return fail('missing-item');
  const roll = input.random?.() ?? Math.random();
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) return fail('invalid-task');
  const accepted = roll < task.acceptanceChance / 100;
  const next: BiologistSave = {
    ...cloneProgress(progress), taskId: task.id,
    acceptedCount: progress.taskId === task.id ? progress.acceptedCount : 0
  };
  if (!accepted) {
    next.nextAttemptAt = 0;
    return { ok: true, inventory, progress: next, accepted: false, completed: false, chance };
  }
  next.acceptedCount += 1;
  const completed = next.acceptedCount >= task.requiredCount;
  if (completed && task.completionItemVnum !== undefined) {
    next.awaitingCompletionItem = true;
    next.nextAttemptAt = 0;
  } else if (completed) {
    next.completedTaskIds.push(task.id);
    next.taskId = null;
    next.acceptedCount = 0;
    next.nextAttemptAt = 0;
    const rewarded = applyPermanentReward(next, task);
    return { ok: true, inventory: grantRewardItems(inventory, task, protoItems), progress: rewarded, accepted: true, completed: true, chance };
  } else next.nextAttemptAt = now + task.cooldownMs;
  return { ok: true, inventory, progress: next, accepted: true, completed: false, chance };
}

export function biologistCooldownLeft(progress: BiologistSave | null | undefined, now = Date.now()): number {
  if (!progress || !Number.isSafeInteger(progress.nextAttemptAt) || !Number.isSafeInteger(now)) return 0;
  return Math.max(0, progress.nextAttemptAt - now);
}
