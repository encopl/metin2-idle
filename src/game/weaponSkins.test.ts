import { describe, expect, it } from 'vitest';
import { isWeaponSkinUnlocked, unlockedWeaponSkins, weaponSkinForId, WEAPON_SKINS } from './weaponSkins';

describe('autorski katalog nakładek na broń', () => {
  it('ma unikalne stabilne identyfikatory i nie udaje VNUM-ów item_proto', () => {
    const ids = WEAPON_SKINS.map(skin => skin.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const skin of WEAPON_SKINS) {
      expect(skin.id).toMatch(/^[a-z0-9-]+$/);
      expect(Number.isSafeInteger(skin.unlockLevel)).toBe(true);
      expect(skin.unlockLevel).toBeGreaterThanOrEqual(0);
      expect(skin.icon.trim().length).toBeGreaterThan(0);
      expect(skin).not.toHaveProperty('vnum');
      expect(skin).not.toHaveProperty('applies');
    }
  });

  it('odblokowuje wyglądy według poziomu, bez wpływu na statystyki postaci', () => {
    expect(unlockedWeaponSkins(1).map(skin => skin.id)).toEqual(['steel-glow']);
    expect(unlockedWeaponSkins(74).map(skin => skin.id)).toEqual(['steel-glow', 'crimson-dragon']);
    expect(unlockedWeaponSkins(75).map(skin => skin.id)).toContain('azure-tempest');
    expect(unlockedWeaponSkins(90).map(skin => skin.id)).toHaveLength(4);
    expect(unlockedWeaponSkins(1, ['beran-slayer', 'beran-legend']).map(skin => skin.id)).toEqual(expect.arrayContaining(['beran-wrath', 'beran-emperor']));
    expect(isWeaponSkinUnlocked('obsidian-king', 89)).toBe(false);
    expect(isWeaponSkinUnlocked('obsidian-king', 90)).toBe(true);
    expect(isWeaponSkinUnlocked('unknown-skin', 99)).toBe(false);
    expect(unlockedWeaponSkins(Number.NaN)).toEqual([]);
  });

  it('odblokowuje kosmetyki również przez istniejące osiągnięcia', () => {
    expect(isWeaponSkinUnlocked('crimson-dragon', 1, ['seasoned-adventurer'])).toBe(true);
    expect(isWeaponSkinUnlocked('azure-tempest', 1, ['weapon-75'])).toBe(true);
    expect(isWeaponSkinUnlocked('obsidian-king', 1, ['five-thousand-blades'])).toBe(true);
    expect(isWeaponSkinUnlocked('beran-wrath', 1, ['beran-slayer'])).toBe(true);
    expect(isWeaponSkinUnlocked('beran-wrath', 99, [])).toBe(false);
    expect(isWeaponSkinUnlocked('beran-emperor', 1, ['beran-legend'])).toBe(true);
    expect(isWeaponSkinUnlocked('beran-eclipse', 1, ['beran-conqueror'])).toBe(true);
    expect(unlockedWeaponSkins(1, ['weapon-75']).map(skin => skin.id)).toEqual(['steel-glow', 'azure-tempest']);
    expect(isWeaponSkinUnlocked('obsidian-king', 1, ['first-blood'])).toBe(false);
  });

  it('odblokowuje siedem nowych kosmetyków za dziesięć zwycięstw z przypisanym bossem', () => {
    const unlocks = [
      ['orc-warlord', 'orc-king-legend'],
      ['blue-death-frost', 'blue-death-legend'],
      ['witchfrost', 'ice-witch-legend'],
      ['spider-empress', 'spider-baroness-legend'],
      ['spider-venom', 'spider-king-legend'],
      ['dragon-ember', 'red-dragon-legend'],
      ['ancient-roots', 'tree-spirit-legend']
    ] as const;
    for (const [skinId, achievementId] of unlocks) {
      expect(isWeaponSkinUnlocked(skinId, 1, [achievementId])).toBe(true);
      expect(isWeaponSkinUnlocked(skinId, 99, [])).toBe(false);
      expect(weaponSkinForId(skinId)?.unlockAchievementId).toBe(achievementId);
    }
    expect(WEAPON_SKINS).toHaveLength(14);
  });

  it('bezpiecznie rozpoznaje wyłącznie znane identyfikatory', () => {
    expect(weaponSkinForId('steel-glow')?.name).toBe('Stalowy Blask');
    expect(weaponSkinForId('2493')).toBeUndefined();
    expect(weaponSkinForId(null)).toBeUndefined();
  });
});
