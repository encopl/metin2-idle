import { describe, expect, it } from 'vitest';
import { attemptScrollRefinement, refineScrollKindFromProto } from './refineScrollUsage';
import type { InventoryEntry } from '../database/db';
import type { RefineRecipe } from './refineRecipes';

const recipe: RefineRecipe = { refineSet: 10, successChance: 50, yangCost: 1000, materials: [{ vnum: 500, quantity: 2 }], failurePolicy: 'destroy' };
const inventory: InventoryEntry[] = [
  { id: 'target', name: 'Miecz +1', quantity: 1, source: 'server-proto', vnum: 100, refineLevel: 1 },
  { id: 'scroll', name: 'Zwój Błogosławieństwa', quantity: 1, source: 'server-proto', vnum: 25040 },
  { id: 'mat', name: 'Materiał', quantity: 3, source: 'server-proto', vnum: 500 }
];
const protoItems = [
  { id: 99, name: 'Miecz +0', type: 'ITEM_WEAPON', refine: 100, refineSet: 10 },
  { id: 100, name: 'Miecz +1', type: 'ITEM_WEAPON', refine: 101, refineSet: 10 },
  { id: 101, name: 'Miecz +2', type: 'ITEM_WEAPON', refine: 0, refineSet: 10 }
];

describe('używanie zwojów ulepszania', () => {
  it('odczytuje rodzaj zwoju z enumu values[0], a nie z nazwy', () => {
    expect(refineScrollKindFromProto({ id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] })).toBe('chukbok');
    expect(refineScrollKindFromProto({ id: 25041, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [1] })).toBe('hyuniron-china');
    expect(refineScrollKindFromProto({ id: 39022, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [2] })).toBe('yongsin');
    expect(refineScrollKindFromProto({ id: 39014, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [3] })).toBe('musin');
    expect(refineScrollKindFromProto({ id: 39007, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [4] })).toBe('yagong');
    expect(refineScrollKindFromProto({ id: 70027, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [5, 4] })).toBe('memo');
    expect(refineScrollKindFromProto({ id: 1, type: 'ITEM_USE', subtype: 'USE_POTION', values: [0] })).toBeNull();
  });

  it('zużywa zwój, materiały i Yang przy sukcesie oraz tworzy kolejny VNUM', () => {
    const result = attemptScrollRefinement({ inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, recipe, roll: 1, yang: 2000 });
    expect(result).toMatchObject({ ok: true, success: true, yang: 1000 });
    if (result.ok) {
      expect(result.inventory.some(item => item.vnum === 101 && item.refineLevel === 2)).toBe(true);
      expect(result.inventory.some(item => item.id === 'scroll')).toBe(false);
      expect(result.inventory.find(item => item.id === 'mat')?.quantity).toBe(1);
    }
  });

  it('Zwój Błogosławieństwa obniża poziom po porażce, jeśli istnieje niższy VNUM', () => {
    const result = attemptScrollRefinement({ inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, recipe, roll: 100, yang: 2000 });
    expect(result).toMatchObject({ ok: true, success: false });
    if (result.ok) expect(result.inventory.some(item => item.vnum === 99 && item.refineLevel === 0)).toBe(true);
  });

  it('odczytuje +4 z nazwy przedmiotu, gdy starszy zapis nie ma refineLevel', () => {
    const namedInventory: InventoryEntry[] = [
      { id: 'target', name: 'Miecz +4', quantity: 1, source: 'server-proto', vnum: 100 },
      { ...inventory[1], name: 'Zwój Yongsin', vnum: 39022 },
      inventory[2]
    ];
    const namedProto = [
      { id: 99, name: 'Miecz +3', type: 'ITEM_WEAPON', refine: 100, refineSet: 10 },
      { id: 100, name: 'Miecz +4', type: 'ITEM_WEAPON', refine: 101, refineSet: 10 },
      { id: 101, name: 'Miecz +5', type: 'ITEM_WEAPON', refine: 0, refineSet: 10 }
    ];
    const args = {
      inventory: namedInventory,
      targetEntryId: 'target',
      scrollEntryId: 'scroll',
      protoItems: namedProto,
      scrollProto: { id: 39022, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [2] },
      recipe,
      yang: 2_000
    };

    const failed = attemptScrollRefinement({ ...args, roll: 46 });
    expect(failed).toMatchObject({ ok: true, success: false });
    if (failed.ok) expect(failed.inventory.find(item => item.id !== 'mat' && item.vnum === 99)).toMatchObject({ refineLevel: 3 });

    const success = attemptScrollRefinement({ ...args, roll: 45 });
    expect(success).toMatchObject({ ok: true, success: true });
    if (success.ok) expect(success.inventory.find(item => item.vnum === 101)).toMatchObject({ refineLevel: 5 });
  });

  it('akceptuje prawidłowy łańcuch TMP4, w którym każdy poziom ma inny refineSet', () => {
    const tmp4Chain = [
      { id: 99, name: 'Miecz +0', type: 'ITEM_WEAPON', refine: 100, refineSet: 1 },
      { id: 100, name: 'Miecz +1', type: 'ITEM_WEAPON', refine: 101, refineSet: 2 },
      { id: 101, name: 'Miecz +2', type: 'ITEM_WEAPON', refine: 102, refineSet: 3 },
      { id: 102, name: 'Miecz +3', type: 'ITEM_WEAPON', refine: 0, refineSet: 4 }
    ];
    const result = attemptScrollRefinement({
      inventory, targetEntryId: 'target', scrollEntryId: 'scroll',
      protoItems: tmp4Chain,
      scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe: { ...recipe, refineSet: 2 }, roll: 1, yang: 2_000
    });
    expect(result).toMatchObject({ ok: true, success: true });
    if (result.ok) expect(result.inventory.some(item => item.vnum === 101 && item.refineLevel === 2)).toBe(true);

    const downgrade = attemptScrollRefinement({
      inventory, targetEntryId: 'target', scrollEntryId: 'scroll',
      protoItems: tmp4Chain,
      scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe: { ...recipe, refineSet: 2 }, roll: 100, yang: 2_000
    });
    expect(downgrade).toMatchObject({ ok: true, success: false });
    if (downgrade.ok) expect(downgrade.inventory.some(item => item.vnum === 99 && item.refineLevel === 0)).toBe(true);
  });

  it('blokuje ulepszenie, gdy docelowy VNUM należy do innej rodziny lub typu', () => {
    const mixedProto = protoItems.map(item => item.id === 101
      ? { ...item, type: 'ITEM_ARMOR', refineSet: 999 }
      : item);
    const result = attemptScrollRefinement({ inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems: mixedProto, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, recipe, roll: 1, yang: 2000 });
    expect(result).toMatchObject({ ok: false, reason: 'Brak zgodnego docelowego VNUM w item_proto.' });
  });

  it('przy downgrade wybiera poprzedni przedmiot z tej samej rodziny refineSet i typu', () => {
    const mixedProto = [
      { id: 98, name: 'Obcy pancerz +0', type: 'ITEM_ARMOR', refine: 100, refineSet: 999 },
      ...protoItems
    ];
    const result = attemptScrollRefinement({ inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems: mixedProto, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, recipe, roll: 100, yang: 2000 });
    expect(result).toMatchObject({ ok: true, success: false });
    if (result.ok) {
      expect(result.inventory.some(item => item.vnum === 99 && item.refineLevel === 0)).toBe(true);
      expect(result.inventory.some(item => item.vnum === 98)).toBe(false);
    }
  });

  it('Magiczny Kamień niszczy przedmiot po porażce zgodnie z enumem HYUNIRON_CHN', () => {
    const ironInventory = inventory.map(item => item.id === 'scroll' ? { ...item, vnum: 25041 } : item);
    const result = attemptScrollRefinement({ inventory: ironInventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 25041, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [1] }, recipe, roll: 100, yang: 2000 });
    expect(result).toMatchObject({ ok: true, success: false });
    if (result.ok) expect(result.inventory.some(item => item.vnum === 100 || item.vnum === 99)).toBe(false);
  });

  it('Memo +4 działa wyłącznie na przedmiocie +4 i zawsze kończy się sukcesem', () => {
    const memoInventory = inventory.map(item => item.id === 'target' ? { ...item, name: 'Miecz +4', refineLevel: 4 } : item).map(item => item.id === 'scroll' ? { ...item, name: 'Notatka Kowala', vnum: 70027 } : item);
    const memoProto = [
      { id: 99, name: 'Miecz +3', type: 'ITEM_WEAPON', refine: 100, refineSet: 10 },
      { id: 100, name: 'Miecz +4', type: 'ITEM_WEAPON', refine: 101, refineSet: 10 },
      { id: 101, name: 'Miecz +5', type: 'ITEM_WEAPON', refine: 0, refineSet: 10 }
    ];
    const result = attemptScrollRefinement({ inventory: memoInventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems: memoProto, scrollProto: { id: 70027, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [5, 4] }, recipe, roll: 100, yang: 2000 });
    expect(result).toMatchObject({ ok: true, success: true });
  });
  it('blokuje recepturę, która próbuje zużyć cel lub zwój ponownie jako materiał', () => {
    const targetCollision = { ...recipe, materials: [{ vnum: 100, quantity: 1 }] };
    const scrollCollision = { ...recipe, materials: [{ vnum: 25040, quantity: 1 }] };
    const args = { inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, roll: 1, yang: 2000 };
    expect(attemptScrollRefinement({ ...args, recipe: targetCollision })).toMatchObject({ ok: false, reason: 'Receptura materiałów koliduje z ulepszanym przedmiotem lub zwojem.' });
    expect(attemptScrollRefinement({ ...args, recipe: scrollCollision })).toMatchObject({ ok: false, reason: 'Receptura materiałów koliduje z ulepszanym przedmiotem lub zwojem.' });
  });

  it('rejects duplicate legacy IDs before consuming a target, scroll or materials', () => {
    const duplicateIds = [
      ...inventory,
      { id: 'target', name: 'Drugi przedmiot', quantity: 1, source: 'server-proto' as const, vnum: 777 }
    ];
    const result = attemptScrollRefinement({
      inventory: duplicateIds, targetEntryId: 'target', scrollEntryId: 'scroll',
      protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe, roll: 1, yang: 2_000
    });
    expect(result).toMatchObject({ ok: false, reason: 'Ekwipunek zawiera powtórzone identyfikatory przedmiotów.' });
  });

  it('creates a separate result stack when the existing refined stack is full or has distinct metadata', () => {
    const fullStack = { id: 'full-result', name: 'Miecz +2', quantity: Number.MAX_SAFE_INTEGER, source: 'server-proto' as const, vnum: 101, refineLevel: 2 };
    const result = attemptScrollRefinement({
      inventory: [...inventory, fullStack], targetEntryId: 'target', scrollEntryId: 'scroll',
      protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe, roll: 1, yang: 2_000
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.inventory.find(item => item.id === 'full-result')?.quantity).toBe(Number.MAX_SAFE_INTEGER);
    expect(result.inventory.filter(item => item.vnum === 101 && item.refineLevel === 2)).toHaveLength(2);
    expect(result.inventory.find(item => item.id !== 'full-result' && item.vnum === 101)?.quantity).toBe(1);
  });

  it('rejects invalid refine-set and prototype identifiers without spending items', () => {
    const args = {
      inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems,
      scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe, roll: 1, yang: 2_000
    };
    expect(attemptScrollRefinement({ ...args, recipe: { ...recipe, refineSet: -1 } })).toMatchObject({ ok: false });
    const invalidProto = protoItems.map(item => item.id === 100 ? { ...item, refine: Number.MAX_SAFE_INTEGER + 1 } : item);
    expect(attemptScrollRefinement({ ...args, protoItems: invalidProto })).toMatchObject({ ok: false, reason: 'Przedmiot nie ma zgodnej receptury ulepszania.' });
    const invalidInventory = inventory.map(item => item.id === 'mat' ? { ...item, vnum: 0 } : item);
    expect(attemptScrollRefinement({ ...args, inventory: invalidInventory })).toMatchObject({ ok: false });
  });

  it('blokuje użycie zwoju na przedmiocie o tym samym VNUM', () => {
    const result = attemptScrollRefinement({ inventory, targetEntryId: 'scroll', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, recipe, roll: 1, yang: 2000 });
    expect(result).toMatchObject({ ok: false, reason: 'Nie można użyć zwoju na nim samym.' });
  });
  it('blokuje próbę bez Yang, materiałów lub zgodnego poziomu Memo', () => {
    expect(attemptScrollRefinement({ inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, recipe, roll: 1, yang: 999 })).toMatchObject({ ok: false });
    expect(attemptScrollRefinement({ inventory: inventory.filter(item => item.id !== 'mat'), targetEntryId: 'target', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] }, recipe, roll: 1, yang: 2000 })).toMatchObject({ ok: false });
    const memoInventory = inventory.map(item => item.id === 'scroll' ? { ...item, name: 'Notatka Kowala', vnum: 70027 } : item);
    expect(attemptScrollRefinement({ inventory: memoInventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems, scrollProto: { id: 70027, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [5, 4] }, recipe, roll: 1, yang: 2000 })).toMatchObject({ ok: false, reason: 'Poziom przedmiotu nie pasuje do zwoju absorpcji.' });
  });
});


describe('metadane przedmiotu po ulepszaniu zwojem', () => {
  const args = {
    inventory, targetEntryId: 'target', scrollEntryId: 'scroll', protoItems,
    scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
    recipe, roll: 1, yang: 2_000, now: 1_000
  };

  it('przenosi termin ważności i dodatkowe bonusy na ulepszony przedmiot', () => {
    const applies = [{ type: 'BLOCK', value: 5 }];
    const protectedTarget = { ...inventory[0], expiresAt: 50_000, dragonSoulAdditionalApplies: applies };
    const result = attemptScrollRefinement({ ...args, inventory: [protectedTarget, ...inventory.slice(1)] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const output = result.inventory.find(item => item.vnum === 101 && item.refineLevel === 2);
    expect(output).toMatchObject({ expiresAt: 50_000, dragonSoulAdditionalApplies: applies });
  });

  it('odrzuca wygasły cel lub zwój bez pobierania kosztów', () => {
    const expiredTarget = { ...inventory[0], expiresAt: 500 };
    const targetResult = attemptScrollRefinement({ ...args, inventory: [expiredTarget, ...inventory.slice(1)] });
    expect(targetResult).toMatchObject({ ok: false, reason: 'Przedmiot lub zwój wygasł.' });

    const expiredScroll = { ...inventory[1], expiresAt: 500 };
    const scrollResult = attemptScrollRefinement({ ...args, inventory: [inventory[0], expiredScroll, inventory[2]] });
    expect(scrollResult).toMatchObject({ ok: false, reason: 'Przedmiot lub zwój wygasł.' });
  });

  it('zawsze dodaje ulepszony egzemplarz osobno, nawet gdy istnieje identyczny stos', () => {
    const existing = { id: 'existing-result', name: 'Miecz +2', quantity: 4, source: 'server-proto' as const, vnum: 101, refineLevel: 2 };
    const result = attemptScrollRefinement({ ...args, inventory: [...inventory, existing] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.inventory.find(item => item.id === 'existing-result')?.quantity).toBe(4);
    expect(result.inventory.filter(item => item.vnum === 101 && item.refineLevel === 2)).toHaveLength(2);
    expect(result.inventory.find(item => item.id !== 'existing-result' && item.vnum === 101)?.quantity).toBe(1);
  });

  it('nie scala wyniku z pełnym lub zmodyfikowanym stosem o innych metadanych', () => {
    const modified = { id: 'modified-result', name: 'Miecz +2', quantity: 3, source: 'server-proto' as const, vnum: 101, refineLevel: 2, dragonSoulAdditionalApplies: [{ type: 'BLOCK', value: 5 }] };
    const result = attemptScrollRefinement({ ...args, inventory: [...inventory, modified] });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.inventory.find(item => item.id === 'modified-result')?.quantity).toBe(3);
    expect(result.inventory.filter(item => item.vnum === 101 && item.refineLevel === 2)).toHaveLength(2);
  });
});

describe('bezpieczne obniżanie poziomu z prototypów TMP4', () => {
  it('nie traktuje poprzednich rodzin +9 jako downgrade dla nowego przedmiotu +0', () => {
    const convergingChain = [
      { id: 209, name: 'Brzegowe Ostrze+9', type: 'ITEM_WEAPON', refine: 470, refineSet: 610 },
      { id: 289, name: 'Święty Miecz+9', type: 'ITEM_WEAPON', refine: 470, refineSet: 610 },
      { id: 470, name: 'Klinga Smoczego Kła+0', type: 'ITEM_WEAPON', refine: 471, refineSet: 601 },
      { id: 471, name: 'Klinga Smoczego Kła+1', type: 'ITEM_WEAPON', refine: 472, refineSet: 602 },
      { id: 472, name: 'Klinga Smoczego Kła+2', type: 'ITEM_WEAPON', refine: 0, refineSet: 0 }
    ];
    const targetInventory = inventory.map(item => item.id === 'target'
      ? { ...item, name: 'Klinga Smoczego Kła+0', vnum: 470, refineLevel: 0 }
      : item);
    const result = attemptScrollRefinement({
      inventory: targetInventory, targetEntryId: 'target', scrollEntryId: 'scroll',
      protoItems: convergingChain,
      scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe: { ...recipe, refineSet: 601 }, roll: 100, yang: 2_000
    });
    expect(result).toMatchObject({ ok: true, success: false });
    if (result.ok) {
      expect(result.inventory.some(item => item.vnum === 470 && item.refineLevel === 0)).toBe(true);
      expect(result.inventory.some(item => item.vnum === 209 || item.vnum === 289)).toBe(false);
    }
  });

  it('zachowuje przedmiot przy niejednoznacznym poprzedniku VNUM', () => {
    const ambiguous = [
      { id: 209, name: 'Brzegowe Ostrze+9', type: 'ITEM_WEAPON', refine: 470, refineSet: 610 },
      { id: 289, name: 'Święty Miecz+9', type: 'ITEM_WEAPON', refine: 470, refineSet: 610 },
      { id: 470, name: 'Klinga Smoczego Kła+1', type: 'ITEM_WEAPON', refine: 471, refineSet: 601 },
      { id: 471, name: 'Klinga Smoczego Kła+2', type: 'ITEM_WEAPON', refine: 0, refineSet: 0 }
    ];
    const targetInventory = inventory.map(item => item.id === 'target'
      ? { ...item, name: 'Klinga Smoczego Kła+1', vnum: 470, refineLevel: 1 }
      : item);
    const result = attemptScrollRefinement({
      inventory: targetInventory, targetEntryId: 'target', scrollEntryId: 'scroll',
      protoItems: ambiguous,
      scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe: { ...recipe, refineSet: 601 }, roll: 100, yang: 2_000
    });
    expect(result).toMatchObject({ ok: true, success: false });
    if (result.ok) {
      expect(result.inventory.some(item => item.vnum === 470 && item.refineLevel === 1)).toBe(true);
      expect(result.inventory.some(item => item.vnum === 209 || item.vnum === 289)).toBe(false);
    }
  });
});


describe('walidacja ścieżki ulepszania przy użyciu zwoju', () => {
  it('blokuje samowskazujący VNUM nawet wtedy, gdy rekord ma dodatni refineSet', () => {
    const selfLinked = [
      { id: 100, name: 'Miecz błędny', type: 'ITEM_WEAPON', refine: 100, refineSet: 10 }
    ];
    const result = attemptScrollRefinement({
      inventory, targetEntryId: 'target', scrollEntryId: 'scroll',
      protoItems: selfLinked,
      scrollProto: { id: 25040, type: 'ITEM_USE', subtype: 'USE_TUNING', values: [0] },
      recipe, roll: 1, yang: 2_000
    });
    expect(result).toMatchObject({ ok: false, reason: 'Przedmiot nie ma zgodnej receptury ulepszania.' });
    expect(inventory.find(item => item.id === 'target')?.quantity).toBe(1);
    expect(inventory.find(item => item.id === 'scroll')?.quantity).toBe(1);
  });
});
