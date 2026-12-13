import { describe, expect, it } from 'vitest';
import { attemptImportedRefinement, consumeRefineMaterials, copyRefinementMetadata, findRefineRecipe, hasUniqueInventoryIds, isVerifiedRefineRecipeSource, loadRefineRecipes, validateRefineRecipe } from './refineRecipes';

const sqlRow = {
  id: 12, material_count: 2, cost: 1000, prob: 75,
  vnum0: 27987, count0: 2, vnum1: 27992, count1: 1,
  vnum2: 0, count2: 0, vnum3: 0, count3: 0, vnum4: 0, count4: 0
};

describe('adapter tabeli SQL refine_proto', () => {
  it('mapuje id, prob, cost i kolumny materiałów na recepturę refineSet', () => {
    const loaded = loadRefineRecipes({ records: [sqlRow] });
    expect(loaded.rejected).toEqual([]);
    expect(loaded.recipes).toEqual([{
      refineSet: 12, successChance: 75, yangCost: 1000,
      materials: [{ vnum: 27987, quantity: 2 }, { vnum: 27992, quantity: 1 }],
      failurePolicy: 'destroy'
    }]);
  });

  it('akceptuje już znormalizowany rekord materiałów', () => {
    expect(validateRefineRecipe({
      refineSet: 4, successChance: 100, yangCost: 0,
      materials: [{ vnum: 10, quantity: 1 }]
    })).toBe(true);
  });

  it('odrzuca nieprawidłową szansę, koszt, liczbę materiałów i niekompletne kolumny', () => {
    expect(validateRefineRecipe({ ...sqlRow, prob: 101 })).toBe(false);
    expect(validateRefineRecipe({ ...sqlRow, cost: -1 })).toBe(false);
    expect(validateRefineRecipe({ ...sqlRow, material_count: 6 })).toBe(false);
    expect(validateRefineRecipe({ ...sqlRow, count1: 0 })).toBe(false);
  });

  it('odrzuca więcej niż pięć materiałów', () => {
    expect(validateRefineRecipe({ refineSet: 2, successChance: 50, yangCost: 1, materials: Array.from({ length: 6 }, (_, index) => ({ vnum: index + 1, quantity: 1 })) })).toBe(false);
  });

  it('odrzuca duplikaty ID receptury i raportuje indeksy odrzuconych rekordów', () => {
    const loaded = loadRefineRecipes([sqlRow, sqlRow, null]);
    expect(loaded.recipes).toHaveLength(1);
    expect(loaded.rejected).toEqual([1, 2]);
  });

  it('wyszukuje recepturę po refineSet, niezależnie od poziomu przedmiotu', () => {
    const recipes = loadRefineRecipes([sqlRow]).recipes;
    expect(findRefineRecipe(recipes, 12)).toEqual(recipes[0]);
    expect(findRefineRecipe(recipes, 13)).toBeNull();
    expect(findRefineRecipe(recipes, null)).toBeNull();
  });
});


describe('rozliczanie receptury źródłowej', () => {
  const recipe = { refineSet: 12, successChance: 60, yangCost: 500, materials: [{ vnum: 200, quantity: 2 }], failurePolicy: 'destroy' as const };

  it('porównuje losowanie 1–100 z prob i pobiera koszt przy obu wynikach', () => {
    expect(attemptImportedRefinement(recipe, 500, 60)).toEqual({ ok: true, success: true, yangSpent: 500, roll: 60 });
    expect(attemptImportedRefinement(recipe, 500, 61)).toEqual({ ok: true, success: false, yangSpent: 500, roll: 61 });
    expect(attemptImportedRefinement(recipe, 499, 1).ok).toBe(false);
  });

  it('odrzuca ułamkowe i niebezpieczne saldo Yang przed próbą ulepszania', () => {
    expect(attemptImportedRefinement(recipe, 499.5, 1).ok).toBe(false);
    expect(attemptImportedRefinement(recipe, Number.MAX_SAFE_INTEGER + 1, 1).ok).toBe(false);
    expect(attemptImportedRefinement(recipe, 500, 101).ok).toBe(false);
    expect(attemptImportedRefinement({ ...recipe, yangCost: -1 }, 500, 1).ok).toBe(false);
    expect(attemptImportedRefinement({ ...recipe, successChance: 101 }, 500, 1).ok).toBe(false);
  });

  it('zużywa materiały z wielu stosów i scala wymagania tego samego VNUM', () => {
    const inventory = [
      { id: 'a', vnum: 200, quantity: 1 },
      { id: 'b', vnum: 200, quantity: 3 },
      { id: 'c', vnum: 201, quantity: 1 }
    ];
    expect(consumeRefineMaterials(inventory, [{ vnum: 200, quantity: 2 }, { vnum: 200, quantity: 1 }])).toEqual([
      { id: 'b', vnum: 200, quantity: 1 },
      { id: 'c', vnum: 201, quantity: 1 }
    ]);
  });

  it('nie zużywa ulepszonych stosów jako materiałów i korzysta z wielu stosów +0', () => {
    const inventory = [
      { id: 'refined', vnum: 200, quantity: 5, refineLevel: 3 },
      { id: 'base-a', vnum: 200, quantity: 1, refineLevel: 0 },
      { id: 'base-b', vnum: 200, quantity: 2 }
    ];
    expect(consumeRefineMaterials(inventory, [{ vnum: 200, quantity: 2 }])).toEqual([
      { id: 'refined', vnum: 200, quantity: 5, refineLevel: 3 },
      { id: 'base-b', vnum: 200, quantity: 1 }
    ]);
    expect(consumeRefineMaterials(inventory, [{ vnum: 200, quantity: 4 }])).toBeNull();
    expect(inventory[0].quantity).toBe(5);
    expect(inventory[1].quantity).toBe(1);
    expect(inventory[2].quantity).toBe(2);
  });

  it('nie zużywa czasowych ani zmodyfikowanych bonusami przedmiotów jako materiałów', () => {
    const inventory = [
      { id: 'timed', vnum: 200, quantity: 5, expiresAt: 123456 },
      { id: 'modified', vnum: 200, quantity: 5, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] },
      { id: 'ordinary', vnum: 200, quantity: 2 }
    ];
    expect(consumeRefineMaterials(inventory, [{ vnum: 200, quantity: 2 }])).toEqual([
      inventory[0], inventory[1]
    ]);
    expect(consumeRefineMaterials(inventory, [{ vnum: 200, quantity: 3 }])).toBeNull();
    expect(inventory.map(item => item.quantity)).toEqual([5, 5, 2]);
  });

  it('odrzuca nieprawidłowy poziom ulepszenia wpisu ekwipunku', () => {
    expect(consumeRefineMaterials([{ id: 'bad', vnum: 200, quantity: 1, refineLevel: -1 }], [{ vnum: 200, quantity: 1 }])).toBeNull();
  });

  it('odrzuca nieprawidłowe ilości materiałów i ekwipunku bez modyfikacji danych', () => {
    const validInventory = [{ id: 'a', vnum: 200, quantity: 2 }];
    expect(consumeRefineMaterials(validInventory, [{ vnum: 200, quantity: 0 }])).toBeNull();
    expect(consumeRefineMaterials(validInventory, [{ vnum: -1, quantity: 1 }])).toBeNull();
    expect(consumeRefineMaterials([{ id: 'a', vnum: 200, quantity: -1 }], [{ vnum: 200, quantity: 1 }])).toBeNull();
    expect(consumeRefineMaterials([{ id: 'zero', vnum: 200, quantity: 0 }], [{ vnum: 200, quantity: 1 }])).toBeNull();
    expect(consumeRefineMaterials([{ id: 'a', vnum: 200, quantity: Number.NaN }], [{ vnum: 200, quantity: 1 }])).toBeNull();
    expect(validInventory[0].quantity).toBe(2);
  });

  it('nie modyfikuje ekwipunku, gdy brakuje choć jednego materiału', () => {
    const inventory = [{ id: 'a', vnum: 200, quantity: 1 }];
    expect(consumeRefineMaterials(inventory, [{ vnum: 200, quantity: 2 }])).toBeNull();
    expect(inventory[0].quantity).toBe(1);
  });
});


describe('integralność identyfikatorów ekwipunku przy ulepszaniu', () => {
  it('akceptuje unikalne ID i odrzuca puste lub powtórzone identyfikatory', () => {
    expect(hasUniqueInventoryIds([{ id: 'a' }, { id: 'b' }])).toBe(true);
    expect(hasUniqueInventoryIds([{ id: 'a' }, { id: 'a' }])).toBe(false);
    expect(hasUniqueInventoryIds([{ id: '' }])).toBe(false);
    expect(hasUniqueInventoryIds([{}])).toBe(false);
    expect(hasUniqueInventoryIds(null)).toBe(false);
  });
});


describe('zachowanie metadanych ulepszanego przedmiotu', () => {
  it('przenosi termin ważności i kopiuje dodatkowe bonusy bez współdzielenia tablicy', () => {
    const source = {
      expiresAt: 123_456,
      dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }]
    };
    const metadata = copyRefinementMetadata(source);
    expect(metadata).toEqual(source);
    expect(metadata.dragonSoulAdditionalApplies).not.toBe(source.dragonSoulAdditionalApplies);
    expect(metadata.dragonSoulAdditionalApplies?.[0]).not.toBe(source.dragonSoulAdditionalApplies[0]);
    expect(copyRefinementMetadata({})).toEqual({});
  });
});


describe('aktywacja zaimportowanych receptur', () => {
  it('wymaga jawnego statusu verified dla źródła serwerowego', () => {
    expect(isVerifiedRefineRecipeSource({ status: 'verified', records: [] })).toBe(true);
    expect(isVerifiedRefineRecipeSource({ status: 'imported_unverified_gameplay', records: [sqlRow] })).toBe(false);
    expect(isVerifiedRefineRecipeSource({ status: 'no_verified_refine_proto', records: [] })).toBe(false);
    expect(isVerifiedRefineRecipeSource([sqlRow])).toBe(false);
    expect(isVerifiedRefineRecipeSource(null)).toBe(false);
  });
});
