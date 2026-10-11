# Status of the five earlier patches (ai-code-reviews/0001..0005)

The earlier review targeted single-file-core 1.5.84 and SingleFile 1.2.4. The extension now pins single-file-core **1.5.121**. Everything below was re-run against a `git worktree` of core v1.5.121 and the current `src/lib/yabson/yabson.js`. Harness scripts and raw outputs are in [evidence/old-patches/](evidence/old-patches/).

## Summary

| Patch | Target file | Applies to current code | Tests (14 core suites) | Output identical | Measured speedup | Verdict |
|---|---|---|---|---|---|---|
| 0001 html-serializer | CORE/modules/html-serializer.js | yes, clean | pass | yes, 196k-node page, both compressHTML modes | 722 ms to 394 ms (1.8x) uncompressed; 793 to 495 ms (1.6x) compressed | still valid, land it |
| 0002 html-minifier | CORE/modules/html-minifier.js | yes, clean | pass | yes | 1435 ms to 941 ms (1.5x) | still valid, land it |
| 0003 helper (closest() and linked-list walks) | CORE/core/helper.js | **no**, conflicts at markInvalidNesting; rebased version in [patches/](patches/0003-helper-ancestor-context-and-linked-list-walks-v1.5.121.patch) applies clean | pass with the rebase | yes: outerHTML, shadow HTML, returned info, marked elements (25,911) and nesting track ids all identical on a 22.5k-element page | preProcessDoc 19.2 s to 14.8 s in jsdom (1.3x; jsdom's getComputedStyle dominates, browser gain is mostly the removed closest() calls) | still valid after rebase |
| 0004 css-rules-minifier (matchProperty memo) | CORE/modules/css-rules-minifier.js | yes, clean | pass | yes, identical output and stats, deterministic across runs | 28.5 s to 7.4 s (3.9x) on 5,000 elements / 1,500 rules / 6,900 declarations | still valid, largest win of the five, land it |
| 0005 yabson linear serialize/append | EXT/src/lib/yabson/yabson.js | yes, clean | n/a (no tests) | yes, 16/64/128 MB payloads, strings and bytes, round-trips, 23 edge-case values across four chunk sizes | 64 MB string 477 to 213 ms (2.2x); 128 MB string 1830 to 352 ms (5.2x); 128 MB bytes 1401 to 245 ms (5.7x) | still valid, land it |

All five keep upstream style so they can go to gildas-lormeau/single-file-core as PRs. For local persistence across `npm ci` the build uses node_modules, so a `patch-package` step (or a pinned fork) is needed; editing a sibling checkout only affects `rollup.config.dev.js` builds.

## Rebase notes for 0003

`markInvalidNesting` changed between 1.5.84 and 1.5.121: `addTrackIds` gained a nested BODY/HEAD/HTML guard (core commit 098f195) and `getResourcesInfo`'s canvas branch was rewritten (b19363c). The rebased patch keeps both verbatim and only rewrites the children loops and the `closest()` calls. The diff is in the patch header.

## What the patches do not fix

The patches are pure performance changes that preserve output byte for byte. Byte-identity also preserves the serializer's existing correctness bugs, which this audit and the astra review both found (see [sections/core-html.md](sections/core-html.md)): the blind `</` and `/>` rewriting inside retained scripts, SVG `style`/`script` content treated as HTML raw text, the lost leading newline in `pre`/`textarea`, `hidden=until-found` flattened to `hidden`, Unicode trimming of class names, and recursion depth. Land the performance patches, then fix those separately with the fidelity tests described in the report.

Patch 0005 only makes the **writer** linear. Two further yabson costs were measured during the re-run and are reported as their own findings in [sections/ext-transfer.md](sections/ext-transfer.md):

- object-reference tracking is quadratic in the number of referenced objects (indexOf over a growing array): 2,500 resources 240 ms, 10,000 resources 1.8 s, 20,000 resources 6.5 s;
- a plain `Array` of byte values (what the extension produces with `Array.from(uint8)`) serializes about 500x slower and 2x larger than the same bytes as a `Uint8Array`: 1 MB takes 2.6 s and 2 MB of output versus 5 ms and 1 MB.

The parser side (the background script decoding chunked messages) still accumulates quadratically as well; the astra review measured about 192 MiB of counted copies for a 32 MiB payload (F33).

## Reproducing

```
# byte identity + timing, original core vs patched worktree
deno run --allow-read --allow-env --allow-sys evidence/old-patches/harness-html.js --what=serializer --nodes=200000
deno run --allow-read --allow-env --allow-sys evidence/old-patches/harness-html.js --what=minifier --nodes=200000
deno run --allow-read --allow-env --allow-sys evidence/old-patches/harness-css.js
deno run --allow-read --allow-env --allow-sys evidence/old-patches/harness-helper.js
deno run --allow-read --allow-env --allow-sys evidence/old-patches/harness-yabson.js
```

The scripts hard-code the two source trees they compared (`CORE` and `PATCHED` constants at the top); point them at a clean core checkout and a patched worktree before running. `npm:jsdom@25` is pulled by deno on first run.
