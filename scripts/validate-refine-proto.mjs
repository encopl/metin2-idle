#!/usr/bin/env node
/**
 * Raport zgodności refine_table.txt z item_proto.json.
 * Nie importuje receptur i nigdy nie modyfikuje danych gry.
 * Użycie: node scripts/validate-refine-proto.mjs [refine_table.txt] [proto_items.json]
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const tablePath = resolve(process.argv[2] ?? 'refine_table.txt');
const protoPath = resolve(process.argv[3] ?? 'public/data/proto_items.json');
const tableText = await readFile(tablePath, 'utf8');
const proto = JSON.parse(await readFile(protoPath, 'utf8'));
const items = Array.isArray(proto) ? proto : proto?.records;
if (!Array.isArray(items)) throw new Error('item_proto JSON musi zawierać tablicę records.');

function expandId(value) {
  const match = String(value).match(/^(\d+)(?:~(\d+))?$/);
  if (!match) return [];
  const first = Number(match[1]);
  const last = Number(match[2] ?? match[1]);
  if (last < first || last - first > 10000) return [];
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

const itemVnums = new Set();
const usedRefineSets = new Set();
for (const item of items) {
  for (const id of expandId(item?.id ?? item?.vnum)) itemVnums.add(id);
  const refineSet = Number(item?.refineSet ?? item?.refine_set ?? 0);
  if (Number.isSafeInteger(refineSet) && refineSet > 0) usedRefineSets.add(refineSet);
}

const recipes = [];
const invalidLines = [];
for (const [index, raw] of tableText.split(/\r?\n/).entries()) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  const fields = line.split(/\s+/).map(Number);
  if (fields.length !== 15 || fields.some(value => !Number.isSafeInteger(value) || value < 0)) {
    invalidLines.push(index + 1);
    continue;
  }
  const materials = [];
  let valid = true;
  for (let slot = 0; slot < 5; slot += 1) {
    const vnum = fields[1 + slot * 2];
    const count = fields[2 + slot * 2];
    if ((vnum === 0) !== (count === 0)) valid = false;
    if (vnum > 0 && count > 0) materials.push(vnum);
  }
  if (!fields[0] || fields[14] > 100 || !valid) {
    invalidLines.push(index + 1);
    continue;
  }
  recipes.push({ id: fields[0], materials, line: index + 1 });
}

const recipeIds = recipes.map(row => row.id);
const recipeSet = new Set(recipeIds);
const duplicateSets = [...new Set(recipeIds.filter((id, index) => recipeIds.indexOf(id) !== index))].sort((a, b) => a - b);
const missingRecipeSets = [...usedRefineSets].filter(id => !recipeSet.has(id)).sort((a, b) => a - b);
const orphanRecipeSets = [...recipeSet].filter(id => !usedRefineSets.has(id)).sort((a, b) => a - b);
const missingMaterials = [...new Set(recipes.flatMap(row => row.materials).filter(vnum => !itemVnums.has(vnum)))].sort((a, b) => a - b);

const report = {
  source: { refineTable: tablePath, itemProto: protoPath },
  counts: {
    itemRecords: items.length,
    uniqueItemVnums: itemVnums.size,
    usedRefineSets: usedRefineSets.size,
    recipeRows: recipes.length,
    uniqueRecipeSets: recipeSet.size
  },
  compatibility: {
    missingRecipeSets,
    orphanRecipeSets,
    missingMaterials,
    duplicateSets,
    invalidLines
  },
  compatible: missingRecipeSets.length === 0 && orphanRecipeSets.length === 0 &&
    missingMaterials.length === 0 && duplicateSets.length === 0 && invalidLines.length === 0,
  note: 'Raport porównuje klucze i VNUM-y. Nie potwierdza zgodności wersji serwera ani poprawności kosztów, szans i zasad ulepszania.'
};
process.stdout.write(JSON.stringify(report, null, 2) + '\n');
if (invalidLines.length) process.exitCode = 2;
