// @ts-ignore -- node:fs bez @types/node; testy uruchamia Vitest w Node.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CharacterSave, InventoryEntry } from '../database/db';
import { ANGMUR_ARMOR_RECIPE_ID, EVOLUTION_RECIPES, evolutionFor, evolutionOptionsFor, evolveInventoryItem, WIKI_EVOLUTIONS, type EvolutionProto } from './itemEvolution';
import { initialStatus } from './status';

// G2 (decyzja właściciela 19.12.2026): Admirał Angmur, zbroje 90–105 (Wiki: Wytwarzanie Zbroi).
const protos: (EvolutionProto & { antiFlag?: string })[] = JSON.parse(readFileSync('public/data/proto_items.json', 'utf8')).records;
const byId = new Map(protos.map(p => [p.id, p]));
const byName = (name: string) => protos.find(p => p.name === name)!;
const levelOf = (p: EvolutionProto) => Math.max(0, ...(p.limits ?? []).filter(l => l.type === 'LEVEL' && typeof l.value === 'number').map(l => l.value as number));

function character(overrides: Partial<CharacterSave> = {}): CharacterSave {
  return {
    id: 'g2', name: 'G2', classId: 'warrior', specializationId: 'body', level: 95, exp: 0, skillPoints: 0, skillLevel: 0, skillMastery: 'basic',
    skillBookSuccesses: 0, skillStoneSuccesses: 0, skillNextBookAt: 0, createdAt: '', updatedAt: '', hp: 100, maxHp: 100, mp: 10, maxMp: 10,
    status: initialStatus('warrior'), statusPoints: 0, attack: 10, defense: 10, magicAttack: 10, magicDefense: 10, yang: 6_000_000, kills: 0,
    lastSimulatedAt: 0, totalOfflineSeconds: 0, battleLog: [], inventory: [], equipment: {}, expedition: null, autoCombat: false,
    combatState: { enemyHp: 1, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 }, ...overrides
  };
}
const entry = (name: string, extra: Partial<InventoryEntry> = {}): InventoryEntry => { const p = byName(name); return { id: `e-${p.id}`, name: p.name!, quantity: 1, source: 'server-proto', vnum: p.id, refineLevel: 9, ...extra }; };
const materials = () => EVOLUTION_RECIPES[ANGMUR_ARMOR_RECIPE_ID].materials.map(m => ({ id: `m-${m.vnum}`, name: m.name, quantity: m.quantity, source: 'server-proto' as const, vnum: m.vnum }));
const PAIRS: [string, string][] = [
  ['Zbroja Z Czarnej Stali+9', 'Pancerz Diabel. Rogu+0'],
  ['Ubranie Czarn. Wiatru+9', 'Szata Smoczego Jeźdźca+0'],
  ['Zbr. Płyt. Czar. Magii+9', 'Pancerz Kościopłytowy+0'],
  ['Czarna Szata+9', 'Złote Ubranie+0']
];

describe('G2: Admirał Angmur — zbroje 70+9 → 90–105', () => {
  it('receptura z Wiki: 2× Zwój Błogosławieństwa, 3× Broszura Szermierki, 100× Odłamek Energii, 5 mln Yang, 100%, od poz. 90', () => {
    expect(EVOLUTION_RECIPES[ANGMUR_ARMOR_RECIPE_ID]).toMatchObject({
      npc: 'Admirał Angmur', npcPlace: 'Przylądek Smoczego Ognia', minCharacterLevel: 90, yangCost: 5_000_000, successChance: 100,
      materials: [{ vnum: 25040, quantity: 2 }, { vnum: 70031, quantity: 3 }, { vnum: 51001, quantity: 100 }]
    });
    for (const m of EVOLUTION_RECIPES[ANGMUR_ARMOR_RECIPE_ID].materials) expect(byId.get(m.vnum)?.name).toBe(m.name);
  });

  it.each(PAIRS)('%s ma dwie ścieżki: Seon-Pyeong (zbroja 80) i Angmur (%s); ta sama klasa, poziom 90', (from, to) => {
    const options = evolutionOptionsFor(byName(from), byId);
    expect(options).toHaveLength(2);
    expect(options[0].recipe.npc).toBe('Seon-Pyeong');
    expect(levelOf(options[0].target)).toBe(80);
    expect(options[1]).toMatchObject({ recipe: { npc: 'Admirał Angmur' }, target: { name: to } });
    expect(levelOf(options[1].target)).toBe(90);
    // Zbroja docelowa jest dla tej samej klasy (identyczne flagi ANTI_* poza ANTI_SELL).
    const flags = (p: { antiFlag?: string }) => (p.antiFlag ?? '').split('|').map(f => f.trim()).filter(f => f.startsWith('ANTI_') && f !== 'ANTI_SELL').sort();
    expect(flags(options[1].target as never)).toEqual(flags(byName(from) as never));
    // Domyślna ścieżka (zgodność wstecz) to nadal zbroja 80.
    expect(evolutionFor(byName(from), byId)?.target.id).toBe(options[0].target.id);
  });

  it('zbroje 80+9 i 90+9 nie mają ścieżki Angmura (Wiki: tylko zbroja 70+9)', () => {
    expect(evolutionOptionsFor(byName('Zbroja Z Nieb. Stali+9'), byId)).toHaveLength(0);
    expect(evolutionOptionsFor(byName('Pancerz Diabel. Rogu+9'), byId)).toHaveLength(0);
    expect(WIKI_EVOLUTIONS).toHaveLength(4);
  });

  it('przerabia na wybraną zbroję, pobiera 5 mln Yang i materiały, przenosi Kamienie Duszy', () => {
    const stone = { vnum: 28042, name: 'Kamień Duszy Obrony+0', applies: [{ type: 'APPLY_DEF_GRADE_BONUS', value: 1 }] };
    const c = character({ inventory: [entry('Zbroja Z Czarnej Stali+9', { sockets: [stone] }), ...materials()] });
    const result = evolveInventoryItem(c, `e-${byName('Zbroja Z Czarnej Stali+9').id}`, byId, 100, byName('Pancerz Diabel. Rogu+0').id);
    if (!result.ok) throw new Error(result.reason);
    expect(result.character.inventory).toEqual([expect.objectContaining({ name: 'Pancerz Diabel. Rogu+0', refineLevel: 0, sockets: [stone] })]);
    expect(result.character.yang).toBe(1_000_000);
  });

  it('odmawia poniżej poz. 90, bez Yang lub materiałów i dla celu spoza listy — zapis bez zmian', () => {
    const id = `e-${byName('Czarna Szata+9').id}`;
    const target = byName('Złote Ubranie+0').id;
    expect(evolveInventoryItem(character({ level: 89, inventory: [entry('Czarna Szata+9'), ...materials()] }), id, byId, 1, target)).toMatchObject({ ok: false });
    expect(evolveInventoryItem(character({ yang: 4_999_999, inventory: [entry('Czarna Szata+9'), ...materials()] }), id, byId, 1, target)).toMatchObject({ ok: false });
    expect(evolveInventoryItem(character({ inventory: [entry('Czarna Szata+9')] }), id, byId, 1, target)).toMatchObject({ ok: false });
    expect(evolveInventoryItem(character({ inventory: [entry('Czarna Szata+9'), ...materials()] }), id, byId, 1, byName('Pancerz Diabel. Rogu+0').id)).toMatchObject({ ok: false });
  });
});
