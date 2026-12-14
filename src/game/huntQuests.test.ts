import { describe, expect, it } from 'vitest';
import { abandonHuntContract, acceptHuntContract, buildHuntContracts, emptyHuntQuestSave, recordHuntQuestKill } from './huntQuests';
const mob = { id: 101, name: 'Dziki Pies', rank: 'PAWN', type: 'MONSTER', level: 1, hp: 126, damageMin: 20, damageMax: 24, defense: 4, exp: 15, goldMin: 18, goldMax: 27 };
describe('active hunting contracts', () => {
  it('builds level-appropriate contracts with deterministic IDs and balanced rewards', () => {
    const rows = buildHuntContracts(1, [mob]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'hunt-101-tier-0', requiredKills: 10, rewardExp: 60, rewardYang: 88 });
  });
  it('excludes bosses, invalid data, distant levels and already completed tier contracts', () => {
    expect(buildHuntContracts(1, [{ ...mob, rank: 'BOSS' }])).toEqual([]);
    expect(buildHuntContracts(1, [{ ...mob, hp: null }])).toEqual([]);
    expect(buildHuntContracts(20, [mob])).toEqual([]);
    expect(buildHuntContracts(1, [mob], ['hunt-101-tier-0'])).toEqual([]);
  });
  it('rejects unknown and missing mob types instead of assuming they are combat targets', () => {
    expect(buildHuntContracts(1, [{ ...mob, id: 207, type: undefined as unknown as string }])).toEqual([]);
    expect(buildHuntContracts(1, [{ ...mob, id: 208, type: 'NPC' }])).toEqual([]);
  });
  it('excludes NPCs and map objects from generated hunt contracts', () => {
    expect(buildHuntContracts(1, [
      { ...mob, id: 201, type: 'NPC' },
      { ...mob, id: 202, type: 'GOTO' },
      { ...mob, id: 203, type: 'DOOR' },
      { ...mob, id: 204, type: 'BUILDING' },
      { ...mob, id: 205, type: 'MONSTER' },
      { ...mob, id: 206, type: 'STONE' }
    ]).map(row => row.mobId).sort()).toEqual([205, 206]);
  });
  it('allows one active contract and refuses duplicate completion', () => {
    const contract = buildHuntContracts(1, [mob])[0];
    const accepted = acceptHuntContract(emptyHuntQuestSave(), contract)!;
    expect(accepted.active?.mobId).toBe(101);
    expect(acceptHuntContract(accepted, contract)).toBeNull();
    expect(acceptHuntContract({ active: null, completedIds: [contract.id] }, contract)).toBeNull();
  });
  it('tracks only kills of the contracted mob and awards completion exactly once', () => {
    const contract = buildHuntContracts(1, [mob])[0];
    let save = acceptHuntContract(emptyHuntQuestSave(), contract)!;
    expect(recordHuntQuestKill(save, 102).completed).toBeNull();
    for (let i=0;i<9;i++) save = recordHuntQuestKill(save, 101).save;
    expect(save.active?.progress).toBe(9);
    const final = recordHuntQuestKill(save, 101);
    expect(final.completed?.progress).toBe(10);
    expect(final.save.active).toBeNull();
    expect(final.save.completedIds).toEqual([contract.id]);
    expect(recordHuntQuestKill(final.save, 101).completed).toBeNull();
  });
});

it('allows abandoning an active contract without marking it completed', () => {
  const contract = buildHuntContracts(1, [mob])[0];
  const active = acceptHuntContract(emptyHuntQuestSave(), contract)!;
  const abandoned = abandonHuntContract(active);
  expect(abandoned.active).toBeNull();
  expect(abandoned.completedIds).toEqual([]);
  expect(buildHuntContracts(1, [mob], abandoned.completedIds)).toHaveLength(1);
});
