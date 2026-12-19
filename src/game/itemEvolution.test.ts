// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CharacterSave, InventoryEntry } from '../database/db';
import { EVOLUTION_RECIPES, ENERGY_SHARD, energyExtractionFor, evolutionFor, evolveInventoryItem, extractEnergyShards, type EvolutionProto } from './itemEvolution';
import { initialStatus } from './status';

const protos: EvolutionProto[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const byId = new Map(protos.map(p => [p.id, p]));
const byName = (name: string) => protos.find(p => p.name === name)!;

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'g1', name: 'G1', classId: 'warrior', specializationId: 'body', level: 95, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
    skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 100, maxHp: 100, mp: 10, maxMp: 10,
    status: initialStatus('warrior'), statusPoints: 0, attack: 10, defense: 10, magicAttack: 10, magicDefense: 10, yang: 10_000_000, kills: 0,
    lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: false,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const entry = (name: string, extra: Partial<InventoryEntry> = {}): InventoryEntry => { const p = byName(name); return { id: `e-${p.id}`, name: p.name!, quantity: 1, source: 'server-proto', vnum: p.id, refineLevel: Number(p.name!.match(/\+(\d)$/)?.[1] ?? 0), ...extra }; };
const stack = (vnum: number, name: string, quantity: number): InventoryEntry => ({ id: `m-${vnum}`, name, quantity, source: 'server-proto', vnum });
const materialsFor = (recipeId: number) => EVOLUTION_RECIPES[recipeId].materials.map(m => stack(m.vnum, m.name, m.quantity));

describe('G1: łańcuchy przerabiania z item_proto i receptury z Wiki', () => {
  it('rozpoznaje poprawne łańcuchy i pomija błędne wpisy item_proto', () => {
    expect(evolutionFor(byName('Miecz Bojowy+9'), byId)?.target.name).toBe('Miecz Trytona+0');
    expect(evolutionFor(byName('Miecz Trytona+9'), byId)?.target.name).toBe('Runiczny Miecz+0');
    expect(evolutionFor(byName('Czarna Szata+9'), byId)?.target.name).toBe('Szata Smoka+0');
    expect(evolutionFor(byName('Ekstazyjne Buty+9'), byId)?.recipe.id).toBe(530);
    expect(evolutionFor(byName('Wodna Szata+9'), byId)).toBeNull(); // wskazuje sama na siebie
    expect(evolutionFor(byName('Szata Baronów+9'), byId)).toBeNull(); // „Smoking” bez receptury
    expect(evolutionFor(byName('Łuk Niebieskiego Smoka+9'), byId)).toBeNull(); // inny typ broni
    expect(evolutionFor(byName('Miecz Bojowy+8'), byId)).toBeNull();
  });

  it('każda receptura z łańcuchów ma znane materiały istniejące w item_proto', () => {
    const used = new Set(protos.map(p => evolutionFor(p, byId)?.recipe.id).filter(Boolean));
    // 10602 — reguła właściciela D-10-3 (biżuteria Z Niebiańskich Łez → 85–100).
    expect([...used].sort((a, b) => Number(a) - Number(b))).toEqual([501, 530, 610, 10_602]);
    for (const recipe of Object.values(EVOLUTION_RECIPES)) for (const m of recipe.materials) expect(byId.get(m.vnum)?.name).toBe(m.name);
  });

  it('Zatruty Miecz+9 → Runiczny Miecz+0 jako reguła właściciela', () => {
    const evo = evolutionFor(byName('Zatruty miecz+9'), byId);
    expect(evo?.target.name).toBe('Runiczny Miecz+0');
    expect(evo?.ownerRule).toContain('decyzja właściciela');
  });

  it('przerabia +9 na +0, pobiera Yang i materiały, zachowuje Kamienie Duszy', () => {
    const stone = { vnum: 28037, name: 'Kamień Duszy Potwora+0', applies: [{ type: 'APPLY_ATTBONUS_MONSTER', value: 1 }] };
    const c = character({ inventory: [entry('Miecz Bojowy+9', { sockets: [stone] }), ...materialsFor(501)] });
    const result = evolveInventoryItem(c, `e-${byName('Miecz Bojowy+9').id}`, byId);
    if (!result.ok) throw new Error(result.reason);
    const made = result.character.inventory.find(e => e.name === 'Miecz Trytona+0')!;
    expect(made).toMatchObject({ vnum: byName('Miecz Trytona+0').id, refineLevel: 0, quantity: 1, sockets: [stone] });
    expect(result.character.yang).toBe(10_000_000 - 100_000);
    expect(result.character.inventory.some(e => e.name === 'Miecz Bojowy+9' || e.vnum === 25040 || e.vnum === 70031)).toBe(false);
  });

  it('odmawia bez materiałów, Yang, przy poziomie +8 i dla Jae-Seon Kima poniżej poz. 90 — bez zmian w zapisie', () => {
    const id = `e-${byName('Miecz Trytona+9').id}`;
    expect(evolveInventoryItem(character({ inventory: [entry('Miecz Trytona+9')] }), id, byId)).toMatchObject({ ok: false });
    expect(evolveInventoryItem(character({ yang: 1, inventory: [entry('Miecz Trytona+9'), ...materialsFor(610)] }), id, byId)).toMatchObject({ ok: false });
    expect(evolveInventoryItem(character({ level: 89, inventory: [entry('Miecz Trytona+9'), ...materialsFor(610)] }), id, byId)).toMatchObject({ ok: false });
    const ok = evolveInventoryItem(character({ inventory: [entry('Miecz Trytona+9'), ...materialsFor(610)] }), id, byId);
    expect(ok.ok && ok.character.inventory.map(e => e.name)).toEqual(['Runiczny Miecz+0']);
  });
});

describe('Alchemik: Odłamki Energii (balans Idle w ramach Wiki)', () => {
  it('przyjmuje tylko ekwipunek powyżej poz. 35; liczba odłamków maks. 15', () => {
    expect(energyExtractionFor(byName('Miecz+0'))).toBeNull();
    expect(energyExtractionFor(byName('Zatruty miecz+0'))).toEqual({ chance: 77, shards: 12, itemLevel: 75 });
    for (const p of protos) { const e = energyExtractionFor(p); if (e) { expect(e.shards).toBeLessThanOrEqual(15); expect(e.chance).toBeLessThanOrEqual(95); } }
  });

  it('sukces daje odłamki, porażka niszczy przedmiot', () => {
    const c = character({ inventory: [entry('Zatruty miecz+0')] });
    const id = `e-${byName('Zatruty miecz+0').id}`;
    const win = extractEnergyShards(c, id, byId, 77);
    expect(win.ok && win.character.inventory).toEqual([expect.objectContaining({ vnum: ENERGY_SHARD.vnum, quantity: 12 })]);
    const lose = extractEnergyShards(c, id, byId, 78);
    expect(lose.ok && lose.character.inventory).toEqual([]);
  });
});
