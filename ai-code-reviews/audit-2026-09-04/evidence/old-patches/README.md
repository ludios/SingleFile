# Evidence for old-patches-status.md

Produced on 2026-09-04/05 against a `git worktree` of single-file-core v1.5.121 with patches 0001, 0002, 0004 and the rebased 0003 applied, and against `src/lib/yabson/yabson.js` with 0005 applied.

- `tests-baseline.txt`, `tests-after-0001-0002-0004.txt`, `tests-after-all-four.txt`: the 14 core deno test suites (from `package.json` "test") before and after the patches. All pass.
- `harness-gen.js`: deterministic synthetic page generator (seeded).
- `harness-html.js`: byte identity and timing for html-serializer and html-minifier; outputs in `out-html-*.txt`.
- `harness-css.js`: same for css-rules-minifier; `out-css.txt`.
- `harness-helper.js`: same for helper.js preProcessDoc/postProcessDoc; `out-helper-*.txt`.
- `harness-yabson.js`: same for yabson serialize/append and round trips; `out-yabson*.txt`.
- `exp-*.js`: small side experiments made while checking the patches (closest() cost, CSS profiling phases, CDATA and SVG handling, plain-array serialization cost).

The `CORE` and `PATCHED` constants at the top of each harness point at the scratch paths used during the audit; edit them before re-running. Timings are jsdom under deno on the audit machine and are only meaningful as before/after ratios.
