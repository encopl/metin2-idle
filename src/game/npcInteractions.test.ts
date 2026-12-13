import { describe, expect, it } from 'vitest';
import { findNpcQuestGiver, normalizeNpcMarkup, npcDestinationFor } from './npcInteractions';

describe('NPC dialogue routing', () => {
  it('cleans wiki markup from quest giver names', () => {
    expect(normalizeNpcMarkup(':* {{tm|Biolog Chaegirab}}')).toBe('Biolog Chaegirab');
    expect(normalizeNpcMarkup('[[Kapitan|Kapitana]]')).toBe('Kapitana');
  });

  it('routes service NPCs to their actual game systems', () => {
    expect(npcDestinationFor('Biolog Chaegirab')).toBe('biolog');
    expect(npcDestinationFor('Alchemik (System Energii)')).toBe('alchemia');
    expect(npcDestinationFor('Kowal')).toBe('ekwipunek');
    expect(npcDestinationFor('Kapitan')).toBe('questy');
  });

  it('matches quest givers against the imported NPC directory', () => {
    const npcs = [{ id: 'mw:1', name: 'Biolog Chaegirab' }, { id: 'mw:2', name: 'Kapitan' }];
    expect(findNpcQuestGiver(':* {{tm|Biolog Chaegirab}}', npcs)?.id).toBe('mw:1');
    expect(findNpcQuestGiver('[[Kapitan|Kapitana]]', npcs)?.id).toBe('mw:2');
    expect(findNpcQuestGiver('[[Kapitan]]', npcs)?.id).toBe('mw:2');
  });

  it('prefers the most specific NPC name if the source text includes multiple names', () => {
    const npcs = [{ id: 'a', name: 'Alchemik' }, { id: 'b', name: 'Alchemik (Dongan)' }];
    expect(findNpcQuestGiver('[[Alchemik (Dongan)]]', npcs)?.id).toBe('b');
  });
});
