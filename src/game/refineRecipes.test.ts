import { describe, expect, it } from 'vitest';
import { findRefineRecipe, loadRefineRecipes, validateRefineRecipe } from './refineRecipes';

const valid = { refineSet: 12, level: 0, successChance: 75, yangCost: 1000, materials: [{ vnum: 27987, quantity: 2 }], failurePolicy: 'keep' as const };

describe('walidacja receptur ulepszania', () => {
  it('akceptuje kompletną recepturę z materiałami o dodatnich ilościach', () => {
    expect(validateRefineRecipe(valid)).toBe(true);
    expect(loadRefineRecipes({ records: [valid] }).recipes).toEqual([valid]);
  });

  it('odrzuca nieprawidłowe szanse, poziomy, koszty i materiały', () => {
    expect(validateRefineRecipe({ ...valid, successChance: 101 })).toBe(false);
    expect(validateRefineRecipe({ ...valid, level: 9 })).toBe(false);
    expect(validateRefineRecipe({ ...valid, yangCost: -1 })).toBe(false);
    expect(validateRefineRecipe({ ...valid, materials: [{ vnum: 0, quantity: 1 }] })).toBe(false);
    expect(validateRefineRecipe({ ...valid, failurePolicy: 'unknown' })).toBe(false);
  });

  it('akceptuje recepturę bez polityki porażki, której nie określa sama tabela', () => {
    const sourceRow = { refineSet: valid.refineSet, level: valid.level, successChance: valid.successChance, yangCost: valid.yangCost, materials: valid.materials };
    expect(validateRefineRecipe(sourceRow)).toBe(true);
  });

  it('odrzuca duplikaty refineSet + poziom i raportuje indeksy błędów', () => {
    const loaded = loadRefineRecipes([valid, valid, null]);
    expect(loaded.recipes).toHaveLength(1);
    expect(loaded.rejected).toEqual([1, 2]);
  });

  it('znajduje recepturę tylko dla dokładnego zestawu i poziomu', () => {
    const recipes = [valid];
    expect(findRefineRecipe(recipes, 12, 0)).toEqual(valid);
    expect(findRefineRecipe(recipes, 12, 1)).toBeNull();
    expect(findRefineRecipe(recipes, null, 0)).toBeNull();
  });
});
