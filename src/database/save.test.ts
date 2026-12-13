import { describe, expect, it } from 'vitest';
import { normalizeCharacter, normalizeImportedCharacters } from './save';

const validSave = (overrides: Record<string, unknown> = {}) => ({
  id: 'character-1',
  name: 'Tester',
  classId: 'warrior',
  specializationId: 'body',
  level: 20,
  inventory: [
    { id: 'weapon-plus-seven', name: 'Miecz +7', quantity: 1, source: 'server-proto', vnum: 10, refineLevel: 7 },
    { id: 'scroll', name: 'Zwój', quantity: 4, source: 'server-proto', vnum: 25040 }
  ],
  equipment: {
    weapon: { vnum: 20, name: 'Miecz +8', slot: 'weapon', refineLevel: 8, applies: [], values: [] }
  },
  ...overrides
});

describe('import zapisu – Smocza Alchemia', () => {
  it('zachowuje prawidłowo założony kamień i postęp dziennej wymiany', () => {
    const now = Date.now();
    const character = normalizeCharacter(validSave({
      inventory: [{ id: 'raw-diamond', name: 'Surowy Smoczy Diament', quantity: 1, source: 'server-proto', vnum: 110042 }],
      alchemy: { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 20, activeUntil: now + 86_400_000, equippedStoneIds: { diamond: 'raw-diamond' } }
    }));
    expect(character.alchemy?.dailyFragmentsExchanged).toBe(20);
    expect(character.alchemy?.equippedStoneIds.diamond).toBe('raw-diamond');
  });

  it('odrzuca referencję koła do przedmiotu, który nie jest kamieniem danego rodzaju', () => {
    const now = Date.now();
    const character = normalizeCharacter(validSave({
      inventory: [{ id: 'fragment', name: 'Odłamek', quantity: 10, source: 'server-proto', vnum: 30270 }],
      alchemy: { dailyResetAt: now + 60_000, dailyFragmentsExchanged: 10, activeUntil: now + 86_400_000, equippedStoneIds: { diamond: 'fragment' } }
    }));
    expect(character.alchemy?.equippedStoneIds.diamond).toBeUndefined();
  });
});

describe('import zapisu – poziomy ulepszenia', () => {
  it('odrzuca pusty import i powtórzone postacie zamiast nadpisywać zapis niejednoznacznymi danymi', () => {
    expect(() => normalizeImportedCharacters([])).toThrow('nie zawiera żadnej postaci');
    expect(() => normalizeImportedCharacters([validSave(), validSave()])).toThrow('powtórzoną postać');
    expect(normalizeImportedCharacters([validSave()])).toHaveLength(1);
  });

  it('zachowuje refineLevel przedmiotów w plecaku i wyposażeniu', () => {
    const character = normalizeCharacter(validSave());
    expect(character.inventory).toEqual([
      { id: 'weapon-plus-seven', name: 'Miecz +7', quantity: 1, source: 'server-proto', vnum: 10, refineLevel: 7 },
      { id: 'scroll', name: 'Zwój', quantity: 4, source: 'server-proto', vnum: 25040, refineLevel: 0 }
    ]);
    expect(character.equipment?.weapon).toMatchObject({ vnum: 20, refineLevel: 8, slot: 'weapon' });
  });

  it('zachowuje stare zapisy bez pola refineLevel jako +0', () => {
    const legacy = validSave({
      inventory: [{ id: 'old', name: 'Stary miecz', quantity: 1, source: 'server-proto', vnum: 10 }],
      equipment: { weapon: { vnum: 20, name: 'Stary miecz', slot: 'weapon', applies: [], values: [] } }
    });
    const character = normalizeCharacter(legacy);
    expect(character.inventory[0].refineLevel).toBe(0);
    expect(character.equipment?.weapon?.refineLevel).toBe(0);
  });

  it('odrzuca powtórzone identyfikatory stosów i ilości poza zakresem bezpiecznych liczb', () => {
    const duplicate = validSave({ inventory: [
      { id: 'same-id', name: 'Miecz', quantity: 1, source: 'server-proto', vnum: 10 },
      { id: 'same-id', name: 'Zwój', quantity: 1, source: 'server-proto', vnum: 25040 }
    ] });
    expect(() => normalizeCharacter(duplicate)).toThrow('powtórzony identyfikator');
    expect(() => normalizeCharacter(validSave({ inventory: [{ id: 'huge', name: 'Miecz', quantity: Number.MAX_SAFE_INTEGER + 1, source: 'server-proto', vnum: 10 }] }))).toThrow('nieprawidłowy przedmiot');
  });

  it('odrzuca poziomy ulepszenia poza zakresem +0 do +9', () => {
    expect(() => normalizeCharacter(validSave({
      inventory: [{ id: 'bad', name: 'Miecz', quantity: 1, source: 'server-proto', vnum: 10, refineLevel: 10 }]
    }))).toThrow('nieprawidłowy przedmiot');
    expect(() => normalizeCharacter(validSave({
      equipment: { weapon: { vnum: 20, name: 'Miecz', slot: 'weapon', refineLevel: -1, applies: [], values: [] } }
    }))).toThrow('nieprawidłowy założony przedmiot');
  });
});
