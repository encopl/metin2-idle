import { describe, expect, it } from 'vitest';
import { findRefineRecipe, loadRefineRecipes, validateRefineRecipe } from './refineRecipes';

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
