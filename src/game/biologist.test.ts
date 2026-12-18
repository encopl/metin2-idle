import { describe, expect, it } from 'vitest';
import { biologistCooldownLeft, emptyBiologistSave, turnInBiologistItem, type BiologistTask } from './biologist';
import { BIOLOGIST_TASKS } from './biologistTasks';
const task: BiologistTask = { id: 'idle-test-01', title: 'Próba biologa', levelRequired: 10, itemVnum: 900001, itemName: 'Próbka testowa', requiredCount: 2, acceptanceChance: 50, cooldownMs: 60_000, reward: { attack: 3, maxHp: 50 }, source: 'idle-balance' };
const inventory = [{ id: 'stack', name: 'Próbka testowa', quantity: 3, source: 'game-balance' as const, vnum: 900001 }];
describe('biologist turn-in engine', () => {
 it('rejects invalid level without consuming inventory', () => { const r = turnInBiologistItem({ level: 9, inventory, task, now: 1000, random: () => 0 }); expect(r.reason).toBe('level'); expect(r.inventory[0].quantity).toBe(3); });
 it('consumes a rejected item but allows an immediate next attempt', () => {
  const failed = turnInBiologistItem({ level: 10, inventory, task, now: 1000, random: () => 0.9 });
  expect(failed.accepted).toBe(false);
  expect(failed.inventory[0].quantity).toBe(2);
  expect(failed.progress.nextAttemptAt).toBe(0);
  const immediateRetry = turnInBiologistItem({ level: 10, inventory: failed.inventory, progress: failed.progress, task, now: 1001, random: () => 0 });
  expect(immediateRetry.ok).toBe(true);
  expect(immediateRetry.accepted).toBe(true);
  expect(immediateRetry.progress.nextAttemptAt).toBe(1001 + 60_000);
});
 it('blocks another attempt during cooldown', () => { const p = { ...emptyBiologistSave(), taskId: task.id, nextAttemptAt: 2000 }; const r = turnInBiologistItem({ level: 10, inventory, progress: p, task, now: 1999, random: () => 0 }); expect(r.reason).toBe('cooldown'); expect(r.inventory[0].quantity).toBe(3); });
 it('awards permanent bonuses exactly once after required accepted items', () => { const a = turnInBiologistItem({ level: 10, inventory, task, now: 1000, random: () => 0 }); const b = turnInBiologistItem({ level: 10, inventory: a.inventory, progress: { ...a.progress, nextAttemptAt: 0 }, task, now: 2000, random: () => 0 }); expect(b.completed).toBe(true); expect(b.progress.permanentBonus).toEqual({ attack: 3, attackPercent: 0, defense: 0, maxHp: 50, maxMp: 0, moveSpeedPercent: 0, attackSpeedPercent: 0, monsterDamageReductionPercent: 0, playerDamageReductionPercent: 0, playerDamageBonusPercent: 0, monsterDamageBonusPercent: 0 }); const c = turnInBiologistItem({ level: 10, inventory: b.inventory, progress: b.progress, task, now: 3000, random: () => 0 }); expect(c.reason).toBe('invalid-task'); expect(c.progress.permanentBonus.attack).toBe(3); });
 it('reports cooldown remaining without negative values', () => { expect(biologistCooldownLeft({ ...emptyBiologistSave(), nextAttemptAt: 5000 }, 4000)).toBe(1000); expect(biologistCooldownLeft(emptyBiologistSave(), 9000)).toBe(0); });
});
it('requires and consumes the final spirit stone before granting the reward', () => {
  const withStone: BiologistTask = { ...task, completionItemVnum: 900002, completionItemName: 'Kamień końcowy', reward: { moveSpeedPercent: 10 }, rewardItems: [{ vnum: 50109, name: 'Szkatułka testowa', quantity: 1 }] };
  const first = turnInBiologistItem({ level: 10, inventory: [...inventory, { id: 'stone', name: 'Kamień końcowy', quantity: 1, source: 'game-balance', vnum: 900002 }], task: withStone, now: 1000, random: () => 0 });
  const second = turnInBiologistItem({ level: 10, inventory: first.inventory, progress: { ...first.progress, acceptedCount: 1, nextAttemptAt: 0 }, task: withStone, now: 2000, random: () => 0 });
  expect(second.completed).toBe(false);
  expect(second.progress.awaitingCompletionItem).toBe(true);
  expect(second.inventory.some(item => item.vnum === 50109)).toBe(false);
  const final = turnInBiologistItem({ level: 10, inventory: second.inventory, progress: second.progress, task: withStone, now: 3000, random: () => 0 });
  expect(final.completed).toBe(true);
  expect(final.progress.permanentBonus.moveSpeedPercent).toBe(10);
  expect(final.inventory.some(item => item.vnum === 900002)).toBe(false);
  expect(final.inventory.filter(item => item.vnum === 50109)).toHaveLength(1);
  expect(final.inventory.find(item => item.vnum === 50109)).toMatchObject({ quantity: 1, source: 'server-proto' });
});

it('persists percentage attack and monster resistance bonuses after research completion', () => {
  const rewardTask: BiologistTask = { ...task, requiredCount: 1, reward: { attackPercent: 10, monsterDamageReductionPercent: 10 } };
  const result = turnInBiologistItem({ level: 10, inventory, task: rewardTask, now: 1000, random: () => 0 });
  expect(result.completed).toBe(true);
  expect(result.progress.permanentBonus.attackPercent).toBe(10);
  expect(result.progress.permanentBonus.monsterDamageReductionPercent).toBe(10);
});

it('does not allow a later research stage before its prerequisite', () => {
  const later: BiologistTask = { ...task, id: 'later', requiresTaskId: 'earlier' };
  const result = turnInBiologistItem({ level: 20, inventory, task: later, now: 1000, random: () => 0 });
  expect(result.reason).toBe('invalid-task');
  expect(result.inventory[0].quantity).toBe(3);
});

it('configures eight official research stages with their respective success cooldowns', () => {
  expect(BIOLOGIST_TASKS).toHaveLength(8);
  expect(BIOLOGIST_TASKS.slice(0, 2).every(row => row.cooldownMs === 12 * 60 * 60 * 1000)).toBe(true);
  expect(BIOLOGIST_TASKS.slice(2).every(row => row.cooldownMs === 22 * 60 * 60 * 1000)).toBe(true);
});


describe('official Biologist cooldown rules', () => {
  const research = BIOLOGIST_TASKS[0];
  const researchInventory = [{ id: 'orc-tooth-stack', name: research.itemName, quantity: 3, source: 'server-proto' as const, vnum: research.itemVnum }];

  it('sets the configured 12-hour cooldown after an accepted research item and blocks attempts until it expires', () => {
    const now = 1_000_000;
    const accepted = turnInBiologistItem({ level: research.levelRequired, inventory: researchInventory, task: research, now, random: () => 0 });
    const cooldownMs = 12 * 60 * 60 * 1000;
    expect(accepted.accepted).toBe(true);
    expect(accepted.progress.nextAttemptAt).toBe(now + cooldownMs);

    const blocked = turnInBiologistItem({ level: research.levelRequired, inventory: accepted.inventory, progress: accepted.progress, task: research, now: now + cooldownMs - 1, random: () => 0 });
    expect(blocked.reason).toBe('cooldown');
    expect(blocked.inventory).toEqual(accepted.inventory);

    const afterExpiry = turnInBiologistItem({ level: research.levelRequired, inventory: accepted.inventory, progress: accepted.progress, task: research, now: now + cooldownMs, random: () => 0 });
    expect(afterExpiry.ok).toBe(true);
    expect(afterExpiry.accepted).toBe(true);
  });

  it('allows an immediate retry after a rejected item in a shipped research task', () => {
    const first = turnInBiologistItem({ level: research.levelRequired, inventory: researchInventory, task: research, now: 5_000, random: () => 0.99 });
    expect(first.ok).toBe(true);
    expect(first.accepted).toBe(false);
    expect(first.progress.nextAttemptAt).toBe(0);
    const retry = turnInBiologistItem({ level: research.levelRequired, inventory: first.inventory, progress: first.progress, task: research, now: 5_001, random: () => 0 });
    expect(retry.ok).toBe(true);
    expect(retry.accepted).toBe(true);
    expect(retry.progress.nextAttemptAt).toBe(5_001 + research.cooldownMs);
  });
});


it('configures verified ebonite chest rewards and exact proto materials for all eight stages', () => {
  expect(BIOLOGIST_TASKS.map(row => row.rewardItems?.[0]?.vnum)).toEqual([50109, 50110, 50111, 50112, 50113, 50114, 50115, 50114]);
  expect(BIOLOGIST_TASKS.slice(2).map(row => ({ item: row.itemVnum, stone: row.completionItemVnum, count: row.requiredCount, level: row.levelRequired, prerequisite: row.requiresTaskId }))).toEqual([
    { item: 30015, stone: 30222, count: 15, level: 50, prerequisite: 'biologist-research-2' },
    { item: 30050, stone: 30223, count: 20, level: 60, prerequisite: 'biologist-research-3' },
    { item: 30165, stone: 30224, count: 25, level: 70, prerequisite: 'biologist-research-4' },
    { item: 30166, stone: 30225, count: 30, level: 80, prerequisite: 'biologist-research-5' },
    { item: 30167, stone: 30226, count: 40, level: 85, prerequisite: 'biologist-research-6' },
    { item: 30168, stone: 30227, count: 50, level: 90, prerequisite: 'biologist-research-7' }
  ]);
  expect(BIOLOGIST_TASKS[2].reward).toEqual({ defense: 60 });
  expect(BIOLOGIST_TASKS[3].reward).toEqual({ attack: 50 });
  expect(BIOLOGIST_TASKS[4].reward).toEqual({ moveSpeedPercent: 11, monsterDamageReductionPercent: 10 });
  expect(BIOLOGIST_TASKS[5].reward).toEqual({ attackPercent: 10, attackSpeedPercent: 6 });
  expect(BIOLOGIST_TASKS[6].reward).toEqual({ monsterDamageReductionPercent: 10 });
  expect(BIOLOGIST_TASKS[7].reward).toEqual({ monsterDamageBonusPercent: 8 });
  expect(BIOLOGIST_TASKS.slice(4).map(row => ({ item: row.itemVnum, stone: row.completionItemVnum, count: row.requiredCount, level: row.levelRequired }))).toEqual([
    { item: 30165, stone: 30224, count: 25, level: 70 },
    { item: 30166, stone: 30225, count: 30, level: 80 },
    { item: 30167, stone: 30226, count: 40, level: 85 },
    { item: 30168, stone: 30227, count: 50, level: 90 }
  ]);
});


describe('Biologist inventory and reward integrity', () => {
  it('applies every configured permanent bonus when a stage completes without a final stone', () => {
    const rewardTask: BiologistTask = {
      ...task, requiredCount: 1,
      reward: { attack: 2, attackPercent: 3, defense: 4, maxHp: 5, maxMp: 6,
        moveSpeedPercent: 7, attackSpeedPercent: 8, monsterDamageReductionPercent: 9,
        playerDamageReductionPercent: 10, playerDamageBonusPercent: 11, monsterDamageBonusPercent: 12 }
    };
    const result = turnInBiologistItem({ level: 10, inventory, task: rewardTask, now: 1000, random: () => 0 });
    expect(result.completed).toBe(true);
    expect(result.progress.permanentBonus).toEqual({
      attack: 2, attackPercent: 3, defense: 4, maxHp: 5, maxMp: 6,
      moveSpeedPercent: 7, attackSpeedPercent: 8, monsterDamageReductionPercent: 9,
      playerDamageReductionPercent: 10, playerDamageBonusPercent: 11, monsterDamageBonusPercent: 12
    });
  });

  it('does not consume timed or individually modified research items', () => {
    const timed = { ...inventory[0], id: 'timed', expiresAt: 50_000 };
    const modified = { ...inventory[0], id: 'modified', dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }] };
    const result = turnInBiologistItem({ level: 10, inventory: [timed, modified], task, now: 1000, random: () => 0 });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('missing-item');
    expect(result.inventory).toEqual([timed, modified]);
  });

  it('rejects duplicate inventory IDs and malformed progress without consuming anything', () => {
    const duplicate = [inventory[0], { ...inventory[0], quantity: 2 }];
    const duplicateResult = turnInBiologistItem({ level: 10, inventory: duplicate, task, now: 1000, random: () => 0 });
    expect(duplicateResult.ok).toBe(false);
    expect(duplicateResult.inventory).toEqual(duplicate);

    const malformedProgress = { ...emptyBiologistSave(), acceptedCount: Number.MAX_SAFE_INTEGER + 1 };
    const progressResult = turnInBiologistItem({ level: 10, inventory, progress: malformedProgress, task, now: 1000, random: () => 0 });
    expect(progressResult.ok).toBe(false);
    expect(progressResult.inventory).toEqual(inventory);
    expect(progressResult.progress).toEqual(emptyBiologistSave());
  });

  it('keeps reward stacks safe and never merges into timed or bonus-modified entries', () => {
    const rewardTask: BiologistTask = {
      ...task, requiredCount: 1, reward: {},
      rewardItems: [{ vnum: 50109, name: 'Szkatułka testowa', quantity: 2 }]
    };
    const full = { id: 'full', name: 'Szkatułka testowa', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 50109 };
    const timed = { id: 'timed-reward', name: 'Szkatułka testowa', quantity: 3, source: 'server-proto' as const, vnum: 50109, expiresAt: 90_000 };
    const modified = { id: 'modified-reward', name: 'Szkatułka testowa', quantity: 4, source: 'server-proto' as const, vnum: 50109, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }] };
    const result = turnInBiologistItem({ level: 10, inventory: [...inventory, full, timed, modified], task: rewardTask, now: 1000, random: () => 0, protoItems: [{ id: 50109, type: 'ITEM_GIFTBOX', antiFlag: 'NONE', wear: 'NONE' }] });
    expect(result.completed).toBe(true);
    expect(result.inventory.find(item => item.id === 'full')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.inventory.find(item => item.id === 'timed-reward')?.quantity).toBe(3);
    expect(result.inventory.find(item => item.id === 'modified-reward')?.quantity).toBe(4);
    expect(result.inventory.filter(item => item.vnum === 50109).map(item => item.quantity)).toEqual([Number.MAX_SAFE_INTEGER, 3, 4, 2]);
  });

  it('does not permit switching active research stages or repeating an exhausted accepted count', () => {
    const active = { ...emptyBiologistSave(), taskId: task.id, acceptedCount: 1, nextAttemptAt: 0 };
    const other = { ...task, id: 'another-task' };
    expect(turnInBiologistItem({ level: 10, inventory, progress: active, task: other, now: 1000, random: () => 0 }).reason).toBe('invalid-task');
    const exhausted = { ...active, acceptedCount: task.requiredCount };
    expect(turnInBiologistItem({ level: 10, inventory, progress: exhausted, task, now: 1000, random: () => 0 }).reason).toBe('invalid-task');
    const rejectedOnly = { ...emptyBiologistSave(), taskId: task.id, acceptedCount: 0 };
    expect(turnInBiologistItem({ level: 10, inventory, progress: rejectedOnly, task: other, now: 1000, random: () => 0 }).ok).toBe(true);
  });
});


it('rejects refined quest samples and prevents permanent bonus overflow before consumption', () => {
  const refinedSample = { ...inventory[0], id: 'refined-sample', refineLevel: 1 };
  const missing = turnInBiologistItem({ level: 10, inventory: [refinedSample], task, now: 1000, random: () => 0 });
  expect(missing.reason).toBe('missing-item');
  expect(missing.inventory).toEqual([refinedSample]);

  const overflowProgress = {
    ...emptyBiologistSave(),
    permanentBonus: { ...emptyBiologistSave().permanentBonus, attack: Number.MAX_SAFE_INTEGER }
  };
  const overflow = turnInBiologistItem({ level: 10, inventory, progress: overflowProgress, task, now: 1000, random: () => 0 });
  expect(overflow.ok).toBe(false);
  expect(overflow.inventory).toEqual(inventory);
});


describe('stackability of Biologist completion rewards', () => {
  const rewardTask: BiologistTask = {
    ...task, requiredCount: 1, reward: {}, rewardItems: [{ vnum: 900003, name: 'Unikalny przedmiot', quantity: 2 }]
  };

  it('grants ANTI_STACK rewards as separate units and normalizes a legacy stack', () => {
    const legacy = { id: 'legacy-unique', name: 'Unikalny przedmiot', quantity: 2, source: 'server-proto' as const, vnum: 900003 };
    const result = turnInBiologistItem({
      level: 10, inventory: [inventory[0], legacy], task: rewardTask, now: 1000, random: () => 0,
      protoItems: [{ id: 900003, type: 'ITEM_USE', antiFlag: 'ANTI_DROP | ANTI_STACK', wear: 'NONE' }]
    });
    expect(result.completed).toBe(true);
    const rewards = result.inventory.filter(item => item.vnum === 900003);
    expect(rewards).toHaveLength(4);
    expect(rewards.every(item => item.quantity === 1)).toBe(true);
    expect(new Set(rewards.map(item => item.id)).size).toBe(4);
  });

  it('continues stacking ordinary rewards when proto metadata allows it', () => {
    const existing = { id: 'ordinary-chest', name: 'Zwykła szkatułka', quantity: 3, source: 'server-proto' as const, vnum: 900004 };
    const ordinaryTask = { ...rewardTask, rewardItems: [{ vnum: 900004, name: 'Zwykła szkatułka', quantity: 2 }] };
    const result = turnInBiologistItem({
      level: 10, inventory: [inventory[0], existing], task: ordinaryTask, now: 1000, random: () => 0,
      protoItems: [{ id: 900004, type: 'ITEM_GIFTBOX', antiFlag: 'NONE', wear: 'NONE' }]
    });
    expect(result.completed).toBe(true);
    expect(result.inventory.filter(item => item.vnum === 900004)).toHaveLength(1);
    expect(result.inventory.find(item => item.vnum === 900004)?.quantity).toBe(5);
  });

  it('keeps rewards separate when proto metadata is unavailable', () => {
    const result = turnInBiologistItem({ level: 10, inventory, task: rewardTask, now: 1000, random: () => 0 });
    expect(result.inventory.filter(item => item.vnum === 900003)).toHaveLength(2);
    expect(result.inventory.filter(item => item.vnum === 900003).every(item => item.quantity === 1)).toBe(true);
  });
});


it('starts a new stack instead of overflowing a full stack on a Biologist reward', () => {
  const full = { id: 'full-chest', name: 'Zwykła szkatułka', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 900004 };
  const ordinaryTask = { ...task, requiredCount: 1, rewardItems: [{ vnum: 900004, name: 'Zwykła szkatułka', quantity: 2 }] };
  const result = turnInBiologistItem({
    level: 10, inventory: [inventory[0], full], task: ordinaryTask, now: 1000, random: () => 0,
    protoItems: [{ id: 900004, type: 'ITEM_GIFTBOX', antiFlag: 'NONE', wear: 'NONE' }]
  });
  expect(result.completed).toBe(true);
  expect(result.inventory.find(item => item.id === 'full-chest')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
  expect(result.inventory.filter(item => item.vnum === 900004)).toHaveLength(2);
  expect(result.inventory.find(item => item.id !== 'full-chest' && item.vnum === 900004)?.quantity).toBe(2);
});
