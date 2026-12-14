import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const readJson = (relativePath) => JSON.parse(readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8'));

const proto = readJson('../public/data/proto_mobs.json');
const bosses = readJson('../public/data/bosses.json');
const wikiMonsters = readJson('../public/data/wiki/monsters.json');
const wikiMonsterIndex = readJson('../public/data/monster_catalog.json');
const wikiQuests = readJson('../public/data/wiki/quests.json');
const wikiItems = readJson('../public/data/wiki/items.json');
const wikiOtherCatalogs = ['armors', 'maps', 'npcs', 'skills', 'weapons'].map(name => ({
  name,
  rows: readJson(`../public/data/wiki/${name}.json`)
}));

const raceFlags = new Set([
  'ANIMAL', 'HUMAN', 'UNDEAD', 'DESERT', 'MILGYO', 'INSECT', 'ORC', 'DEVIL',
  'ATT_FIRE', 'ATT_FIREE', 'FIRE', 'ATT_WIND', 'ATT_ELEC', 'ATT_ICE', 'ATT_EARTH', 'ATT_DARK',
  // Legacy/source tokens that are not independent race categories.
  'FIR', 'ICE'
]);
const raceBonuses = new Set([
  'APPLY_ATTBONUS_ANIMAL', 'APPLY_ATTBONUS_HUMAN', 'APPLY_ATTBONUS_UNDEAD',
  'APPLY_ATTBONUS_DESERT', 'APPLY_ATTBONUS_MILGYO', 'APPLY_ATTBONUS_INSECT',
  'APPLY_ATTBONUS_ORC', 'APPLY_ATTBONUS_DEVIL', 'APPLY_ATTBONUS_MONSTER'
]);
const elements = new Set(['neutral', 'fire', 'wind', 'lightning', 'ice', 'earth', 'dark']);

test('pozostałe katalogi Wiki mają unikalne ID, nazwy i prawidłowe źródła', () => {
  for (const catalog of wikiOtherCatalogs) {
    const seen = new Set();
    for (const row of catalog.rows) {
      assert.ok(typeof row.id === 'string' && row.id.trim(), `${catalog.name}: rekord bez ID`);
      assert.ok(!seen.has(row.id), `${catalog.name}: powielone ID ${row.id}`);
      seen.add(row.id);
      assert.ok(typeof row.name === 'string' && row.name.trim(), `${catalog.name}: brak nazwy dla ${row.id}`);
      assert.ok(typeof row.source_url === 'string' && row.source_url.startsWith('https://pl-wiki.metin2.gameforge.com/'),
        `${catalog.name}: nieprawidłowe źródło dla ${row.id}`);
    }
  }
});

test('powtórzone identyfikatory przedmiotów Wiki nie wskazują sprzecznych danych', () => {
  const byId = new Map();
  for (const item of wikiItems) {
    assert.ok(typeof item.id === 'string' && item.id.trim(), 'Przedmiot Wiki bez ID');
    assert.ok(typeof item.name === 'string' && item.name.trim(), `Przedmiot Wiki bez nazwy: ${item.id}`);
    assert.ok(typeof item.source_url === 'string' && item.source_url.startsWith('https://pl-wiki.metin2.gameforge.com/'),
      `Nieprawidłowe źródło przedmiotu Wiki: ${item.id}`);
    const previous = byId.get(item.id);
    if (previous) assert.deepEqual(item, previous, `Sprzeczne rekordy przedmiotu Wiki o ID ${item.id}`);
    else byId.set(item.id, item);
  }
});

test('katalog zadań Wiki ma unikalne identyfikatory i poprawne źródła', () => {
  const seen = new Set();
  for (const quest of wikiQuests) {
    assert.ok(typeof quest.id === 'string' && quest.id.trim(), 'Zadanie Wiki bez ID');
    assert.ok(!seen.has(quest.id), `Powielone ID zadania Wiki: ${quest.id}`);
    seen.add(quest.id);
    assert.ok(typeof quest.name === 'string' && quest.name.trim(), `Zadanie Wiki bez nazwy: ${quest.id}`);
    assert.ok(typeof quest.source_url === 'string' && quest.source_url.startsWith('https://pl-wiki.metin2.gameforge.com/'),
      `Nieprawidłowe źródło zadania Wiki: ${quest.id}`);
  }
});

test('indeks nazw potworów Wiki ma unikalne identyfikatory rekordów', () => {
  const seen = new Set();
  for (const monster of wikiMonsterIndex) {
    assert.ok(typeof monster.id === 'string' && monster.id.trim(), 'Wpis indeksu Wiki bez ID');
    assert.ok(!seen.has(monster.id), `Powielone ID indeksu potworów Wiki: ${monster.id}`);
    seen.add(monster.id);
    assert.ok(typeof monster.name === 'string' && monster.name.trim(), `Wpis indeksu Wiki bez nazwy: ${monster.id}`);
  }
});

test('katalog potworów Wiki ma unikalne ID i poprawne podstawowe dane źródłowe', () => {
  const seen = new Set();
  for (const monster of wikiMonsters) {
    assert.ok(typeof monster.id === 'string' && monster.id.trim(), 'Potwór Wiki bez ID');
    assert.ok(!seen.has(monster.id), `Powielone ID potwora Wiki: ${monster.id}`);
    seen.add(monster.id);
    assert.ok(typeof monster.name === 'string' && monster.name.trim(), `Potwór Wiki bez nazwy: ${monster.id}`);
    assert.ok(typeof monster.source_url === 'string' && monster.source_url.startsWith('https://pl-wiki.metin2.gameforge.com/'),
      `Nieprawidłowe źródło potwora Wiki: ${monster.id}`);
    const level = monster.normalized?.level;
    assert.ok(level === null || level === undefined || (Number.isSafeInteger(level) && level >= 0),
      `Nieprawidłowy poziom potwora Wiki: ${monster.id}`);
  }
});

test('mob_proto ma 1334 rekordy i wyłącznie rozpoznane flagi ras/żywiołów', () => {
  assert.equal(proto.records.length, 1334);
  for (const mob of proto.records) {
    for (const flag of (mob.raceFlags ?? '').split(',').map(value => value.trim()).filter(Boolean)) {
      assert.ok(raceFlags.has(flag), `Nieznana flaga ${flag} w mob VNUM ${mob.id}`);
    }
    const flags = (mob.raceFlags ?? '').split(',').map(value => value.trim());
    const elementFlagMap = new Map([
      ['ATT_FIRE', 'fire'], ['ATT_FIREE', 'fire'], ['FIRE', 'fire'],
      ['ATT_WIND', 'wind'], ['ATT_ELEC', 'lightning'], ['ATT_ICE', 'ice'],
      ['ATT_EARTH', 'earth'], ['ATT_DARK', 'dark']
    ]);
    const mappedElements = flags.map(flag => elementFlagMap.get(flag)).filter(Boolean);
    assert.ok(mappedElements.every(element => elements.has(element)), `Nieznany żywioł mob VNUM ${mob.id}`);
    assert.ok(new Set(mappedElements).size <= 1, `Sprzeczne flagi żywiołów mob VNUM ${mob.id}`);
  }
});

test('Beran-Setaou zachowuje źródłowe parametry endgame, a Pirat Tanaka pozostaje uciekającym eventowym NPC', () => {
  const mobById = new Map(proto.records.map(mob => [mob.id, mob]));
  const beran = mobById.get(2493);
  assert.ok(beran, 'Brak Beran-Setaou VNUM 2493 w mob_proto');
  assert.equal(beran.name, 'Beran-Setaou');
  assert.equal(beran.hp, 5_000_000);
  assert.equal(beran.defense, 739);
  assert.equal(beran.goldMin, 23_400_000);
  assert.equal(beran.goldMax, 35_100_000);
  const beranBoss = bosses.find(boss => String(boss.id) === '2493');
  assert.ok(beranBoss, 'Brak Beran-Setaou w katalogu bossów');
  assert.equal(beranBoss.yang, (beran.goldMin + beran.goldMax) / 2,
    'Nagroda Berana musi odpowiadać środkowi źródłowego zakresu Yang');

  const tanaka = mobById.get(5001);
  assert.ok(tanaka, 'Brak Pirata Tanaki VNUM 5001 w mob_proto');
  assert.equal(tanaka.name, 'Pirat Tanaka');
  assert.ok((tanaka.aiFlags ?? '').split(',').map(flag => flag.trim().toUpperCase()).includes('COWARD'),
    'Pirat Tanaka musi zachować źródłową flagę COWARD');
});

test('Wieża Demonów ma osiem pięter i używa wyłącznie potwierdzonych VNUM-ów', () => {
  const towerSource = readFileSync(fileURLToPath(new URL('../src/game/demonTower.ts', import.meta.url)), 'utf8');
  const stageRows = [...towerSource.matchAll(/\{ floor: (\d+), id: '([^']+)'[^\n]*mobIds: \[([^\]]+)\]/g)];
  assert.equal(stageRows.length, 9, 'Wieża Demonów musi mieć dokładnie dziewięć etapów (parter i osiem pięter)');
  assert.deepEqual(stageRows.map(row => Number(row[1])), [0,1,2,3,4,5,6,7,8]);
  const referencedIds = stageRows.flatMap(row => [...row[3].matchAll(/\d+/g)].map(match => Number(match[0])));
  for (const id of referencedIds) assert.ok(proto.records.some(mob => mob.id === id), 'Nieznany mob_proto VNUM ' + id + ' w Wieży Demonów');
  for (const [id, name, rank] of [[1091, 'Król Demonów', 'BOSS'], [1092, 'Elit. Król Demonów', 'BOSS'], [1093, 'Umarły Rozpruwacz', 'KING']]) {
    const mob = proto.records.find(row => row.id === id);
    assert.ok(mob, 'Brak bossa Wieży Demonów VNUM ' + id);
    assert.equal(mob.name, name);
    assert.equal(mob.rank, rank);
    assert.ok(bosses.some(row => String(row.id) === String(id)), 'Brak bossa ' + id + ' w katalogu walk');
  }
  assert.ok(wikiItems.some(item => item.id === 'mw:327' && item.name === 'Szkatułka Umarłego Rozpruwacza'), 'Brak potwierdzenia szkatułki Umarłego Rozpruwacza w katalogu Wiki');
  const protoItems = readJson('../public/data/proto_items.json');
  assert.ok(!protoItems.records.some(item => item.name === 'Szkatułka Umarłego Rozpruwacza'), 'Nie wolno dopisywać niepotwierdzonego VNUM szkatułki Umarłego Rozpruwacza');
});

test('osiągnięcia bossowe i nagrody kosmetyczne wskazują istniejących bossów bez flagi COWARD', () => {
  const achievementSource = readFileSync(fileURLToPath(new URL('../src/game/achievements.ts', import.meta.url)), 'utf8');
  const skinSource = readFileSync(fileURLToPath(new URL('../src/game/weaponSkins.ts', import.meta.url)), 'utf8');
  const achievementIds = new Set([...achievementSource.matchAll(/\bid:\s*'([^']+)'/g)].map(match => match[1]));
  const bossMilestones = [...achievementSource.matchAll(/rule:\s*\{\s*kind:\s*'bossVictory',\s*bossId:\s*'([0-9]+)',\s*value:\s*([0-9]+)\s*\}/g)];
  assert.ok(bossMilestones.length >= 17, 'Oczekiwano osiągnięć Berana i kolejnych bossów');
  for (const [, bossId] of bossMilestones) {
    const mob = proto.records.find(row => String(row.id) === bossId);
    assert.ok(mob, `Brak mob_proto dla osiągnięcia bossa VNUM ${bossId}`);
    assert.ok(['BOSS', 'KING'].includes(mob.rank), `VNUM ${bossId} nie ma rangi BOSS/KING`);
    assert.ok(mob.type === 'MONSTER' && mob.name && !['????', 'NoNAme'].includes(mob.name),
      `VNUM ${bossId} nie ma rozpoznanej nazwy potwora`);
    assert.ok(!(mob.aiFlags ?? '').split(',').map(flag => flag.trim().toUpperCase()).includes('COWARD'),
      `Osiągnięcie nie może być przypisane uciekającemu VNUM ${bossId}`);
    assert.ok(bosses.some(row => String(row.id) === bossId), `Brak katalogu walki dla bossa VNUM ${bossId}`);
  }
  const cosmeticUnlocks = [...skinSource.matchAll(/unlockAchievementId:\s*'([^']+)'/g)].map(match => match[1]);
  for (const achievementId of cosmeticUnlocks) {
    assert.ok(achievementIds.has(achievementId), `Nakładka odwołuje się do nieistniejącego osiągnięcia ${achievementId}`);
  }
});

test('autorskie zadania wskazują istniejące potwory o zgodnych nazwach i kompletnych statystykach', () => {
  const mobById = new Map(proto.records.map(mob => [mob.id, mob]));
  const questFiles = [
    { path: '../src/game/storyQuests.ts', content: readFileSync(fileURLToPath(new URL('../src/game/storyQuests.ts', import.meta.url)), 'utf8') },
    { path: '../src/game/sideQuests.ts', content: readFileSync(fileURLToPath(new URL('../src/game/sideQuests.ts', import.meta.url)), 'utf8') }
  ];
  let checked = 0;
  for (const file of questFiles) {
    const targetPattern = /targetMobId:\s*(\d+),\s*targetMobName:\s*'([^']+)'/g;
    for (const match of file.content.matchAll(targetPattern)) {
      const id = Number(match[1]);
      const name = match[2];
      const mob = mobById.get(id);
      assert.ok(mob, `${file.path}: brak mob_proto dla celu VNUM ${id}`);
      assert.equal(mob.type, 'MONSTER', `${file.path}: cel zadania VNUM ${id} nie jest potworem`);
      assert.equal(mob.name, name, `${file.path}: nazwa celu VNUM ${id} nie zgadza się z mob_proto`);
      for (const field of ['hp', 'damageMin', 'damageMax', 'defense', 'exp', 'goldMin', 'goldMax']) {
        assert.ok(Number.isSafeInteger(mob[field]) && mob[field] >= 0,
          `${file.path}: niekompletne ${field} dla celu VNUM ${id}`);
      }
      checked++;
    }
  }
  assert.ok(checked >= 25, `Oczekiwano co najmniej 25 powiązanych celów zadań, znaleziono ${checked}`);
});

test('statystyki walki mob_proto są liczbami całkowitymi i mają poprawne zakresy', () => {
  const nonNegativeFields = ['hp', 'damageMin', 'damageMax', 'defense', 'exp', 'goldMin', 'goldMax'];
  for (const mob of proto.records) {
    for (const field of nonNegativeFields) {
      const value = mob[field];
      assert.ok(value === null || (Number.isSafeInteger(value) && value >= 0),
        `Nieprawidłowe ${field} mob VNUM ${mob.id}: ${value}`);
    }
    if (mob.damageMin !== null && mob.damageMax !== null) {
      assert.ok(mob.damageMin <= mob.damageMax, `damageMin > damageMax mob VNUM ${mob.id}`);
    }
    if (mob.goldMin !== null && mob.goldMax !== null) {
      assert.ok(mob.goldMin <= mob.goldMax, `goldMin > goldMax mob VNUM ${mob.id}`);
    }
  }
});

test('mob_proto zawiera bezpieczne wartości regeneracji HP dla symulacji walki', () => {
  for (const mob of proto.records) {
    assert.ok(Number.isSafeInteger(mob.regenCycle) && mob.regenCycle >= 0, `Nieprawidłowy regenCycle mob VNUM ${mob.id}`);
    assert.ok(Number.isSafeInteger(mob.regenPercent) && mob.regenPercent >= 0 && mob.regenPercent <= 100, `Nieprawidłowy regenPercent mob VNUM ${mob.id}`);
  }
});

test('wszyscy bossowie mają kompletne, poprawne statystyki walki i nagród', () => {
  for (const boss of bosses) {
    for (const field of ['hp', 'attack_min', 'attack_max', 'defense', 'exp', 'yang']) {
      assert.ok(Number.isSafeInteger(boss[field]) && boss[field] >= 0,
        `Nieprawidłowe ${field} bossa VNUM ${boss.id}: ${boss[field]}`);
    }
    assert.ok(boss.hp > 0, `Boss VNUM ${boss.id} ma nieprawidłowe HP`);
    assert.ok(boss.attack_min <= boss.attack_max, `Nieprawidłowy zakres ataku bossa VNUM ${boss.id}`);
  }
});

test('nagroda Yang każdego bossa jest dokładnym środkiem źródłowego zakresu mob_proto', () => {
  const mobById = new Map(proto.records.map(mob => [String(mob.id), mob]));
  for (const boss of bosses) {
    const mob = mobById.get(String(boss.id));
    assert.ok(mob, `Brak źródłowego mob_proto dla bossa VNUM ${boss.id}`);
    assert.ok(Number.isSafeInteger(mob.goldMin) && Number.isSafeInteger(mob.goldMax),
      `Brak kompletnego źródłowego zakresu Yang dla bossa VNUM ${boss.id}`);
    assert.equal(boss.yang, Math.floor((mob.goldMin + mob.goldMax) / 2),
      `Nagroda Yang bossa VNUM ${boss.id} odbiega od środka zakresu mob_proto`);
  }
});

test('wszystkie bossy mają unikalny VNUM istniejący w mob_proto i jawne bonusy', () => {
  const mobIds = new Set(proto.records.map(mob => String(mob.id)));
  const seen = new Set();
  assert.equal(bosses.length, 626);
  for (const boss of bosses) {
    assert.ok(mobIds.has(String(boss.id)), `Brak mob_proto dla bossa VNUM ${boss.id}`);
    assert.ok(!seen.has(String(boss.id)), `Powielony boss VNUM ${boss.id}`);
    seen.add(String(boss.id));
    assert.ok(raceBonuses.has(boss.raceBonus), `Nieznany bonus rasowy bossa ${boss.id}`);
    assert.ok(elements.has(boss.element), `Nieznany żywioł bossa ${boss.id}`);
  }
});


test('drop Berana-Setaou jest kompletny, zgodny z item_proto i ograniczony poziomem 90', () => {
  const dropTables = readJson('../public/data/drop_tables.json');
  const dropLimits = readJson('../public/data/drop_level_limits.json');
  const protoItems = readJson('../public/data/proto_items.json');
  const beranGroups = dropTables.records.filter(row => row.mobId === 2493);
  assert.equal(beranGroups.length, 2, 'Beran powinien mieć jedną grupę drop i jedną limit');
  const normal = beranGroups.find(row => row.type === 'drop');
  const limited = beranGroups.find(row => row.type === 'limit');
  assert.ok(normal, 'Brak zwykłej grupy drop Berana');
  assert.ok(limited, 'Brak grupy limit Berana');
  assert.equal(normal.entries.length, 23);
  assert.equal(limited.entries.length, 13);
  assert.equal(dropLimits.records.find(row => row.mobId === 2493)?.levelLimit, 90,
    'Grupa limit Berana musi wymagać poziomu 90');
  const itemById = new Map(protoItems.records.map(item => [item.id, item]));
  for (const group of beranGroups) {
    for (const entry of group.entries) {
      const item = itemById.get(entry.itemVnum);
      assert.ok(item, `Brak item_proto dla dropu Berana VNUM ${entry.itemVnum}`);
      assert.equal(item.name, entry.itemName,
        `Nazwa dropu Berana VNUM ${entry.itemVnum} nie zgadza się z item_proto`);
      assert.ok(Number.isSafeInteger(entry.quantity) && entry.quantity > 0,
        `Nieprawidłowa ilość dropu Berana VNUM ${entry.itemVnum}`);
      assert.ok(Number.isFinite(entry.chanceRaw) && entry.chanceRaw > 0,
        `Nieprawidłowa szansa dropu Berana VNUM ${entry.itemVnum}`);
    }
  }
  assert.equal(normal.entries.filter(entry => entry.itemVnum === 30190).length, 2,
    'Dwa niezależne wpisy Krwistego Kamienia muszą pozostać osobnymi rollami');
});


test('wszystkie zaimportowane dropy bossów mają dokładne rekordy item_proto', () => {
  const dropTables = readJson('../public/data/drop_tables.json');
  const protoItems = readJson('../public/data/proto_items.json');
  const dropLimits = readJson('../public/data/drop_level_limits.json');
  const bossIds = new Set(bosses.map(boss => Number(boss.id)));
  const itemById = new Map(protoItems.records.map(item => [item.id, item]));
  const bossGroups = dropTables.records.filter(row =>
    bossIds.has(row.mobId) && ['drop', 'kill', 'limit'].includes(row.type));
  assert.ok(bossGroups.length > 0, 'Brak zaimportowanych grup dropu bossów');
  let checkedEntries = 0;
  for (const group of bossGroups) {
    if (group.type === 'limit') {
      const levelLimit = dropLimits.records.find(row => row.mobId === group.mobId)?.levelLimit;
      assert.ok(Number.isSafeInteger(levelLimit) && levelLimit >= 0,
        `Brak źródłowego progu poziomowego dla grupy limit bossa VNUM ${group.mobId}`);
    }
    if (group.type === 'kill') {
      assert.ok(Number.isSafeInteger(group.killDrop) && group.killDrop > 0,
        `Nieprawidłowy killDrop bossa VNUM ${group.mobId}`);
    }
    for (const entry of group.entries) {
      const item = itemById.get(entry.itemVnum);
      assert.ok(item, `Brak item_proto dla dropu bossa VNUM ${group.mobId}, item ${entry.itemVnum}`);
      assert.equal(item.name, entry.itemName,
        `Niezgodna nazwa dropu bossa VNUM ${group.mobId}, item ${entry.itemVnum}`);
      checkedEntries++;
    }
  }
  assert.equal(checkedEntries, 942, 'Zmieniła się liczba wpisów w audytowanym zestawie dropów bossów');
});
