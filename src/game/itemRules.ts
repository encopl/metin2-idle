import type { CharacterSave } from '../database/db';

const CLASS_ANTI_FLAGS: Record<CharacterSave['classId'], string> = {
  warrior: 'ANTI_MUSA',
  ninja: 'ANTI_ASSASSIN',
  sura: 'ANTI_SURA',
  shaman: 'ANTI_MUDANG'
};

const CLASS_NAMES: Record<CharacterSave['classId'], string> = {
  warrior: 'Wojownik',
  ninja: 'Ninja',
  sura: 'Sura',
  shaman: 'Szaman'
};

export function blockedClassesByAntiFlag(antiFlag: string | null | undefined): CharacterSave['classId'][] {
  const flags = new Set((antiFlag ?? '').split('|').map(flag => flag.trim()).filter(Boolean));
  return (Object.keys(CLASS_ANTI_FLAGS) as CharacterSave['classId'][])
    .filter(classId => flags.has(CLASS_ANTI_FLAGS[classId]));
}

export function canClassUseItem(antiFlag: string | null | undefined, classId: CharacterSave['classId']): boolean {
  return !blockedClassesByAntiFlag(antiFlag).includes(classId);
}

export function formatBlockedClasses(antiFlag: string | null | undefined): string {
  return blockedClassesByAntiFlag(antiFlag).map(classId => CLASS_NAMES[classId]).join(', ');
}
