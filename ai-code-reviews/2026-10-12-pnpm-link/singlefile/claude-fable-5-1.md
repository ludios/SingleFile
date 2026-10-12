The rollup refactor itself checks out. I rebuilt with the old config (terser removed) and with the new table, and the outputs are byte-identical. They also match the `lib/` in the working tree. The three patches were ported to `prime` faithfully: compared with "v1.6.28 + patches", `prime` differs only by the upstream d535283/b910278 changes, with the conflict resolved correctly. The functions core inlines into saved pages with `toString()` (`fixInvalidNesting`, the compression bootstrap, the infobar functions) still parse from unminified source.

The real problems are in the CI/publish workflows and in reproducibility, which the range didn't touch.

```json
[
  {
    "file": ".github/workflows/ci.yml",
    "line": 22,
    "summary": "CI still uses npm (`cache: npm`, `npm ci`), but package-lock.json was deleted, the dependency is now the npm-unsupported `link:../single-file-core`, pnpm is never set up, and the CI checkout has no ../single-file-core.",
    "failure_scenario": "Every push or PR to master: setup-node fails with 'Dependencies lock file is not found' (cache: npm needs package-lock.json). Even without that, `npm ci` fails with no lockfile or EUNSUPPORTEDPROTOCOL for `link:`, and `./build-extension.sh` (pnpm install, then rollup resolving single-file-core) can't run because neither pnpm nor the sibling checkout exists. CI goes red for every change."
  },
  {
    "file": ".github/workflows/publish.yml",
    "line": 32,
    "summary": "The publish workflow has the same breakage (cache: npm, no pnpm, no ../single-file-core). Its AMO approval_notes (line 125) still say 'the script runs npm ci and rollup' and promise byte-identical rebuilds, but the uploaded source zip no longer contains or pins single-file-core.",
    "failure_scenario": "Creating a release: the job fails at setup-node or build, so nothing is attached or submitted. If it were made to build, AMO reviewers would get singlefile-extension-source.zip with package.json pointing at `link:../single-file-core` and no core sources, could not reproduce lib/, and could reject the listing."
  },
  {
    "file": "package.json",
    "line": 13,
    "summary": "The extension now builds from capture-engine changes that exist only as local commits on `prime` in ../single-file-core, whose only remote is upstream gildas-lormeau (no `prime` branch). Deleting patches/ removed the only pushed copy from the current tree.",
    "failure_scenario": "Fresh clone, a second machine, CI, or another contributor: there is nowhere to fetch `prime`, so the extension can't be built at all. README-BUILD.md says to check out branch `prime` but names no repository. If the local ../single-file-core is lost or reset, the three patches survive only in SingleFile history before fe0443c9."
  },
  {
    "file": "pnpm-lock.yaml",
    "line": 13,
    "summary": "The `link:` dependency is unpinned: the lockfile records only the path, and nothing checks the branch, commit, or clean state of ../single-file-core, so `--frozen-lockfile` no longer makes the build reproducible.",
    "failure_scenario": "../single-file-core has `main` checked out, or has uncommitted experiments. `./build-extension.sh` succeeds and silently packages a lib/ without the prime patches, or with the experimental code, into singlefile-extension-firefox.zip. The old setup pinned 1.6.28 with an integrity hash plus checked-in patches."
  },
  {
    "file": "build-extension.sh",
    "line": 8,
    "summary": "build-extension.sh has no `set -e`. Now that lib/ is not committed, a failed `pnpm install` or rollup run is ignored and the script goes on to package whatever lib/ exists.",
    "failure_scenario": "Fresh clone with ../single-file-core missing or broken: rollup fails with 'Could not resolve entry module single-file-core/single-file.js', `cp -R lib` (line 24) fails, and singlefile-extension-firefox.zip is still produced without lib/, an extension that can't load. With an old lib/ present, stale bundles are shipped silently. Before this change, committed lib/ masked this."
  },
  {
    "file": "tools/mcp-server/start.sh",
    "line": 5,
    "summary": "The pnpm migration missed tools/mcp-server/start.sh, which still runs `npm install`.",
    "failure_scenario": "On this machine npm is a stub, so `./start.sh` (and `npm start` in tools/mcp-server) fails to install @modelcontextprotocol/sdk, express, etc., and `node server.js` then crashes on the missing modules."
  },
  {
    "file": "README-BUILD.md",
    "line": 13,
    "summary": "'Difference with the published package … Everything else is byte-identical' is no longer true or checkable: the build depends on an unpinned sibling checkout that isn't in the source package.",
    "failure_scenario": "Someone following README-BUILD.md from the source zip (or AMO review) can't produce lib/ at all, let alone byte-identical bundles, and the README doesn't say where to get single-file-core `prime`."
  },
  {
    "file": ".github/workflows/ci.yml",
    "line": 38,
    "summary": "The 'Check the committed build output' step (`git diff --exit-code`, with the comment 'the checked-in files in lib/ must be exactly what the sources produce') is now vacuous because /lib/ is gitignored. The ASCII-check comment (line 42) still blames terser, which is gone.",
    "failure_scenario": "Once CI is fixed, this step always passes for lib/ and checks nothing, and the stale comments mislead whoever maintains the workflow. It should be removed or reworded."
  },
  {
    "file": "rollup.config.js",
    "line": 17,
    "summary": "The explanation of why lib/single-file-zip.min.js must stay pure ASCII (it is inlined into windows-1252 self-extracting pages) was deleted from the rollup config, and the only remaining guard is the CI step, which currently can't run.",
    "failure_scenario": "A later upstream merge or edit adds a minifier or transform back for this bundle. Non-ASCII bytes come back, the CP437 table in self-extracting pages shifts, and legacy entry names are mangled. Nothing local catches it and CI is broken."
  },
  {
    "file": "rollup.config.js",
    "line": 6,
    "summary": "Conventions (AGENTS.md: 'This repository is a fork of upstream SingleFile, and changes should stay upstreamable'): upstream's 180-line rollup.config.js was rewritten as a custom table instead of just dropping the terser plugin entries.",
    "failure_scenario": "Every upstream change to rollup.config.js (a new bundle, option, or plugin) now conflicts with the table and has to be re-applied by hand. The commit message itself says 'fewer lines, more merge work'. Removing the `terser()` calls in place would have kept the upstream shape."
  },
  {
    "file": "rollup.config.js",
    "line": 28,
    "summary": "Efficiency: the bundles are now unminified and keep comments, so the scripts injected into every frame at document_start are about 2.5x larger, and the 1.6 MB lib/single-file.js is passed through tabs.executeScript({code}) on each save.",
    "failure_scenario": "Per frame (all_frames, including the MAIN-world hooks): polyfill 8K→20K, single-file-frames 32K→95K, hooks-frames 18K→35K. Top frame: bootstrap 36K→105K. single-file.js grew 950K→1.6MB, and scripts.js keeps the concatenation as a string in the background page for its lifetime. Pages with many iframes parse roughly 90K more per frame. A comment-stripping, non-mangling pass would recover much of this without minifying."
  },
  {
    "file": "build-extension.sh",
    "line": 1,
    "summary": "Conventions (AGENTS.md: 'Files with any LLM-authored code … begin with a comment like `// Model-output: <model name>` …; keep existing lines'): build-extension.sh gained LLM-authored lines (the `rm -f singlefile-extension-source.zip` step, the pnpm install line) without a Model-output header, and build.sh's existing `# Model-output: Claude Opus 5.5` line was deleted.",
    "failure_scenario": "The AI-authorship tracking the repo requires no longer covers build-extension.sh, and the provenance line in build.sh is lost."
  },
  {
    "file": "AGENTS.md",
    "line": 98,
    "summary": "Altitude: core's test setup works around the happy-dom pin with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false` (documented in two AGENTS.md files), instead of fixing the pin. That flag also downgrades every direct dependency to its range minimum (eslint 10.9.1, @eslint/js 9.39.5).",
    "failure_scenario": "Anyone running a plain `pnpm install` in ../single-file-core gets happy-dom 20.14.6 and 68 suites fail to load. The workaround also silently changes the lint toolchain versions. Pinning `\"happy-dom\": \"20.14.5\"` on prime, or `pnpm import` from core's existing package-lock.json (which already pins 20.14.5), fixes the cause."
  },
  {
    "file": "rollup.config.js",
    "line": 31,
    "summary": "`context: \"this\"` now applies to all 19 bundles instead of the three zip/archive bundles that needed it, which silences rollup's THIS_IS_UNDEFINED warning everywhere.",
    "failure_scenario": "A future content-script or src module that uses top-level `this` builds without a warning, while at runtime `this` is still undefined inside the strict-mode iife/umd wrapper. A bug rollup used to flag at build time now only shows up in the browser."
  }
]
```
