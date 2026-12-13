import { describe, expect, it } from 'vitest';
import { executeRefinementService, quoteRefinementService, rollRefinementQuote } from './refinementQuote';

describe('warianty usług ulepszania', () => {
  it('wycenia ulepszanie u gildyjnego kowala na podstawie jawnych danych', () => {
    expect(quoteRefinementService({
      service: 'guild', successChance: 75, yangCost: 1200,
      materials: [{ vnum: 200, quantity: 2 }], sourceId: 'refine_proto:12'
    })).toEqual({
      ok: true, service: 'guild', successChance: 75, yangCost: 1200,
      materials: [{ vnum: 200, quantity: 2 }], sourceId: 'refine_proto:12'
    });
  });

  it('nie pozwala ukryć materiałów w wariancie Yang-only', () => {
    expect(quoteRefinementService({
      service: 'yang-only', successChance: 100, yangCost: 500,
      materials: [{ vnum: 200, quantity: 1 }], sourceId: 'balance:test'
    }).ok).toBe(false);
  });

  it('wymusza zerowy koszt dla darmowego ulepszenia questowego', () => {
    const free = quoteRefinementService({
      service: 'quest-free', successChance: 100, yangCost: 0,
      materials: [], sourceId: 'quest:verified-1'
    });
    expect(free.ok).toBe(true);
    expect(quoteRefinementService({
      service: 'quest-free', successChance: 100, yangCost: 1,
      materials: [], sourceId: 'quest:verified-1'
    }).ok).toBe(false);
  });

  it('odrzuca niekompletną szansę, ujemne koszty, błędne materiały i brak źródła', () => {
    const base = { service: 'guild' as const, successChance: 50, yangCost: 100, materials: [], sourceId: 'source' };
    expect(quoteRefinementService({ ...base, successChance: 101 }).ok).toBe(false);
    expect(quoteRefinementService({ ...base, yangCost: -1 }).ok).toBe(false);
    expect(quoteRefinementService({ ...base, materials: [{ vnum: 0, quantity: 1 }] }).ok).toBe(false);
    expect(quoteRefinementService({ ...base, sourceId: '' }).ok).toBe(false);
  });

  it('rozlicza granicę szansy 1–100 i zwraca dokładny koszt bez losowania kosztów', () => {
    const quote = quoteRefinementService({
      service: 'yang-only', successChance: 60, yangCost: 900,
      materials: [], sourceId: 'balance:yang-only'
    });
    expect(rollRefinementQuote(quote, 60)).toMatchObject({ ok: true, success: true, yangSpent: 900 });
    expect(rollRefinementQuote(quote, 61)).toMatchObject({ ok: true, success: false, yangSpent: 900 });
    expect(rollRefinementQuote(quote, 0).ok).toBe(false);
  });
});


describe('atomowe rozliczanie usług ulepszania', () => {
  const quote = quoteRefinementService({
    service: 'guild', successChance: 50, yangCost: 100,
    materials: [{ vnum: 200, quantity: 2 }], sourceId: 'guild:verified-test'
  });
  const inventory = [
    { id: 'target', name: 'Miecz +1', quantity: 1, source: 'server-proto' as const, vnum: 100, refineLevel: 1 },
    { id: 'mat-a', name: 'Materiał', quantity: 1, source: 'server-proto' as const, vnum: 200, refineLevel: 0 },
    { id: 'mat-b', name: 'Materiał', quantity: 2, source: 'server-proto' as const, vnum: 200, refineLevel: 0 },
    { id: 'mat-plus', name: 'Materiał +1', quantity: 8, source: 'server-proto' as const, vnum: 200, refineLevel: 1 }
  ];
  const base = {
    quote, inventory, targetEntryId: 'target', targetVnum: 100, targetLevel: 1,
    resultVnum: 101, resultName: 'Miecz +2', roll: 1, yang: 500,
    failurePolicy: 'destroy' as const
  };

  it('pobiera koszty dokładnie raz i tworzy wynik po sukcesie', () => {
    const result = executeRefinementService(base);
    expect(result).toMatchObject({ ok: true, success: true, yang: 400, yangSpent: 100, successChance: 50, service: 'guild' });
    if (result.ok) {
      expect(result.inventory.some(item => item.vnum === 101 && item.refineLevel === 2)).toBe(true);
      expect(result.inventory.some(item => item.id === 'target')).toBe(false);
      expect(result.inventory.find(item => item.id === 'mat-a')).toBeUndefined();
      expect(result.inventory.find(item => item.id === 'mat-b')?.quantity).toBe(1);
      expect(result.inventory.find(item => item.id === 'mat-plus')?.quantity).toBe(8);
    }
  });

  it('zachowuje przedmiot przy jawnej polityce preserve po porażce', () => {
    const result = executeRefinementService({ ...base, roll: 100, failurePolicy: 'preserve' });
    expect(result).toMatchObject({ ok: true, success: false, yang: 400 });
    if (result.ok) expect(result.inventory.some(item => item.vnum === 100 && item.refineLevel === 1)).toBe(true);
  });

  it('nie pobiera kosztów, gdy brakuje Yang lub materiałów', () => {
    expect(executeRefinementService({ ...base, yang: 99 })).toMatchObject({ ok: false });
    expect(executeRefinementService({ ...base, inventory: inventory.filter(item => item.id !== 'mat-a' && item.id !== 'mat-b') })).toMatchObject({ ok: false });
  });

  it('blokuje recepturę próbującą zużyć cel jako materiał', () => {
    const colliding = quoteRefinementService({
      service: 'guild', successChance: 50, yangCost: 100,
      materials: [{ vnum: 100, quantity: 1 }], sourceId: 'guild:collision'
    });
    expect(executeRefinementService({ ...base, quote: colliding })).toMatchObject({ ok: false, reason: 'Receptura nie może zużyć ulepszanego przedmiotu jako materiału.' });
  });

  it('nie przepełnia stosów wyniku i nie łączy go z czasowymi ani zmodyfikowanymi przedmiotami', () => {
    const full = { ...inventory[0], id: 'full-result', name: 'Miecz +2', vnum: 101, refineLevel: 2, quantity: Number.MAX_SAFE_INTEGER };
    const modified = { ...inventory[0], id: 'modified-result', name: 'Miecz +2', vnum: 101, refineLevel: 2, quantity: 1, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 10 }] };
    const expiring = { ...inventory[0], id: 'timed-result', name: 'Miecz +2', vnum: 101, refineLevel: 2, quantity: 1, expiresAt: 123456 };
    const result = executeRefinementService({ ...base, inventory: [...inventory, full, modified, expiring] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.inventory.find(item => item.id === 'full-result')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
      expect(result.inventory.find(item => item.id === 'modified-result')?.quantity).toBe(1);
      expect(result.inventory.find(item => item.id === 'timed-result')?.quantity).toBe(1);
      expect(result.inventory.filter(item => item.vnum === 101 && item.refineLevel === 2)).toHaveLength(4);
    }
  });

  it('odrzuca ekwipunek z powtórzonymi identyfikatorami przed rozliczeniem usługi', () => {
    const duplicate = [...inventory, { ...inventory[1], id: 'target' }];
    expect(executeRefinementService({ ...base, inventory: duplicate })).toMatchObject({ ok: false });
  });

  it('nie pobiera kosztów dla nieaktualnego celu lub nieprawidłowego rzutu', () => {
    expect(executeRefinementService({ ...base, targetLevel: 2 })).toMatchObject({ ok: false });
    expect(executeRefinementService({ ...base, roll: 101 })).toMatchObject({ ok: false });
  });
});
