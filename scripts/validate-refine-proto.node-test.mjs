import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const validator = resolve('scripts/validate-refine-proto.mjs');

test('raportuje brakujące receptury, osierocone sety i brakujące materiały', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'metin2-refine-audit-'));
  try {
    const table = join(dir, 'refine_table.txt');
    const proto = join(dir, 'proto_items.json');
    await writeFile(table, [
      '10 30053 1 0 0 0 0 0 0 0 0 600 0 0 95',
      '99 99999 1 0 0 0 0 0 0 0 0 900 0 0 80'
    ].join('\n'));
    await writeFile(proto, JSON.stringify({ records: [
      { id: 100, refineSet: 10 },
      { id: '30053~30055', refineSet: 20 }
    ] }));
    const run = spawnSync(process.execPath, [validator, table, proto], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.deepEqual(report.compatibility.missingRecipeSets, [20]);
    assert.deepEqual(report.compatibility.orphanRecipeSets, [99]);
    assert.deepEqual(report.compatibility.missingMaterials, [99999]);
    assert.equal(report.compatible, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('oznacza duplikaty i błędne linie bez zmiany plików wejściowych', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'metin2-refine-audit-invalid-'));
  try {
    const table = join(dir, 'refine_table.txt');
    const proto = join(dir, 'proto_items.json');
    await writeFile(table, [
      '10 30053 1 0 0 0 0 0 0 0 0 600 0 0 95',
      '10 30053 1 0 0 0 0 0 0 0 0 600 0 0 95',
      'broken row'
    ].join('\n'));
    await writeFile(proto, JSON.stringify({ records: [{ id: 30053, refineSet: 10 }] }));
    const run = spawnSync(process.execPath, [validator, table, proto], { encoding: 'utf8' });
    assert.equal(run.status, 2);
    const report = JSON.parse(run.stdout);
    assert.deepEqual(report.compatibility.duplicateSets, [10]);
    assert.deepEqual(report.compatibility.invalidLines, [3]);
    assert.equal((await readFile(table, 'utf8')).includes('broken row'), true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});


test('nie uznaje osieroconych receptur za zgodne źródło', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'metin2-refine-orphan-'));
  try {
    const table = join(dir, 'refine_table.txt');
    const proto = join(dir, 'proto_items.json');
    await writeFile(table, [
      '10 30053 1 0 0 0 0 0 0 0 0 600 0 0 95',
      '99 30053 1 0 0 0 0 0 0 0 0 900 0 0 80'
    ].join('\n'));
    await writeFile(proto, JSON.stringify({ records: [
      { id: 100, refineSet: 10 },
      { id: 30053, refineSet: 0 }
    ] }));
    const run = spawnSync(process.execPath, [validator, table, proto], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.deepEqual(report.compatibility.missingRecipeSets, []);
    assert.deepEqual(report.compatibility.orphanRecipeSets, [99]);
    assert.deepEqual(report.compatibility.missingMaterials, []);
    assert.equal(report.compatible, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});


test('audytuje wszystkie ścieżki refine w przypiętym item_proto bez zgadywania receptur', async () => {
  const proto = JSON.parse(await readFile(resolve('public/data/proto_items.json'), 'utf8'));
  assert.ok(Array.isArray(proto.records));
  const items = proto.records;
  const byId = new Map(items.map(item => [item.id, item]));
  assert.equal(byId.size, items.length, 'VNUM-y item_proto muszą być unikalne');

  let linked = 0;
  let withRefineSet = 0;
  let linksWithoutSet = 0;
  let setsWithoutLink = 0;
  let selfLinks = 0;
  let validChains = 0;

  for (const item of items) {
    const hasLink = Number.isSafeInteger(item.refine) && item.refine > 0;
    const hasSet = Number.isSafeInteger(item.refineSet) && item.refineSet > 0;
    if (hasLink) linked += 1;
    if (hasSet) withRefineSet += 1;
    if (hasLink && !hasSet) linksWithoutSet += 1;
    if (hasSet && !hasLink) setsWithoutLink += 1;
    if (!hasLink || item.refine === item.id) {
      if (hasLink && item.refine === item.id) selfLinks += 1;
      continue;
    }

    const target = byId.get(item.refine);
    assert.ok(target, `VNUM ${item.id} wskazuje nieistniejący refine VNUM ${item.refine}`);
    assert.equal(target.type, item.type, `VNUM ${item.id} wskazuje przedmiot innego typu`);

    if (!hasSet) continue;
    validChains += 1;
    const visited = new Set([item.id]);
    let cursor = item;
    while (Number.isSafeInteger(cursor.refine) && cursor.refine > 0 && cursor.refine !== cursor.id &&
      Number.isSafeInteger(cursor.refineSet) && cursor.refineSet > 0) {
      assert.ok(!visited.has(cursor.refine), `Cykl refine wykryty od VNUM ${item.id}`);
      visited.add(cursor.refine);
      const next = byId.get(cursor.refine);
      assert.ok(next, `Brak docelowego VNUM ${cursor.refine}`);
      assert.equal(next.type, item.type, `Niezgodny typ w łańcuchu od VNUM ${item.id}`);
      cursor = next;
    }
  }

  assert.equal(items.length, 5743);
  assert.equal(linked, 2724);
  assert.equal(withRefineSet, 2652);
  assert.equal(linksWithoutSet, 73);
  assert.equal(setsWithoutLink, 1);
  assert.equal(selfLinks, 41);
  assert.equal(validChains, 2651);
});
