// Fastest nested JSON flattener to dotted CSV.
//
// One JSON.parse, one recursive walk per row. Each row flattens into a
// flat [columnId, cell, columnId, cell, ...] array with cells already
// in their final CSV form (quoted only when a comma, quote, LF or CR
// is present). A null-prototype dictionary maps each column name to a
// small integer id on first sight -- null-prototype so keys like
// __proto__ and constructor are ordinary entries, integer ids so the
// emit pass never hashes a column name again. After the walk the
// names sort with JavaScript's default string order (UTF-16 code
// units) into a permutation from id to header position, and each row
// is emitted by scattering its cells through that permutation into a
// pre-sized holey array (join renders holes as empty cells, so no
// fill pass) and joining. Output is written in ~64 KiB pieces so no
// single giant string is built. Benchmarked sliced by input shape
// (deep, wide-sparse, quoting-heavy, missing/null, arrays, dense)
// against per-row-map and string-keyed variants; this form won or
// tied every slice and the practice example.
//
// Cell forms: strings as decoded text; numbers and booleans via
// String(), which matches JSON.stringify for every finite number;
// arrays via compact JSON.stringify, never flattened; null and
// missing fields are empty cells (null still names its column);
// empty objects name no column. A dotted key and the same nested
// path name the same column, since names are joined with '.' as-is.

import fs from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const fileName = fs.readdirSync(inDir)[0];
const rows = JSON.parse(fs.readFileSync(inDir + '/' + fileName, 'utf8'));

const needsQuote = /[",\r\n]/;

function quote(text) {
  if (!needsQuote.test(text)) return text;
  if (text.indexOf('"') === -1) return '"' + text + '"';
  return '"' + text.replaceAll('"', '""') + '"';
}

const seen = Object.create(null);
const columnNames = [];
const flatRows = new Array(rows.length);

function columnId(column) {
  let id = seen[column];
  if (id === undefined) {
    id = columnNames.length;
    seen[column] = id;
    columnNames.push(column);
  }
  return id;
}

function walk(obj, prefix, pairs) {
  for (const key in obj) {
    const value = obj[key];
    const column = prefix + key;
    if (value !== null && typeof value === 'object') {
      if (Array.isArray(value)) {
        pairs.push(columnId(column), quote(JSON.stringify(value)));
      } else {
        walk(value, column + '.', pairs);
      }
    } else {
      let cell;
      if (value === null) cell = '';
      else if (typeof value === 'string') cell = quote(value);
      else cell = String(value);
      pairs.push(columnId(column), cell);
    }
  }
}

for (let r = 0; r < rows.length; r++) {
  const pairs = [];
  walk(rows[r], '', pairs);
  flatRows[r] = pairs;
}

const sortedNames = columnNames.slice().sort();
const permutation = new Array(columnNames.length);
const headerCells = new Array(columnNames.length);
for (let pos = 0; pos < sortedNames.length; pos++) {
  permutation[seen[sortedNames[pos]]] = pos;
  headerCells[pos] = quote(sortedNames[pos]);
}
const width = columnNames.length;

const outName = fileName.endsWith('.in')
  ? fileName.slice(0, -3) + '.out'
  : fileName + '.out';
const fd = fs.openSync(outDir + '/' + outName, 'w');

let buffer = headerCells.join(',') + '\n';
for (let r = 0; r < flatRows.length; r++) {
  const pairs = flatRows[r];
  const cells = new Array(width);
  for (let i = 0; i < pairs.length; i += 2) {
    cells[permutation[pairs[i]]] = pairs[i + 1];
  }
  buffer += cells.join(',') + '\n';
  if (buffer.length >= 65536) {
    fs.writeSync(fd, buffer);
    buffer = '';
  }
}
if (buffer.length > 0) fs.writeSync(fd, buffer);
fs.closeSync(fd);
