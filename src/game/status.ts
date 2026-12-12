import type { CharacterSave } from '../database/db';

export type StatusKey = 'vit' | 'int' | 'str' | 'dex';
export type CharacterStatus = Record<StatusKey, number>;

export const BASE_STATUS: Record<CharacterSave['classId'], CharacterStatus> = {
  warrior: { vit: 4, int: 3, str: 6, dex: 3 },
  sura: { vit: 3, int: 5, str: 5, dex: 3 },
  shaman: { vit: 4, int: 6, str: 3, dex: 3 },
  ninja: { vit: 3, int: 3, str: 4, dex: 6 }
};

export const STATUS_LIMIT = 90;
export const STATUS_POINTS_PER_LEVEL = 3;

export function initialStatus(classId: CharacterSave['classId']): CharacterStatus {
  return { ...BASE_STATUS[classId] };
}

export function statusPointsForLevel(level: number): number {
  return Math.min(270, Math.max(0, Math.floor(level - 1) * STATUS_POINTS_PER_LEVEL));
}

function shamanIntAttack(intelligence: number): number {
  const cycle = [1, 1, 1, 2, 0, 2, 1, 1, 2];
  let total = 0;
  for (let point = 0; point < intelligence; point++) total += cycle[point % cycle.length];
  return total;
}

export function dodgeFromDexterity(dexterity: number): number {
  const dex = Math.max(0, Math.floor(dexterity));
  if (dex <= 20) return Math.floor(dex / 2);
  if (dex <= 50) return 10 + Math.floor((dex - 20) / 3);
  return 20 + Math.floor((dex - 50) / 4);
}

export function statusBonuses(character: Pick<CharacterSave, 'classId' | 'status'>) {
  const { vit, int, str, dex } = character.status;
  let attack = 0;
  if (character.classId === 'warrior' || character.classId === 'sura') {
    attack += Math.floor(str * 1.5);
    attack += Math.floor(dex / 9);
  } else if (character.classId === 'ninja') {
    attack += Math.floor(str / 4);
    attack += Math.floor(dex * 1.5);
  } else if (character.classId === 'shaman') {
    attack += shamanIntAttack(int);
    attack += Math.floor(dex / 3);
  }
  return {
    attack,
    defense: Math.floor(vit * 3 / 4),
    maxHp: vit * 40,
    maxMp: int * 20,
    magicAttack: int * 2,
    magicDefense: Math.floor(vit / 3) + int,
    dodge: dodgeFromDexterity(dex)
  };
}
