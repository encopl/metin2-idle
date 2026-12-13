import { describe, expect, it } from 'vitest';
import { quoteRefinementService, rollRefinementQuote } from './refinementQuote';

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
