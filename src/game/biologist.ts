import type { InventoryEntry } from '../database/db';

export interface BiologistBonus { attack?: number; attackPercent?: number; defense?: number; maxHp?: number; maxMp?: number; moveSpeedPercent?: number; attackSpeedPercent?: number; monsterDamageReductionPercent?: number; playerDamageReductionPercent?: number; playerDamageBonusPercent?: number }
export interface BiologistTask {
  id: string; title: string; levelRequired: number; itemVnum: number; itemName: string;
  requiredCount: number; acceptanceChance: number; cooldownMs: number; reward: BiologistBonus;
  rewardItems?: { vnum: number; name: string; quantity: number }[];
  completionItemVnum?: number; completionItemName?: string; requiresTaskId?: string;
  source: 'wiki' | 'idle-balance'; sourceUrl?: string;
}
export interface BiologistSave { taskId: string | null; acceptedCount: number; nextAttemptAt: number; completedTaskIds: string[]; awaitingCompletionItem?: boolean; permanentBonus: Required<BiologistBonus> }
export interface BiologistTurnInResult { ok: boolean; reason?: 'invalid-task' | 'level' | 'cooldown' | 'missing-item' | 'missing-completion-item'; inventory: InventoryEntry[]; progress: BiologistSave; accepted: boolean; completed: boolean; chance: number }
export const emptyBiologistSave = (): BiologistSave => ({ taskId: null, acceptedCount: 0, nextAttemptAt: 0, completedTaskIds: [], permanentBonus: { attack: 0, attackPercent: 0, defense: 0, maxHp: 0, maxMp: 0, moveSpeedPercent: 0, attackSpeedPercent: 0, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0 } });
function validTask(task: BiologistTask): boolean {
  return Boolean(task.id.trim() && task.title.trim() && task.itemName.trim() && (!task.requiresTaskId || task.requiresTaskId !== task.id)) && Number.isSafeInteger(task.levelRequired) && task.levelRequired >= 1 && Number.isSafeInteger(task.itemVnum) && task.itemVnum > 0 && Number.isSafeInteger(task.requiredCount) && task.requiredCount > 0 && Number.isFinite(task.acceptanceChance) && task.acceptanceChance >= 0 && task.acceptanceChance <= 100 && Number.isSafeInteger(task.cooldownMs) && task.cooldownMs >= 0 && Object.values(task.reward).every(value => value === undefined || (Number.isFinite(value) && value >= 0)) && (task.rewardItems ?? []).every(item => Number.isSafeInteger(item.vnum) && item.vnum > 0 && Boolean(item.name.trim()) && Number.isSafeInteger(item.quantity) && item.quantity > 0) && ((task.completionItemVnum === undefined && task.completionItemName === undefined) || (Number.isSafeInteger(task.completionItemVnum) && (task.completionItemVnum ?? 0) > 0 && Boolean(task.completionItemName?.trim())));
}
function grantRewardItems(inventory: InventoryEntry[], task: BiologistTask): InventoryEntry[] {
  const next = inventory.map(item => ({ ...item }));
  for (const reward of task.rewardItems ?? []) next.push({ id: crypto.randomUUID(), name: reward.name, quantity: reward.quantity, source: 'server-proto', vnum: reward.vnum });
  return next;
}
function consumeOne(inventory: InventoryEntry[], vnum: number): InventoryEntry[] | null {
  const index = inventory.findIndex(item => item.vnum === vnum && Number.isSafeInteger(item.quantity) && item.quantity > 0);
  if (index < 0) return null;
  const next = inventory.map(item => ({ ...item })); next[index].quantity -= 1;
  if (next[index].quantity === 0) next.splice(index, 1); return next;
}
/** One attempt consumes exactly one quest item, whether accepted or rejected. */
export function turnInBiologistItem(input: { level: number; inventory: InventoryEntry[]; progress?: BiologistSave | null; task: BiologistTask; now?: number; random?: () => number }): BiologistTurnInResult {
  const { task } = input; const now = input.now ?? Date.now(); const progress = input.progress ?? emptyBiologistSave();
  const chance = validTask(task) ? task.acceptanceChance : 0;
  const fail = (reason: BiologistTurnInResult['reason']): BiologistTurnInResult => ({ ok: false, reason, inventory: input.inventory.map(item => ({ ...item })), progress: { ...progress, completedTaskIds: [...progress.completedTaskIds], permanentBonus: { ...progress.permanentBonus } }, accepted: false, completed: false, chance });
  if (!validTask(task)) return fail('invalid-task');
  if (!Number.isSafeInteger(input.level) || input.level < task.levelRequired) return fail('level');
  if (progress.nextAttemptAt > now) return fail('cooldown');
  if (progress.completedTaskIds.includes(task.id) || (task.requiresTaskId && !progress.completedTaskIds.includes(task.requiresTaskId))) return fail('invalid-task');
  if (progress.taskId === task.id && progress.awaitingCompletionItem) {
    if (task.completionItemVnum === undefined) return fail('invalid-task');
    const finalInventory = consumeOne(input.inventory, task.completionItemVnum);
    if (!finalInventory) return fail('missing-completion-item');
    const completedProgress: BiologistSave = { ...progress, taskId: null, acceptedCount: 0, awaitingCompletionItem: false, nextAttemptAt: 0, completedTaskIds: [...progress.completedTaskIds, task.id], permanentBonus: { ...progress.permanentBonus } };
    for (const key of ['attack', 'attackPercent', 'defense', 'maxHp', 'maxMp', 'moveSpeedPercent', 'attackSpeedPercent', 'monsterDamageReductionPercent', 'playerDamageReductionPercent', 'playerDamageBonusPercent'] as const) completedProgress.permanentBonus[key] += task.reward[key] ?? 0;
    return { ok: true, inventory: grantRewardItems(finalInventory, task), progress: completedProgress, accepted: true, completed: true, chance };
  }
  const inventory = consumeOne(input.inventory, task.itemVnum); if (!inventory) return fail('missing-item');
  const roll = input.random?.() ?? Math.random(); if (!Number.isFinite(roll) || roll < 0 || roll >= 1) return fail('invalid-task');
  const accepted = roll < task.acceptanceChance / 100;
  const next: BiologistSave = { ...progress, taskId: task.id, acceptedCount: progress.taskId === task.id ? progress.acceptedCount : 0, completedTaskIds: [...progress.completedTaskIds], permanentBonus: { ...progress.permanentBonus } };
  if (!accepted) { next.nextAttemptAt = 0; return { ok: true, inventory, progress: next, accepted: false, completed: false, chance }; }
  next.acceptedCount += 1; const completed = next.acceptedCount >= task.requiredCount;
  if (completed && task.completionItemVnum !== undefined) { next.awaitingCompletionItem = true; next.nextAttemptAt = 0; }
  else if (completed) { next.completedTaskIds.push(task.id); next.taskId = null; next.acceptedCount = 0; next.nextAttemptAt = 0; for (const key of ['attack', 'attackPercent', 'defense', 'maxHp', 'maxMp', 'moveSpeedPercent', 'attackSpeedPercent', 'monsterDamageReductionPercent'] as const) next.permanentBonus[key] += task.reward[key] ?? 0; }
  else next.nextAttemptAt = now + task.cooldownMs;
  return { ok: true, inventory: completed && task.completionItemVnum === undefined ? grantRewardItems(inventory, task) : inventory, progress: next, accepted: true, completed: completed && task.completionItemVnum === undefined, chance };
}
export function biologistCooldownLeft(progress: BiologistSave | null | undefined, now = Date.now()): number { return Math.max(0, (progress?.nextAttemptAt ?? 0) - now); }