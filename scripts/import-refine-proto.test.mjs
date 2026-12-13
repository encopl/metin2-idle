import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const importer = resolve('scripts/import-refine-proto.mjs');

test('importuje 15-kolumnowy locale/common/refine_table.txt', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'metin2-refine-'));
  try {
    const input = join(dir, 'refine_table.txt');
    const output = join(dir, 'refine_recipes.json');
    await writeFile(input, [
      '# id vnum0 count0 ... cost src_vnum result_vnum prob',
      '10 30053 1 0 0 0 0 0 0 0 0 600 0 0 95',
      '11 30073 2 27799 1 0 0 0 0 0 0 1200 0 0 80',
      ''
    ].join('\\n'));
    const run = spawnSync(process.execPath, [importer, input, output], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const parsed = JSON.parse(await readFile(output, 'utf8'));
    assert.equal(parsed.status, 'imported_unverified_gameplay');
    assert.equal(parsed.source.format, 'locale/common/refine_table.txt (15 columns)');
    assert.deepEqual(parsed.records, [
      { refineSet: 10, successChance: 95, yangCost: 600, materials: [{ vnum: 30053, quantity: 1 }] },
      { refineSet: 11, successChance: 80, yangCost: 1200, materials: [{ vnum: 30073, quantity: 2 }, { vnum: 27799, quantity: 1 }] }
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('odrzuca niekompletną parę VNUM/count bez zapisu częściowego', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'metin2-refine-invalid-'));
  try {
    const input = join(dir, 'refine_table.txt');
    const output = join(dir, 'refine_recipes.json');
    await writeFile(input, '10 30053 0 0 0 0 0 0 0 0 0 600 0 0 95\\n');
    const run = spawnSync(process.execPath, [importer, input, output], { encoding: 'utf8' });
    assert.notEqual(run.status, 0);
    await assert.rejects(readFile(output, 'utf8'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
