import type { HuntQuestSave } from '../database/db';

export interface HuntQuestMob {
  id: number;
  name: string | null;
  rank: string;
  type?: string;
  level: number | null;
  hp: number | null;
  damageMin: number | null;
  damageMax: number | null;
  defense: number | null;
  exp: number | null;
  goldMin: number | null;
  goldMax: number | null;
}
export interface HuntContract {
  id: string;
  mobId: number;
  mobName: string;
  mobLevel: number;
  requiredKills: number;
  progress: number;
  rewardExp: number;
  rewardYang: number;
}
const REQUIRED_KILLS = 10;
const validMob = (mob: HuntQuestMob) =>
  Number.isSafeInteger(mob.id) && mob.id > 0 &&
  typeof mob.name === 'string' && mob.name.trim().length > 0 &&
  (!mob.type || mob.type === 'MONSTER' || mob.type === 'STONE') &&
  Number.isSafeInteger(mob.level) && (mob.level ?? 0) > 0 &&
  ['hp','damageMin','damageMax','defense','exp','goldMin','goldMax'].every(key =>
    Number.isSafeInteger(mob[key as keyof HuntQuestMob]) && (mob[key as keyof HuntQuestMob] as number) >= 0
  ) && (mob.hp ?? 0) > 0 && mob.rank !== 'BOSS' && mob.rank !== 'KING';

export function emptyHuntQuestSave(): HuntQuestSave {
  return { active: null, completedIds: [] };
}

export function buildHuntContracts(level: number, mobs: readonly HuntQuestMob[], completedIds: readonly string[] = []): HuntContract[] {
  if (!Number.isSafeInteger(level) || level < 1) return [];
  const tier = Math.floor((level - 1) / 10);
  return mobs.filter(validMob).filter(mob => {
    const mobLevel = mob.level as number;
    const id = `hunt-${mob.id}-tier-${tier}`;
    return mobLevel >= Math.max(1, level - 8) && mobLevel <= level + 4 && !completedIds.includes(id);
  }).map(mob => {
    const mobLevel = mob.level as number;
    const averageYang = Math.floor(((mob.goldMin as number) + (mob.goldMax as number)) / 2);
    return {
      id: `hunt-${mob.id}-tier-${tier}`,
      mobId: mob.id,
      mobName: mob.name!.trim(),
      mobLevel,
      requiredKills: REQUIRED_KILLS,
      progress: 0,
      rewardExp: Math.max(25, (mob.exp as number) * 4),
      rewardYang: Math.max(10, averageYang * 4)
    };
  }).sort((a,b) => Math.abs(a.mobLevel-level)-Math.abs(b.mobLevel-level) || b.rewardExp-a.rewardExp).slice(0,5);
}

export function acceptHuntContract(save: HuntQuestSave | null | undefined, contract: HuntContract): HuntQuestSave | null {
  const current = save ?? emptyHuntQuestSave();
  if (current.active || !contract || typeof contract.id !== 'string' ||
      !Number.isSafeInteger(contract.mobId) || contract.mobId <= 0 ||
      !Number.isSafeInteger(contract.requiredKills) || contract.requiredKills < 1 ||
      !Number.isSafeInteger(contract.rewardExp) || contract.rewardExp < 0 ||
      !Number.isSafeInteger(contract.rewardYang) || contract.rewardYang < 0 ||
      current.completedIds.includes(contract.id)) return null;
  return { active: { ...contract, progress: 0 }, completedIds: [...current.completedIds] };
}

export function recordHuntQuestKill(save: HuntQuestSave | null | undefined, mobId: number): { save: HuntQuestSave; completed: HuntContract | null } {
  const current = save ?? emptyHuntQuestSave();
  const active = current.active;
  if (!active || active.mobId !== mobId || !Number.isSafeInteger(active.progress) ||
      !Number.isSafeInteger(active.requiredKills) || active.progress < 0 ||
      active.progress >= active.requiredKills) return { save: current, completed: null };
  const progress = active.progress + 1;
  if (progress < active.requiredKills) {
    return { save: { ...current, active: { ...active, progress } }, completed: null };
  }
  const completed = { ...active, progress };
  return {
    save: { active: null, completedIds: [...new Set([...current.completedIds, active.id])] },
    completed
  };
}

export function abandonHuntContract(save: HuntQuestSave | null | undefined): HuntQuestSave {
  const current = save ?? emptyHuntQuestSave();
  return { active: null, completedIds: [...current.completedIds] };
}
