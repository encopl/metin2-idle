#!/usr/bin/env node
/**
 * Normalizuje eksport JSON tabeli SQL refine_proto do public/data/refine_recipes.json.
 * Użycie: node scripts/import-refine-proto.mjs ./refine_proto.json
 */
import { readFile, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

const inputPath = process.argv[2];
const outputPath = process.argv[3] ?? 'public/data/refine_recipes.json';
if (!inputPath) {
  process.stderr.write('Użycie: node scripts/import-refine-proto.mjs <wejściowy-json> [plik-wyjściowy]\n');
  process.exit(2);
}

const hasNumericValue = value => value !== null && value !== undefined && value !== '';
const positiveInt = value => hasNumericValue(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
const nonNegativeInt = value => hasNumericValue(value) && Number.isSafeInteger(Number(value)) && Number(value) >= 0;
const parsed = JSON.parse(await readFile(resolve(inputPath), 'utf8'));
const rows = Array.isArray(parsed) ? parsed : parsed?.records;
if (!Array.isArray(rows)) throw new Error('Plik wejściowy musi być tablicą rekordów lub obiektem { records: [...] }.');

const records = [];
const rejected = [];
const seen = new Set();
rows.forEach((row, index) => {
  if (!row || typeof row !== 'object') { rejected.push(index); return; }
  const id = row.id ?? row.refineSet;
  const prob = row.prob ?? row.successChance;
  const cost = row.cost ?? row.yangCost;
  if (!positiveInt(id) || !nonNegativeInt(prob) || Number(prob) > 100 || !nonNegativeInt(cost)) { rejected.push(index); return; }

  const materials = [];
  if (Array.isArray(row.materials)) {
    for (const material of row.materials) {
      const vnum = material?.vnum;
      const count = material?.count ?? material?.quantity;
      if (!positiveInt(vnum) || !positiveInt(count)) { rejected.push(index); return; }
      materials.push({ vnum: Number(vnum), quantity: Number(count) });
    }
  } else {
    if (!nonNegativeInt(row.material_count) || Number(row.material_count) > 5) { rejected.push(index); return; }
    for (let i = 0; i < Number(row.material_count); i += 1) {
      const vnum = row['vnum' + i];
      const count = row['count' + i];
      if (!positiveInt(vnum) || !positiveInt(count)) { rejected.push(index); return; }
      materials.push({ vnum: Number(vnum), quantity: Number(count) });
    }
  }
  if (materials.length > 5) { rejected.push(index); return; }
  if (seen.has(Number(id))) { rejected.push(index); return; }
  seen.add(Number(id));
  records.push({ refineSet: Number(id), successChance: Number(prob), yangCost: Number(cost), materials });
});

if (rejected.length) {
  process.stderr.write('Import przerwany. Niepoprawne lub zduplikowane rekordy (indeksy od 0): ' + rejected.join(', ') + '\n');
  process.exit(1);
}

const output = {
  source: { format: 'SQL refine_proto JSON export', file: basename(inputPath) },
  status: records.length ? 'imported_unverified_gameplay' : 'empty',
  records,
  note: 'Polityka niepowodzenia standardowego DoRefine TMP4 jest określona w kodzie serwera; warianty ze zwojami są osobne.'
};
await writeFile(resolve(outputPath), JSON.stringify(output, null, 2) + '\n', 'utf8');
process.stdout.write('Zapisano ' + records.length + ' receptur do ' + outputPath + '\n');
