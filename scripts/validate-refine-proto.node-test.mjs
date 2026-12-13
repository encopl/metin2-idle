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
