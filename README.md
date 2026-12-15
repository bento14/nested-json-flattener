# Nested JSON Flattener to Dotted CSV

![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/bento14/nested-json-flattener/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/bento14/nested-json-flattener/reward.svg)

Entry for the make.fun bounty
[Fastest Nested JSON Flattener to Dotted CSV](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce):
flatten a JSON array of objects into one deterministic CSV table,
nested plain objects becoming dotted column names, as fast as
possible under Node.js 22 with the standard library only.

## How it works

`main.ts` is a one-line shim importing `main.mjs`, where the program
lives. Each run reads the single file in `/input` (`<id>.in`) and
writes `/output/<id>.out`; `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`
override those directories for local testing.

- One `JSON.parse`, then one recursive walk per row.
- Each row flattens into a flat `[columnId, cell, ...]` array with
  cells already in final CSV form. A null-prototype dictionary maps
  each column name to a small integer id on first sight, so keys
  like `__proto__` and `constructor` are ordinary entries and the
  emit pass never hashes a column name again.
- Column names sort with JavaScript's default string order (UTF-16
  code units) into a permutation from id to header position. Each
  row scatters its cells through that permutation into a pre-sized
  holey array — `join` renders holes as empty cells, so there is no
  fill pass — and joins with commas.
- Output is written in ~64 KiB pieces; no single giant string.
- Cells: strings as decoded text; numbers and booleans via
  `String()` (identical to `JSON.stringify` for finite numbers);
  arrays as compact `JSON.stringify`, never flattened; `null` and
  missing fields are empty cells (`null` still names its column);
  empty objects name no column. A dotted key and the same nested
  path name the same column.
- Quoting only where needed: a field is double-quoted exactly when
  it holds a comma, double quote, LF or CR, with inner quotes
  doubled. Every line, header included, ends with one LF.

Variants (per-row maps, string-keyed pairs, `Object.keys` vs
`for-in`, integer column ids) were benchmarked sliced by input
shape — deep nesting, wide-sparse, quoting-heavy, missing/null,
arrays, dense log-like — plus the public practice example; the
shipped form won or tied every slice. All five public examples
match byte for byte.

## Usage

```sh
node main.ts   # reads /input/<id>.in, writes /output/<id>.out
```

## License

MIT — see [LICENSE](LICENSE).
