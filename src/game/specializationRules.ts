import type { CharacterSave } from '../database/db';

export interface SpecializationBonus {
  attack: number;
  defense: number;
  maxHp: number;
  description: string;
}

// Autorski balans Metin2 Idle — nie są to oficjalne wartości ani formuły Gameforge.
export const SPECIALIZATION_BONUSES: Record<string, SpecializationBonus> = {
  body: { attack: 3, defense: 0, maxHp: 0, description: 'Silny nacisk na obrażenia w walce wręcz.' },
  mental: { attack: 0, defense: 3, maxHp: 0, description: 'Większa wytrzymałość i stabilna obrona.' },
  weapon: { attack: 4, defense: 0, maxHp: 0, description: 'Zaklęta broń zwiększa siłę ataku.' },
  'black-magic': { attack: 2, defense: 2, maxHp: 0, description: 'Równowaga między mroczną magią a ochroną.' },
  dragon: { attack: 3, defense: 0, maxHp: 0, description: 'Magia smoka wzmacnia ofensywę.' },
  healer: { attack: 0, defense: 2, maxHp: 25, description: 'Wsparcie i leczenie zwiększają przeżywalność.' },
  blade: { attack: 4, defense: 0, maxHp: 0, description: 'Szybkie ataki sztyletami.' },
  archer: { attack: 3, defense: 0, maxHp: 0, description: 'Precyzyjny atak z dystansu.' }
};

export function specializationBonuses(character: Pick<CharacterSave, 'specializationId'>): SpecializationBonus {
  return SPECIALIZATION_BONUSES[character.specializationId] ?? { attack: 0, defense: 0, maxHp: 0, description: 'Brak dodatkowych premii.' };
}
