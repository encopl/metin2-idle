#!/usr/bin/env node
/**
 * Normalizuje eksport SQL refine_proto (JSON lub locale/common/refine_table.txt) do public/data/refine_recipes.json.
 * Użycie: node scripts/import-refine-proto.mjs ./refine_proto.json|refine_table.txt
 */
import { readFile, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

const inputPath = process.argv[2];
const outputPath = process.argv[3] ?? 'public/data/refine_recipes.json';
if (!inputPath) {
  process.stderr.write('Użycie: node scripts/import-refine-proto.mjs <refine_proto.json|refine_table.txt> [plik-wyjściowy]\n');
  process.exit(2);
}

const hasNumericValue = value => value !== null && value !== undefined && value !== '';
const positiveInt = value => hasNumericValue(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
const nonNegativeInt = value => hasNumericValue(value) && Number.isSafeInteger(Number(value)) && Number(value) >= 0;
const inputText = await readFile(resolve(inputPath), 'utf8');
const isJsonInput = /\.json$/i.test(inputPath);
let rows;
if (isJsonInput) {
  const parsed = JSON.parse(inputText);
  rows = Array.isArray(parsed) ? parsed : parsed?.records;
  if (!Array.isArray(rows)) throw new Error('Plik JSON musi być tablicą rekordów lub obiektem { records: [...] }.');
} else {
  // locale/common/refine_table.txt: id, pięć par vnum/count, cost,
  // src_vnum, result_vnum, prob. Ostatnie dwa VNUM-y są polami klienta
  // i nie są odczytywane przez InitializeRefineTable w TMP4.
  rows = inputText.split(/\r?\n/).map((line, index) => ({ line: line.trim(), index }))
    .filter(row => row.line && !row.line.startsWith('#'))
    .map(({ line, index }) => {
      const fields = line.split(/\s+/).map(Number);
      if (fields.length !== 15 || fields.some(value => !Number.isSafeInteger(value) || value < 0)) {
        throw new Error('Nieprawidłowy refine_table.txt w wierszu ' + (index + 1) + ': oczekiwano 15 nieujemnych liczb całkowitych.');
      }
      const materials = [];
      for (let slot = 0; slot < 5; slot += 1) {
        const vnum = fields[1 + slot * 2];
        const count = fields[2 + slot * 2];
        if (vnum === 0 && count === 0) continue;
        materials.push({ vnum, quantity: count });
      }
      return { id: fields[0], materials, cost: fields[11], prob: fields[14] };
    });
}
if (!Array.isArray(rows)) throw new Error('Nie udało się odczytać rekordów receptur.');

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
  source: { format: isJsonInput ? 'SQL refine_proto JSON export' : 'locale/common/refine_table.txt (15 columns)', file: basename(inputPath) },
  status: records.length ? 'imported_unverified_gameplay' : 'empty',
  records,
  note: 'Polityka niepowodzenia standardowego DoRefine TMP4 jest określona w kodzie serwera; warianty ze zwojami są osobne.'
};
await writeFile(resolve(outputPath), JSON.stringify(output, null, 2) + '\n', 'utf8');
process.stdout.write('Zapisano ' + records.length + ' receptur do ' + outputPath + '\n');
