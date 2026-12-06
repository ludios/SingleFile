Since 2026-10-12, `package.json` depends on `"single-file-core": "link:../single-file-core"` (its `prime` branch, which has no remote), `rollup.config.js` is table-driven with no terser, and `lib/` is gitignored (the user chose that over committing it unminified; per-frame scripts grew ~60 KB to ~150 KB, accepted).

- Upstream merges of `rollup.config.js` must be re-applied to the table by hand.
- `lib/single-file-zip.min.js` stays minified: it is core's vendored zip.js, inlined into self-extracting pages.
- The user deleted upstream's CI and AMO publish workflows in this fork.
