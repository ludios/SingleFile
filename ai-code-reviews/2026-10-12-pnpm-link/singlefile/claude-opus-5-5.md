```json
[
  {
    "file": ".github/workflows/ci.yml",
    "line": 22,
    "summary": "The diff deletes package-lock.json and moves to pnpm with `link:../single-file-core`, but both workflows still use `cache: npm`, `npm ci` and `npm test`, never install pnpm, and never check out ../single-file-core.",
    "failure_scenario": "On any push or PR, setup-node fails at once with 'Dependencies lock file is not found' because `cache: npm` needs package-lock.json. publish.yml line 32 has the same `cache: npm`, so a published release can no longer build or submit to AMO. Even with the cache fixed, `npm ci` has no lockfile, pnpm is not on the runner, and the single-file-core symlink points at a directory that does not exist in CI."
  },
  {
    "file": "build-extension.sh",
    "line": 10,
    "summary": "build-extension.sh has no `set -e`. Now that lib/ is a gitignored build output, a failed install or rollup build still produces and zips a broken package, and the script exits 0.",
    "failure_scenario": "Reproduced with a fresh `git archive 83225eb3` and no ../single-file-core. `pnpm install --frozen-lockfile` succeeds and leaves a dangling single-file-core symlink. Rollup then fails with 'Could not resolve entry module single-file-core/single-file.js', `zip` warns 'name not matched: lib', and the script exits 0 with a singlefile-extension-firefox.zip that has no lib/ bundles. If rollup fails partway, stale bundles left over from an earlier build are packaged silently."
  },
  {
    "file": "package.json",
    "line": 13,
    "summary": "`link:../single-file-core` pins no commit. The lockfile only records `link:../single-file-core`, so what lib/ contains depends on whatever is checked out next door (any branch, any uncommitted edits), and nothing checks that it is `prime`.",
    "failure_scenario": "If ../single-file-core is on `main` (where it just was), or has uncommitted changes, the build silently ships without the three observer/hardening patches, or with stray changes. The deleted patches/ files plus the npm 1.6.28 lock used to pin this exactly. README-BUILD's 'Everything else is byte-identical' claim can no longer be checked, and the `prime` branch it requires exists only locally: core's only remote is gildas-lormeau upstream."
  },
  {
    "file": "build-extension.sh",
    "line": 13,
    "summary": "The source archive used to ship the core modifications as patches/. It now ships neither those changes nor any core reference, yet publish.yml still uploads it as the AMO source and attaches it to GitHub releases.",
    "failure_scenario": "An AMO reviewer, or anyone with the release source zip, runs `./build-extension.sh` and gets the dangling-link build from the finding above, so the package cannot be reproduced. The modified AGPL single-file-core code inside lib/ is distributed without its Corresponding Source in the archive. The commit message says this 'only matters if this fork is ever submitted to AMO', but publish.yml is set up to submit on every release."
  },
  {
    "file": ".github/workflows/publish.yml",
    "line": 125,
    "summary": "The AMO approval notes still say the build 'runs npm ci and rollup' and is 'byte-identical when built with build-extension.sh'. Both are now false.",
    "failure_scenario": "Mozilla reviewers follow notes that name a command which no longer applies (there is no package-lock.json) and a byte-identity claim the source archive cannot reproduce. That gets a listed submission rejected or delayed."
  },
  {
    "file": ".github/workflows/ci.yml",
    "line": 38,
    "summary": "CI's 'Check the committed build output' step (`git diff --exit-code`) is now vacuous because lib/ is gitignored. The ASCII guard for single-file-zip.min.js is now only a CI step that cannot run, and the rollup.config.js comment explaining the invariant was deleted.",
    "failure_scenario": "The step passes whatever rollup produces. If someone later adds a minifier back, or core's vendored zip.min.js picks up a literal non-ASCII byte, nothing local and no working CI catches it. Self-extracting pages declared as windows-1252 would then mangle CP437 entry names, which is the bug the deleted comment described. Today's build is pure ASCII (checked: 0 stray bytes)."
  },
  {
    "file": "rollup.config.js",
    "line": 33,
    "summary": "With no minification, every content script injected at document_start into every frame of every page is about 2-3x larger, and the per-capture executeScript payload grows from about 950 KB to 1.6 MB.",
    "failure_scenario": "Measured against the old committed lib/:\n- Per frame: chrome-browser-polyfill 8→20 KB, single-file-frames 32→95 KB, hooks-frames (MAIN world) 18→35 KB. That is about 60 KB → 150 KB parsed in every iframe of every page.\n- Top frame also: bootstrap 36→105 KB, extension-bootstrap 8→16 KB, infobar 10→16 KB.\n- Per capture: lib/single-file.js 950 KB → 1.6 MB, kept as a cached string in the background page.\nThis is a browser-wide load cost the request may not have weighed. Stripping only comments and whitespace for the per-frame scripts would keep the code readable."
  },
  {
    "file": "package.json",
    "line": 13,
    "summary": "This fixes the dependency at the wrong depth. A sibling-directory link breaks CI, publishing, source zips and reproducibility all at once, where a pinned git submodule, or a git dependency on a pushed fork at a commit SHA, would fix them all.",
    "failure_scenario": "Because of the link, each of the problems above needs its own workaround: CI and publish checkout steps, README instructions, an assertion that ../single-file-core is on prime, and bundling core into the source zip. A submodule (`link:./single-file-core` plus `actions/checkout` with `submodules: true`) records the exact core commit in SingleFile's history, makes `zip -r` include it, and lets the old byte-identical claim hold again."
  },
  {
    "file": "build.sh",
    "line": 3,
    "summary": "build.sh never clears lib/. Now that lib/ is untracked, bundles that are renamed or dropped from BUNDLES stay on disk and are shipped by `cp -R lib`.",
    "failure_scenario": "If an entry is removed or renamed in the BUNDLES table, the old lib/<name>.js stays, unseen by `git status` (lib/ is ignored), and goes into singlefile-extension-firefox.zip. While lib/ was tracked, a stale file would have shown up in the diff."
  },
  {
    "file": "rollup.config.js",
    "line": 6,
    "summary": "rollup.config.js was rewritten from upstream's per-bundle objects into a positional tuple table, when removing the terser lines was all the request needed. This goes against AGENTS.md's 'changes should stay upstreamable'.",
    "failure_scenario": "Every upstream change to rollup.config.js (a new bundle, a changed format, a new plugin) now conflicts on merge and has to be re-applied by hand into the table, as the commit message itself concedes. A minimal diff that deletes the `terser` import and `plugins: [terser(...)]` entries would merge cleanly."
  },
  {
    "file": "AGENTS.md",
    "line": 98,
    "summary": "AGENTS.md works around a version mismatch in core's test dependencies with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`, instead of fixing it in core: pin happy-dom exactly, or `pnpm import` core's existing package-lock.json, which already pins 20.14.5.",
    "failure_scenario": "`lowest-direct` also pulls eslint and @eslint/js down to the lowest versions their ranges allow, which can differ from what core's package-lock.json uses. The next time any direct dependency floor moves, the documented command quietly installs a different toolchain. Every agent has to remember the special flag, and a plain `pnpm install` breaks 68 suites."
  },
  {
    "file": "package.json",
    "line": 1,
    "summary": "The move to pnpm adds no `packageManager` or `engines.pnpm` pin, although pnpm-lock.yaml is lockfileVersion 9.0 and build-extension.sh relies on `--frozen-lockfile`.",
    "failure_scenario": "With pnpm older than 9 (or a CI image's default), `pnpm install --frozen-lockfile` rejects the v9 lockfile. With a different major version it may resolve or link differently. Corepack cannot pick the right pnpm without the `packageManager` field."
  }
]
```

I checked these and found nothing wrong:
- **Rollup output:** the new table config produces byte-identical output to the old config with terser removed, for all 19 bundles, even with `resolve()` and `context: "this"` now applied to every bundle.
- **Functions embedded in saved pages:** the functions core copies into saved pages as source text (compression extract, display, router and getContent, fixInvalidNesting, the infobar functions) parse the same after core's whitespace stripping now that they are unminified (identical ASTs).
- **Bundle endings:** every bundle ends with `;\n`, so joining them in `getScript` is safe.
- **Core commits:** the three moved patches match commits 92f9e9a, 5aab563 and 5a4cb96 on core's `prime` line for line.
