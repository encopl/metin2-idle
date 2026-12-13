import { describe, expect, it } from 'vitest';
import { attemptRefinement, hasRefinePath, REFINE_MAX_LEVEL, REFINE_STEPS, refineStep } from './refinement';

describe('reguły ulepszania przedmiotów', () => {
  it('definiuje dziewięć przejść od +0 do +9 z malejącą szansą', () => {
    expect(REFINE_STEPS).toHaveLength(9);
    expect(refineStep(0)?.successChance).toBe(90);
    expect(refineStep(8)?.successChance).toBe(20);
    expect(refineStep(9)).toBeNull();
    expect(REFINE_MAX_LEVEL).toBe(9);
  });

  it('odrzuca nieprawidłowe poziomy i nie pobiera Yang', () => {
    expect(attemptRefinement(-1, 100_000).ok).toBe(false);
    expect(attemptRefinement(9, 100_000).yangSpent).toBe(0);
    expect(attemptRefinement(1.5, 100_000).ok).toBe(false);
  });

  it('odrzuca ułamkowe i niebezpieczne saldo Yang', () => {
    expect(attemptRefinement(0, 999.5).ok).toBe(false);
    expect(attemptRefinement(0, Number.MAX_SAFE_INTEGER + 1).ok).toBe(false);
  });

  it('blokuje próbę, gdy brakuje Yang', () => {
    const result = attemptRefinement(0, 999, 0);
    expect(result).toMatchObject({ ok: false, yangSpent: 0, nextLevel: 0 });
  });

  it('podnosi poziom przy powodzeniu i pobiera dokładny koszt', () => {
    expect(attemptRefinement(2, 5_000, 0)).toMatchObject({
      ok: true, success: true, nextLevel: 3, yangSpent: 5_000
    });
  });

  it('przy porażce zużywa Yang, ale zachowuje poziom przedmiotu', () => {
    expect(attemptRefinement(4, 20_000, 0.99)).toMatchObject({
      ok: true, success: false, nextLevel: 4, yangSpent: 20_000
    });
  });

  it('odrzuca losowanie spoza zakresu 0–1 bez pobierania Yang', () => {
    expect(attemptRefinement(0, 1_000, -10)).toMatchObject({ ok: false, yangSpent: 0 });
    expect(attemptRefinement(0, 1_000, 1)).toMatchObject({ ok: false, yangSpent: 0 });
    expect(attemptRefinement(0, 1_000, Number.NaN)).toMatchObject({ ok: false, yangSpent: 0 });
  });
});

describe('ścieżki ulepszania w item_proto', () => {
  it('wymaga dodatniego refineSet i docelowego VNUM różnego od źródłowego', () => {
    expect(hasRefinePath({ id: 10, refine: 11, refineSet: 1 })).toBe(true);
    expect(hasRefinePath({ id: 11300, refine: 11300, refineSet: 0 })).toBe(false);
    expect(hasRefinePath({ id: 10, refine: 11, refineSet: 0 })).toBe(false);
    expect(hasRefinePath({ id: 10, refine: 0, refineSet: 1 })).toBe(false);
    expect(hasRefinePath({ id: -1, refine: 11, refineSet: 1 })).toBe(false);
  });
});
