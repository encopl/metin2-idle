import { db, type CharacterSave } from './db';
export async function getCharacter() { return (await db.characters.toArray())[0] ?? null; }
export async function saveCharacter(character: CharacterSave) { await db.characters.put({ ...character, updatedAt: new Date().toISOString() }); }
export async function exportSave() {
  const payload = { format: 'metin2-idle-save', version: 2, exportedAt: new Date().toISOString(), characters: await db.characters.toArray() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'metin2-idle-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importSave(file: File) {
  const parsed = JSON.parse(await file.text());
  if (parsed?.format !== 'metin2-idle-save' || ![1, 2].includes(parsed?.version) || !Array.isArray(parsed.characters)) throw new Error('Nieprawidłowy plik zapisu.');
  await db.transaction('rw', db.characters, async () => {
    for (const raw of parsed.characters as Partial<CharacterSave>[]) {
      if (!raw.id || !raw.name || !raw.classId || !raw.specializationId) throw new Error('Plik zawiera niekompletną postać.');
      const now = Date.now();
      const item: CharacterSave = { ...raw, level: raw.level ?? 1, exp: raw.exp ?? 0, createdAt: raw.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString(), hp: raw.hp ?? 100, maxHp: raw.maxHp ?? 100, attack: raw.attack ?? 10, defense: raw.defense ?? 2, yang: raw.yang ?? 0, kills: raw.kills ?? 0, lastSimulatedAt: now, totalOfflineSeconds: raw.totalOfflineSeconds ?? 0, battleLog: raw.battleLog ?? [], inventory: raw.inventory ?? [], expedition: raw.expedition ?? null, autoCombat: raw.autoCombat ?? true, combatState: raw.combatState ?? { enemyHp: 47, playerClock: 0, enemyClock: 0, skillClock: 0, respawn: 0 } } as CharacterSave;
      await db.characters.put(item);
    }
  });
}
