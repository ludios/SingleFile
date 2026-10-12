OpenAI Codex v0.162.0
--------
workdir: /home/at/code/chrome/SingleFile
model: gpt-5.6-sol
provider: openai
approval: never
sandbox: danger-full-access
reasoning effort: xhigh
reasoning summaries: none
session id: 01a12d87-6ca1-7a43-8c1e-f2aa4c0c4f91
--------
user
changes against '1518ca78'
exec
/run/current-system/sw/bin/zsh -lc "hostname && printf '\\n-- status --\\n' && git status --short --branch && printf '\\n-- instructions --\\n' && find .. -name AGENTS.md -o -name AGENTS.override.md | sort && printf '\\n-- diff stat --\\n' && git diff --stat 1518ca78c17c4196590aedaffa52c70d51f273ab && printf '\\n-- changed files --\\n' && git diff --name-status 1518ca78c17c4196590aedaffa52c70d51f273ab" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
xclank

-- status --
## prime
?? .claude/

-- instructions --
../SingleFile/AGENTS.md

-- diff stat --
 .gitignore                                         |    1 +
 AGENTS.md                                          |    4 +-
 README-BUILD.md                                    |    4 +-
 build-extension.sh                                 |    5 +-
 build.sh                                           |   22 +-
 lib/chrome-browser-polyfill.js                     |    1 -
 lib/single-file-archive.js                         |    1 -
 lib/single-file-background.js                      |    1 -
 lib/single-file-bootstrap.js                       |    1 -
 lib/single-file-extension-background.js            |    1 -
 lib/single-file-extension-bootstrap.js             |    1 -
 lib/single-file-extension-core.js                  |    1 -
 lib/single-file-extension-editor-helper.js         |    1 -
 lib/single-file-extension-editor.js                | 6086 --------------------
 lib/single-file-extension-frames.js                |    1 -
 lib/single-file-extension.js                       |    1 -
 lib/single-file-frames.js                          |    1 -
 lib/single-file-hooks-frames.js                    |    1 -
 lib/single-file-infobar.js                         |    1 -
 lib/single-file-z-worker.js                        |    1 -
 lib/single-file-zip.js                             |    1 -
 lib/single-file-zip.min.js                         |    1 -
 lib/single-file.js                                 |    1 -
 lib/web-stream.js                                  |    1 -
 package-lock.json                                  | 1716 ------
 package.json                                       |    7 +-
 ...p-observing-the-document-before-a-capture.patch |  924 ---
 ...rsection-observers-without-retaining-them.patch |  412 --
 ...opened-documents-and-harden-the-page-worl.patch |  791 ---
 patches/single-file-core/README.md                 |    3 -
 pnpm-lock.yaml                                     | 1026 ++++
 rollup.config.dev.js                               |  171 -
 rollup.config.js                                   |  205 +-
 33 files changed, 1065 insertions(+), 10330 deletions(-)

-- changed files --
M	.gitignore
M	AGENTS.md
M	README-BUILD.md
M	build-extension.sh
M	build.sh
D	lib/chrome-browser-polyfill.js
D	lib/single-file-archive.js
D	lib/single-file-background.js
D	lib/single-file-bootstrap.js
D	lib/single-file-extension-background.js
D	lib/single-file-extension-bootstrap.js
D	lib/single-file-extension-core.js
D	lib/single-file-extension-editor-helper.js
D	lib/single-file-extension-editor.js
D	lib/single-file-extension-frames.js
D	lib/single-file-extension.js
D	lib/single-file-frames.js
D	lib/single-file-hooks-frames.js
D	lib/single-file-infobar.js
D	lib/single-file-z-worker.js
D	lib/single-file-zip.js
D	lib/single-file-zip.min.js
D	lib/single-file.js
D	lib/web-stream.js
D	package-lock.json
M	package.json
D	patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch
D	patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch
D	patches/single-file-core/0003-announce-reopened-documents-and-harden-the-page-worl.patch
D	patches/single-file-core/README.md
A	pnpm-lock.yaml
D	rollup.config.dev.js
M	rollup.config.js

exec
/run/current-system/sw/bin/zsh -lc "git diff --find-renames --find-copies --minimal 1518ca78c17c4196590aedaffa52c70d51f273ab -- .gitignore AGENTS.md README-BUILD.md build-extension.sh build.sh package.json rollup.config.js rollup.config.dev.js patches/single-file-core/README.md && printf '\\n-- package scripts/deps --\\n' && cat package.json && printf '\\n-- rollup numbered --\\n' && nl -ba rollup.config.js | sed -n '1,280p' && printf '\\n-- build numbered --\\n' && nl -ba build.sh && printf '\\n-- extension build numbered --\\n' && nl -ba build-extension.sh" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
diff --git a/.gitignore b/.gitignore
index 1cca5af9..895b95c3 100644
--- a/.gitignore
+++ b/.gitignore
@@ -5,3 +5,4 @@
 .woleet-key
 .staging/
 singlefile-extension-*.zip
+/lib/
diff --git a/AGENTS.md b/AGENTS.md
index 9d105cff..2f43a014 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -9,7 +9,7 @@ checks    = []
 [extra]
 environment = "npm is a stub on this machine; use pnpm, npx, or bun."
 code_conventions = "This repository is a fork of upstream SingleFile, and changes should stay upstreamable: where the rules above differ from the surrounding upstream code (camelCase names, sparse comments, the style in `eslint.config.mjs`), follow the upstream code."
-checks = "The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
+checks = "The page-capture engine is `single-file-core`, linked from `../single-file-core`: change it there, as commits on its `prime` branch, and run its tests there with `deno run --allow-read --allow-run test/run.js` (they pin happy-dom 20.14.5, so install with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`). The bundles in `lib/` are not committed; `./build.sh` rebuilds them from `src/` and single-file-core. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
 -->
 
 # Environment
@@ -95,7 +95,7 @@ When there are multiple good ways to implement something, especially involving s
 
 # After making changes
 
-The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:
+The page-capture engine is `single-file-core`, linked from `../single-file-core`: change it there, as commits on its `prime` branch, and run its tests there with `deno run --allow-read --allow-run test/run.js` (they pin happy-dom 20.14.5, so install with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`). The bundles in `lib/` are not committed; `./build.sh` rebuilds them from `src/` and single-file-core. Then run:
 
 	node --test
 	pnpm exec eslint src
diff --git a/README-BUILD.md b/README-BUILD.md
index 4ceae71b..698e42ac 100644
--- a/README-BUILD.md
+++ b/README-BUILD.md
@@ -1,12 +1,12 @@
 # Building the extension
 
-Requirements: Node.js 26 (includes npm) and the `zip` command.
+Requirements: Node.js 26, pnpm, the `zip` command, and a checkout of single-file-core (branch `prime`) in `../single-file-core`.
 
 Run:
 
     ./build-extension.sh
 
-The script runs `npm ci`, applies the patches in `patches/single-file-core` to single-file-core, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`.
+The script runs `pnpm install`, which links `../single-file-core`, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`. To rebuild only the `lib` folder, run `./build.sh`.
 
 ## Difference with the published package
 
diff --git a/build-extension.sh b/build-extension.sh
index cff0c8ca..696e4b2e 100755
--- a/build-extension.sh
+++ b/build-extension.sh
@@ -5,11 +5,12 @@ if ! command -v zip &> /dev/null; then
     exit 1
 fi
 
-npm ci
+pnpm install --frozen-lockfile
 
 ./build.sh
 
-zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json package-lock.json _locales src patches rollup*.js eslint.config.mjs build-extension.sh build.sh
+rm -f singlefile-extension-source.zip
+zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh
 
 rm -f singlefile-extension-firefox.zip
 
diff --git a/build.sh b/build.sh
index 8ca1e882..8e2b5c57 100755
--- a/build.sh
+++ b/build.sh
@@ -1,23 +1,3 @@
 #!/bin/bash
-# Model-output: Claude Opus 5.5
 
-set -e
-
-# lib/ is built from single-file-core with the patches in patches/single-file-core applied. A package
-# manager may link the package from a shared store, so it is replaced by a copy before it is patched,
-# and a marker records which patches the copy has, so that building again does not apply them twice
-CORE_DIR=node_modules/single-file-core
-PATCHES_ID=$(cat patches/single-file-core/*.patch | cksum)
-if [ "$(cat "$CORE_DIR/.single-file-patches" 2>/dev/null)" != "$PATCHES_ID" ]; then
-	if [ -L "$CORE_DIR" ]; then
-		CORE_SOURCE=$(readlink -f "$CORE_DIR")
-		rm "$CORE_DIR"
-		cp -R "$CORE_SOURCE" "$CORE_DIR"
-	fi
-	for PATCH in patches/single-file-core/*.patch; do
-		git apply --directory="$CORE_DIR" --exclude="$CORE_DIR/test/*" "$PATCH"
-	done
-	echo "$PATCHES_ID" > "$CORE_DIR/.single-file-patches"
-fi
-
-npx rollup -c rollup.config.js
+pnpm exec rollup -c rollup.config.js
diff --git a/package.json b/package.json
index 9a4a6eb8..3386ac50 100644
--- a/package.json
+++ b/package.json
@@ -5,22 +5,17 @@
 	"author": "Gildas Lormeau",
 	"license": "AGPL-3.0-or-later",
 	"scripts": {
-		"dev": "npx rollup -c rollup.config.dev.js",
 		"build": "./build-extension.sh",
 		"test": "node --test"
 	},
 	"type": "module",
 	"dependencies": {
-		"single-file-core": "^1.6.5"
+		"single-file-core": "link:../single-file-core"
 	},
 	"devDependencies": {
 		"@eslint/js": "^10.0.1",
 		"@rollup/plugin-node-resolve": "16.0.3",
-		"@rollup/plugin-terser": "1.0.0",
 		"eslint": "^10.0.0",
 		"rollup": "^4.57.1"
-	},
-	"overrides": {
-		"terser": "^5.15.0"
 	}
 }
diff --git a/patches/single-file-core/README.md b/patches/single-file-core/README.md
deleted file mode 100644
index fd763400..00000000
--- a/patches/single-file-core/README.md
+++ /dev/null
@@ -1,3 +0,0 @@
-The bundles in `lib/` built from single-file-core are built from v1.6.28 with these patches
-applied, in order. `./build.sh` applies them to `node_modules/single-file-core` before running
-rollup, so install the dependencies (`npm ci` installs the version in `package-lock.json`) and run it.
diff --git a/rollup.config.dev.js b/rollup.config.dev.js
deleted file mode 100644
index ca5ede70..00000000
--- a/rollup.config.dev.js
+++ /dev/null
@@ -1,171 +0,0 @@
-import resolve from "@rollup/plugin-node-resolve";
-import terser from "@rollup/plugin-terser";
-
-const PLUGINS = [resolve({ moduleDirectories: [".."] })];
-const EXTERNAL = ["single-file-core"];
-
-export default [{
-	input: ["single-file-core/single-file.js"],
-	output: [{
-		file: "lib/single-file.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-frames.js"],
-	output: [{
-		file: "lib/single-file-frames.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-bootstrap.js"],
-	output: [{
-		file: "lib/single-file-bootstrap.js",
-		format: "umd",
-		name: "singlefileBootstrap",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-hooks-frames.js"],
-	output: [{
-		file: "lib/single-file-hooks-frames.js",
-		format: "iife",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-infobar.js"],
-	output: [{
-		file: "lib/single-file-infobar.js",
-		format: "iife",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/z-worker.js"],
-	output: [{
-		file: "lib/single-file-z-worker.js",
-		format: "es",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/zip.js"],
-	output: [{
-		file: "lib/single-file-zip.js",
-		format: "es",
-		plugins: []
-	}],
-	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/zip.min.js"],
-	output: [{
-		file: "lib/single-file-zip.min.js",
-		format: "es",
-		plugins: []
-	}],
-	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-archive.js"],
-	output: [{
-		file: "lib/single-file-archive.js",
-		format: "es",
-		plugins: []
-	}],
-	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["src/core/content/content-bootstrap.js"],
-	output: [{
-		file: "lib/single-file-extension-bootstrap.js",
-		format: "iife",
-		plugins: []
-	}]
-}, {
-	input: ["src/core/content/content-frames.js"],
-	output: [{
-		file: "lib/single-file-extension-frames.js",
-		format: "iife",
-		plugins: []
-	}]
-}, {
-	input: ["src/index.js"],
-	output: [{
-		file: "lib/single-file-extension-core.js",
-		format: "umd",
-		name: "extension",
-		plugins: []
-	}]
-}, {
-	input: ["src/core/content/content.js"],
-	output: [{
-		file: "lib/single-file-extension.js",
-		format: "iife",
-		plugins: []
-	}]
-}, {
-	input: ["src/ui/content/content-ui-editor-web.js"],
-	output: [{
-		file: "lib/single-file-extension-editor.js",
-		format: "iife",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-editor-helper.js"],
-	output: [{
-		file: "lib/single-file-extension-editor-helper.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js"],
-	output: [{
-		file: "lib/chrome-browser-polyfill.js",
-		format: "iife",
-		plugins: []
-	}]
-}, {
-	input: ["src/core/bg/index.js"],
-	output: [{
-		file: "lib/single-file-extension-background.js",
-		format: "iife",
-		plugins: []
-	}],
-	plugins: PLUGINS
-}, {
-	input: ["src/lib/single-file/background.js"],
-	output: [{
-		file: "lib/single-file-background.js",
-		format: "iife",
-		plugins: []
-	}]
-}, {
-	input: ["src/lib/web-stream/index.js"],
-	output: [{
-		file: "lib/web-stream.js",
-		format: "iife",
-		plugins: []
-	}]
-}];
\ No newline at end of file
diff --git a/rollup.config.js b/rollup.config.js
index 1cf4d731..ac27d0d0 100644
--- a/rollup.config.js
+++ b/rollup.config.js
@@ -1,180 +1,33 @@
+// Model-output: Claude Opus 5.5
+
 import resolve from "@rollup/plugin-node-resolve";
-import terser from "@rollup/plugin-terser";
 
-const PLUGINS = [resolve({ moduleDirectories: ["node_modules"] })];
-const EXTERNAL = ["single-file-core"];
-const TERSER_HOOKS_OPTIONS = {
-	mangle: {
-		keep_fnames: true
-	}
-};
+// [entry point, bundle in lib/, format, global defined by a umd bundle]
+const BUNDLES = [
+	["single-file-core/single-file.js", "single-file.js", "umd", "singlefile"],
+	["single-file-core/single-file-frames.js", "single-file-frames.js", "umd", "singlefile"],
+	["single-file-core/single-file-bootstrap.js", "single-file-bootstrap.js", "umd", "singlefileBootstrap"],
+	["single-file-core/single-file-hooks-frames.js", "single-file-hooks-frames.js", "iife"],
+	["single-file-core/single-file-infobar.js", "single-file-infobar.js", "iife"],
+	["single-file-core/vendor/zip/z-worker.js", "single-file-z-worker.js", "es"],
+	["single-file-core/vendor/zip/zip.js", "single-file-zip.js", "es"],
+	["single-file-core/vendor/zip/zip.min.js", "single-file-zip.min.js", "es"],
+	["single-file-core/single-file-archive.js", "single-file-archive.js", "es"],
+	["single-file-core/single-file-editor-helper.js", "single-file-extension-editor-helper.js", "umd", "singlefile"],
+	["src/core/content/content-bootstrap.js", "single-file-extension-bootstrap.js", "iife"],
+	["src/core/content/content-frames.js", "single-file-extension-frames.js", "iife"],
+	["src/index.js", "single-file-extension-core.js", "umd", "extension"],
+	["src/core/content/content.js", "single-file-extension.js", "iife"],
+	["src/ui/content/content-ui-editor-web.js", "single-file-extension-editor.js", "iife"],
+	["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js", "chrome-browser-polyfill.js", "iife"],
+	["src/core/bg/index.js", "single-file-extension-background.js", "iife"],
+	["src/lib/single-file/background.js", "single-file-background.js", "iife"],
+	["src/lib/web-stream/index.js", "web-stream.js", "iife"]
+];
 
-export default [{
-	input: ["single-file-core/single-file.js"],
-	output: [{
-		file: "lib/single-file.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-frames.js"],
-	output: [{
-		file: "lib/single-file-frames.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-bootstrap.js"],
-	output: [{
-		file: "lib/single-file-bootstrap.js",
-		format: "umd",
-		name: "singlefileBootstrap",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-hooks-frames.js"],
-	output: [{
-		file: "lib/single-file-hooks-frames.js",
-		format: "iife",
-		plugins: [terser(TERSER_HOOKS_OPTIONS)]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-infobar.js"],
-	output: [{
-		file: "lib/single-file-infobar.js",
-		format: "iife",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/z-worker.js"],
-	output: [{
-		file: "lib/single-file-z-worker.js",
-		format: "es",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/zip.js"],
-	output: [{
-		file: "lib/single-file-zip.js",
-		format: "es",
-		plugins: [terser()]
-	}],
-	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/zip.min.js"],
-	output: [{
-		file: "lib/single-file-zip.min.js",
-		format: "es",
-		// this file is inlined into self-extracting pages, which declare windows-1252, so a
-		// literal non-ASCII character in it is re-decoded there and the CP437 table it belongs
-		// to maps every legacy entry name to garbage. single-file-core escapes them for the
-		// same reason; without this, terser prints the shortest form and undoes that
-		plugins: [terser({ format: { ascii_only: true } })]
-	}],
-	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-archive.js"],
-	output: [{
-		file: "lib/single-file-archive.js",
-		format: "es",
-		plugins: [terser()]
-	}],
+export default BUNDLES.map(([input, file, format, name]) => ({
+	input,
+	output: { file: "lib/" + file, format, name },
 	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["src/core/content/content-bootstrap.js"],
-	output: [{
-		file: "lib/single-file-extension-bootstrap.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/core/content/content-frames.js"],
-	output: [{
-		file: "lib/single-file-extension-frames.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/index.js"],
-	output: [{
-		file: "lib/single-file-extension-core.js",
-		format: "umd",
-		name: "extension",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/core/content/content.js"],
-	output: [{
-		file: "lib/single-file-extension.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/ui/content/content-ui-editor-web.js"],
-	output: [{
-		file: "lib/single-file-extension-editor.js",
-		format: "iife",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-editor-helper.js"],
-	output: [{
-		file: "lib/single-file-extension-editor-helper.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js"],
-	output: [{
-		file: "lib/chrome-browser-polyfill.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/core/bg/index.js"],
-	output: [{
-		file: "lib/single-file-extension-background.js",
-		format: "iife",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS
-}, {
-	input: ["src/lib/single-file/background.js"],
-	output: [{
-		file: "lib/single-file-background.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/lib/web-stream/index.js"],
-	output: [{
-		file: "lib/web-stream.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}];
\ No newline at end of file
+	plugins: [resolve()]
+}));

-- package scripts/deps --
{
	"name": "single-file",
	"version": "1.2.4",
	"description": "SingleFile",
	"author": "Gildas Lormeau",
	"license": "AGPL-3.0-or-later",
	"scripts": {
		"build": "./build-extension.sh",
		"test": "node --test"
	},
	"type": "module",
	"dependencies": {
		"single-file-core": "link:../single-file-core"
	},
	"devDependencies": {
		"@eslint/js": "^10.0.1",
		"@rollup/plugin-node-resolve": "16.0.3",
		"eslint": "^10.0.0",
		"rollup": "^4.57.1"
	}
}

-- rollup numbered --
     1	// Model-output: Claude Opus 5.5
     2	
     3	import resolve from "@rollup/plugin-node-resolve";
     4	
     5	// [entry point, bundle in lib/, format, global defined by a umd bundle]
     6	const BUNDLES = [
     7		["single-file-core/single-file.js", "single-file.js", "umd", "singlefile"],
     8		["single-file-core/single-file-frames.js", "single-file-frames.js", "umd", "singlefile"],
     9		["single-file-core/single-file-bootstrap.js", "single-file-bootstrap.js", "umd", "singlefileBootstrap"],
    10		["single-file-core/single-file-hooks-frames.js", "single-file-hooks-frames.js", "iife"],
    11		["single-file-core/single-file-infobar.js", "single-file-infobar.js", "iife"],
    12		["single-file-core/vendor/zip/z-worker.js", "single-file-z-worker.js", "es"],
    13		["single-file-core/vendor/zip/zip.js", "single-file-zip.js", "es"],
    14		["single-file-core/vendor/zip/zip.min.js", "single-file-zip.min.js", "es"],
    15		["single-file-core/single-file-archive.js", "single-file-archive.js", "es"],
    16		["single-file-core/single-file-editor-helper.js", "single-file-extension-editor-helper.js", "umd", "singlefile"],
    17		["src/core/content/content-bootstrap.js", "single-file-extension-bootstrap.js", "iife"],
    18		["src/core/content/content-frames.js", "single-file-extension-frames.js", "iife"],
    19		["src/index.js", "single-file-extension-core.js", "umd", "extension"],
    20		["src/core/content/content.js", "single-file-extension.js", "iife"],
    21		["src/ui/content/content-ui-editor-web.js", "single-file-extension-editor.js", "iife"],
    22		["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js", "chrome-browser-polyfill.js", "iife"],
    23		["src/core/bg/index.js", "single-file-extension-background.js", "iife"],
    24		["src/lib/single-file/background.js", "single-file-background.js", "iife"],
    25		["src/lib/web-stream/index.js", "web-stream.js", "iife"]
    26	];
    27	
    28	export default BUNDLES.map(([input, file, format, name]) => ({
    29		input,
    30		output: { file: "lib/" + file, format, name },
    31		context: "this",
    32		plugins: [resolve()]
    33	}));

-- build numbered --
     1	#!/bin/bash
     2	
     3	pnpm exec rollup -c rollup.config.js

-- extension build numbered --
     1	#!/bin/bash
     2	
     3	if ! command -v zip &> /dev/null; then
     4	    echo "zip is required, please install it"
     5	    exit 1
     6	fi
     7	
     8	pnpm install --frozen-lockfile
     9	
    10	./build.sh
    11	
    12	rm -f singlefile-extension-source.zip
    13	zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh
    14	
    15	rm -f singlefile-extension-firefox.zip
    16	
    17	# The Woleet API key is kept out of the repository and injected into the
    18	# packaged files only, from the WOLEET_API_KEY variable or the .woleet-key file
    19	WOLEET_API_KEY="${WOLEET_API_KEY:-$([ -f .woleet-key ] && cat .woleet-key)}"
    20	
    21	rm -rf .staging
    22	mkdir .staging
    23	cp manifest.json .staging/
    24	cp -R lib _locales src .staging
    25	
    26	if [ -n "$WOLEET_API_KEY" ]; then
    27	    sed -i.bak "s|WOLEET_API_KEY_PLACEHOLDER|$WOLEET_API_KEY|" .staging/src/lib/woleet/woleet.js .staging/lib/single-file-extension-background.js
    28	    rm -f .staging/src/lib/woleet/woleet.js.bak .staging/lib/single-file-extension-background.js.bak
    29	    if ! grep -q "$WOLEET_API_KEY" .staging/lib/single-file-extension-background.js; then
    30	        echo "The Woleet API key could not be injected"
    31	        exit 1
    32	    fi
    33	fi
    34	
    35	# forceWebAuthFlow is no longer patched here: gdrive.js now detects at runtime
    36	# whether identity.launchWebAuthFlow is usable (it is not on Firefox for Android,
    37	# which supports neither that method nor the windows API it relies on).
    38	(cd .staging && zip -r ../singlefile-extension-firefox.zip manifest.json lib _locales src)
    39	
    40	rm -rf .staging

exec
/run/current-system/sw/bin/zsh -lc "printf '%s\\n' '-- commits --' && git log --oneline --decorate --no-merges 1518ca78c17c4196590aedaffa52c70d51f273ab..HEAD && printf '%s\\n' '-- refs to lib bundles --' && rg -n 'lib/["'^" ]+'"\\.js|single-file-["'^" ]+'"\\.js' manifest.json src test* 2>/dev/null | head -300 && printf '%s\\n' '-- pnpm lock importers/packages --' && sed -n '1,140p' pnpm-lock.yaml && printf '%s\\n' '-- node_modules core link --' && ls -ld node_modules node_modules/single-file-core 2>/dev/null || true && readlink -f node_modules/single-file-core 2>/dev/null || true && printf '%s\\n' '-- sibling git --' && git -C ../single-file-core status --short --branch 2>/dev/null && git -C ../single-file-core log -5 --oneline --decorate 2>/dev/null" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
-- commits --
83225eb3 (HEAD -> prime) AGENTS.md: regenerate from clank-right template (b2c15ee)
bf4a29d9 AGENTS.md: single-file-core is linked from ../single-file-core; lib/ is not committed
fe0443c9 build: use pnpm, with single-file-core linked from ../single-file-core
c7048b40 build: stop minifying the bundles and tracking lib/
-- refs to lib bundles --
manifest.json:21:				"lib/chrome-browser-polyfill.js",
manifest.json:22:				"lib/single-file-frames.js",
manifest.json:23:				"lib/single-file-extension-frames.js"
manifest.json:35:				"lib/single-file-hooks-frames.js"
manifest.json:48:				"lib/web-stream.js",
manifest.json:49:				"lib/chrome-browser-polyfill.js",
manifest.json:50:				"lib/single-file-bootstrap.js",
manifest.json:51:				"lib/single-file-extension-bootstrap.js",
manifest.json:52:				"lib/single-file-infobar.js"
manifest.json:127:		"lib/single-file-infobar.js",
manifest.json:128:		"lib/single-file-extension-editor.js",
manifest.json:129:		"lib/single-file-extension-editor-helper.js",
manifest.json:130:		"lib/single-file-zip.min.js",
manifest.json:131:		"lib/single-file-z-worker.js",
manifest.json:132:		"lib/web-stream.js",
manifest.json:133:		"src/lib/readability/Readability.js",
manifest.json:134:		"src/lib/readability/Readability-readerable.js",
src/index.js:24:import * as scripts from "./lib/single-file/core/bg/scripts.js";
src/index.js:25:import { fetch, frameFetch } from "./lib/single-file/fetch/content/content-fetch.js";
test/fetch-headers.test.js:13:const { parseHeaders } = await import("../src/lib/single-file/fetch/bg/fetch.js");
test/filename-replacement.test.js:2:// in single-file-core/core/helper.js, because the options page runs unbundled source and cannot
test/filename-replacement.test.js:22:} = await import("single-file-core/core/helper.js");
test/fetch-referrer-retry.test.js:15:// single-file-core/core/index.js computes options.resourceReferrer as
test/fetch-referrer-retry.test.js:53:const { fetchResource, referrers, REQUEST_ID_HEADER_NAME } = await import("../src/lib/single-file/fetch/bg/fetch.js");
src/core/content/content.js:27:import { fetch, frameFetch } from "./../../lib/single-file/fetch/content/content-fetch.js";
src/core/content/content.js:30:import * as yabson from "./../../lib/yabson/yabson.js";
src/core/content/content-frames.js:24:import "./../../lib/single-file/fetch/content/content-fetch.js";
src/core/common/download.js:26:import * as yabson from "./../../lib/yabson/yabson.js";
src/core/bg/config.js:33:import { DEFAULT_MAX_APPENDED_DATA_LENGTH } from "single-file-core/processors/compression/compression-constants.js";
src/core/bg/downloads.js:33:import * as woleet from "./../../lib/woleet/woleet.js";
src/core/bg/downloads.js:34:import { GDrive } from "./../../lib/gdrive/gdrive.js";
src/core/bg/downloads.js:35:import { Dropbox } from "./../../lib/dropbox/dropbox.js";
src/core/bg/downloads.js:36:import { WebDAV } from "./../../lib/webdav/webdav.js";
src/core/bg/downloads.js:37:import { GitHub } from "./../../lib/github/github.js";
src/core/bg/downloads.js:38:import { S3 } from "./../../lib/s3/s3.js";
src/core/bg/downloads.js:39:import { MCP } from "./../../lib/mcp/mcp.js";
src/core/bg/downloads.js:41:import * as yabson from "./../../lib/yabson/yabson.js";
src/core/bg/downloads.js:42:import { RestFormApi } from "../../lib/../lib/rest-form-api/index.js";
src/core/bg/business.js:44:	"lib/single-file-extension.js"
src/core/bg/external-messages.js:29:import "./../../lib/single-file/background.js";
src/core/bg/background.html:10:	<script src="/lib/web-stream.js"></script>
src/core/bg/background.html:11:	<script src="/lib/chrome-browser-polyfill.js"></script>
src/core/bg/background.html:12:	<script src="/lib/single-file-extension-background.js"></script>
src/core/bg/background.html:13:	<script src="/lib/single-file.js"></script>
src/core/bg/autosave.js:33:import * as woleet from "./../../lib/woleet/woleet.js";
src/core/bg/autosave.js:36:import { fetchResource } from "./../../lib/single-file/fetch/bg/fetch.js";
src/core/bg/requests.js:29:} from "../../lib/single-file/fetch/bg/fetch.js";
src/core/bg/index.js:39:import "./../../lib/single-file/background.js";
src/ui/content/content-ui-editor-web.js:28:import { convert } from "../../lib/mhtml-to-html/mod.js";
src/lib/single-file/core/bg/scripts.js:29:	"lib/web-stream.js",
src/lib/single-file/core/bg/scripts.js:30:	"lib/chrome-browser-polyfill.js",
src/lib/single-file/core/bg/scripts.js:31:	"lib/single-file.js"
src/lib/single-file/core/bg/scripts.js:35:	"lib/chrome-browser-polyfill.js",
src/lib/single-file/core/bg/scripts.js:36:	"lib/single-file-frames.js"
src/ui/bg/ui-editor.js:28:import * as zip from "./../../../lib/single-file-archive.js";
src/ui/bg/ui-editor.js:29:import * as yabson from "./../../lib/yabson/yabson.js";
src/ui/bg/ui-editor.js:541:	const zipScript = await (await fetch("/lib/single-file-zip.min.js")).text();
src/ui/bg/ui-editor.js:841:	zip.configure({ workerScripts: { inflate: ["/lib/single-file-z-worker.js"] } });
src/ui/bg/ui-viewer.js:26:import * as zip from "../../../lib/single-file-zip.js";
src/ui/bg/ui-viewer.js:30:zip.configure({ workerURI: "/lib/single-file-z-worker.js", workerStartupTimeout: 2000 });
src/ui/pages/options.html:794:	<script src="/lib/chrome-browser-polyfill.js"></script>
src/ui/pages/batch-save-urls.html:54:	<script src="/lib/chrome-browser-polyfill.js"></script>
src/ui/pages/editor.html:79:			srcdoc="&lt;!DOCTYPE html&gt;&lt;body&gt;&lt;script src=/lib/web-stream.js&gt;&lt;/script&gt;&lt;script src=/lib/single-file-extension-editor-helper.js&gt;&lt;/script&gt;&lt;script src=/lib/single-file-extension-editor.js&gt;&lt;/script&gt;&lt;script src=/src/lib/readability/Readability.js&gt;&lt;/script&gt;&lt;script src=/src/lib/readability/Readability-readerable.js&gt;&lt;/script&gt;&lt;/body&gt;"
src/ui/pages/editor.html:82:	<script src="/lib/web-stream.js"></script>
src/ui/pages/editor.html:83:	<script src="/lib/chrome-browser-polyfill.js"></script>
src/ui/pages/editor.html:84:	<script src="/lib/single-file.js"></script>
src/ui/pages/pendings.html:33:	<script src="/lib/chrome-browser-polyfill.js"></script>
src/ui/pages/menus.html:63:	<script src="/lib/chrome-browser-polyfill.js"></script>
src/ui/pages/options-editor.html:44:	<script src="/lib/chrome-browser-polyfill.js"></script>
src/ui/pages/viewer.html:10:<script src="/lib/single-file-extension-editor-helper.js"></script>
src/ui/pages/panel.html:22:	<script src="/lib/chrome-browser-polyfill.js"></script>
-- pnpm lock importers/packages --
lockfileVersion: '9.0'

settings:
  autoInstallPeers: true
  excludeLinksFromLockfile: false

importers:

  .:
    dependencies:
      single-file-core:
        specifier: link:../single-file-core
        version: link:../single-file-core
    devDependencies:
      '@eslint/js':
        specifier: ^10.0.1
        version: 10.0.1(eslint@10.12.0)
      '@rollup/plugin-node-resolve':
        specifier: 16.0.3
        version: 16.0.3(rollup@4.64.4)
      eslint:
        specifier: ^10.0.0
        version: 10.12.0
      rollup:
        specifier: ^4.57.1
        version: 4.64.4

packages:

  '@cacheable/memory@2.2.0':
    resolution: {integrity: sha512-CTLKqLItRCEixEAewD3/j9DB3/o96gpTPD4eJ1v+DGOlxZRZncRQkGYqqnAGCscYd6RNeXfGeiuCphsPtqyIfQ==}

  '@cacheable/utils@2.5.0':
    resolution: {integrity: sha512-buipgOVDkkPXNR5+xBpDw7Zk2n1EvU7qBJCNUcL7rhQ//kfpOXPAvQ511Os0vpLYJ1pZnvudNytkQt2hst3wqA==}

  '@eslint-community/eslint-utils@4.10.1':
    resolution: {integrity: sha512-cuadcxVFE8sDK6iWJbs8Sn0av2Nrh2QSGQhVlBW9AaAHqHwjWsZHT8LJ4hFGPh7ASBV2deFdM7H/DPjulmh8rg==}
    engines: {node: ^12.22.0 || ^14.17.0 || >=16.0.0}
    peerDependencies:
      eslint: ^6.0.0 || ^7.0.0 || >=8.0.0

  '@eslint-community/regexpp@4.12.2':
    resolution: {integrity: sha512-EriSTlt5OC9/7SXkRSCAhfSxxoSUgBm33OH+IkwbdpgoqsSsUg7y3uh+IICI/Qg4BBWr3U2i39RpmycbxMq4ew==}
    engines: {node: ^12.0.0 || ^14.0.0 || >=16.0.0}

  '@eslint/config-array@0.23.5':
    resolution: {integrity: sha512-Y3kKLvC1dvTOT+oGlqNQ1XLqK6D1HU2YXPc52NmAlJZbMMWDzGYXMiPRJ8TYD39muD/OTjlZmNJ4ib7dvSrMBA==}
    engines: {node: ^20.19.0 || ^22.13.0 || >=24}

  '@eslint/config-helpers@0.7.0':
    resolution: {integrity: sha512-DObd/KKUsU+FaFv4PLxSRenpXfQWmPXXP3pPZ6/K1PCrMu2vQpMDMuQe/BqYeoLcz8ro0bVDF1RxOJgfVEdhUw==}
    engines: {node: ^20.19.0 || ^22.13.0 || >=24}

  '@eslint/core@1.2.1':
    resolution: {integrity: sha512-MwcE1P+AZ4C6DWlpin/OmOA54mmIZ/+xZuJiQd4SyB29oAJjN30UW9wkKNptW2ctp4cEsvhlLY/CsQ1uoHDloQ==}
    engines: {node: ^20.19.0 || ^22.13.0 || >=24}

  '@eslint/js@10.0.1':
    resolution: {integrity: sha512-zeR9k5pd4gxjZ0abRoIaxdc7I3nDktoXZk2qOv9gCNWx3mVwEn32VRhyLaRsDiJjTs0xq/T8mfPtyuXu7GWBcA==}
    engines: {node: ^20.19.0 || ^22.13.0 || >=24}
    peerDependencies:
      eslint: ^10.0.0
    peerDependenciesMeta:
      eslint:
        optional: true

  '@eslint/object-schema@3.0.5':
    resolution: {integrity: sha512-vqTaUEgxzm+YDSdElad6PiRoX4t8VGDjCtt05zn4nU810UIx/uNEV7/lZJ6KwFThKZOzOxzXy48da+No7HZaMw==}
    engines: {node: ^20.19.0 || ^22.13.0 || >=24}

  '@eslint/plugin-kit@0.7.3':
    resolution: {integrity: sha512-IkO+/KEUvwbVpiURZg+P7zF74z5Jxe0UgJxVni+RtoHQ6IZieXaO02kmadomap/q+l6bc/jdPGGqTjhuZnuz1Q==}
    engines: {node: ^20.19.0 || ^22.13.0 || >=24}

  '@humanfs/core@0.19.2':
    resolution: {integrity: sha512-UhXNm+CFMWcbChXywFwkmhqjs3PRCmcSa/hfBgLIb7oQ5HNb1wS0icWsGtSAUNgefHeI+eBrA8I1fxmbHsGdvA==}
    engines: {node: '>=18.18.0'}

  '@humanfs/node@0.16.8':
    resolution: {integrity: sha512-gE1eQNZ3R++kTzFUpdGlpmy8kDZD/MLyHqDwqjkVQI0JMdI1D51sy1H958PNXYkM2rAac7e5/CnIKZrHtPh3BQ==}
    engines: {node: '>=18.18.0'}

  '@humanfs/types@0.15.0':
    resolution: {integrity: sha512-ZZ1w0aoQkwuUuC7Yf+7sdeaNfqQiiLcSRbfI08oAxqLtpXQr9AIVX7Ay7HLDuiLYAaFPu8oBYNq/QIi9URHJ3Q==}
    engines: {node: '>=18.18.0'}

  '@humanwhocodes/module-importer@1.0.1':
    resolution: {integrity: sha512-bxveV4V8v5Yb4ncFTT3rPSgZBOpCkjfK0y4oVVVJwIuDVBRMDXrPyXRL988i5ap9m9bnyEEjWfm5WkBmtffLfA==}
    engines: {node: '>=12.22'}

  '@humanwhocodes/retry@0.4.3':
    resolution: {integrity: sha512-bV0Tgo9K4hfPCek+aMAn81RppFKv2ySDQeMoSZuvTASywNTnVJCArCZE2FWqpvIatKu7VMRLWlR1EazvVhDyhQ==}
    engines: {node: '>=18.18'}

  '@keyv/bigmap@1.3.1':
    resolution: {integrity: sha512-WbzE9sdmQtKy8vrNPa9BRnwZh5UF4s1KTmSK0KUVLo3eff5BlQNNWDnFOouNpKfPKDnms9xynJjsMYjMaT/aFQ==}
    engines: {node: '>= 18'}
    peerDependencies:
      keyv: ^5.6.0

  '@keyv/serialize@1.1.1':
    resolution: {integrity: sha512-dXn3FZhPv0US+7dtJsIi2R+c7qWYiReoEh5zUntWCf4oSpMNib8FDhSoed6m3QyZdx5hK7iLFkYk3rNxwt8vTA==}

  '@napi-rs/lzma-linux-x64-gnu@1.5.1':
    resolution: {integrity: sha512-oTXEIha4SsuXdTA4Iyskj0kpdx2yVXdhd75c2v3xGrHFfVMsbhTPZU/nMPL4sWKo4pBHm3aucLaqGlF696dTyQ==}
    engines: {node: ^22.20 || ^24.12 || >=25}
    cpu: [x64]
    os: [linux]
    libc: [glibc]

  '@rollup/plugin-node-resolve@16.0.3':
    resolution: {integrity: sha512-lUYM3UBGuM93CnMPG1YocWu7X802BrNF3jW2zny5gQyLQgRFJhV1Sq0Zi74+dh/6NBx1DxFC4b4GXg9wUCG5Qg==}
    engines: {node: '>=14.0.0'}
    peerDependencies:
      rollup: ^2.78.0||^3.0.0||^4.0.0
    peerDependenciesMeta:
      rollup:
        optional: true

  '@rollup/pluginutils@5.4.0':
    resolution: {integrity: sha512-MfPp06CjRLfXQ3wY0R8vJDYBy/MvVcc9OulEfR0B8Iv9ko+GCNaRZ+EpJYFl27LhKsZK0o420sYCRHCjfCgeUg==}
    engines: {node: '>=14.0.0'}
    peerDependencies:
      rollup: ^1.20.0||^2.0.0||^3.0.0||^4.0.0
    peerDependenciesMeta:
      rollup:
        optional: true

  '@rollup/rollup-android-arm-eabi@4.64.4':
    resolution: {integrity: sha512-7sdQKCYk/JCWa7rlXOgIa7AEAfZnUu/twNX4m4ECouPWsYhzxHfslKCFpOs43J8uux356TUU8NCuQus3XISCbQ==}
    cpu: [arm]
    os: [android]

  '@rollup/rollup-android-arm64@4.64.4':
    resolution: {integrity: sha512-iV5jlPMChTQgD0UCTcT9rLHN4DNce34v5Mw0IN7csTSg4RDaKq9AximXPL35k+sGXcfrR4OeQMvFNe+OmV1rhw==}
    cpu: [arm64]
    os: [android]

  '@rollup/rollup-darwin-arm64@4.64.4':
    resolution: {integrity: sha512-a0Sswc+5v8BVkjHGOaJCTbFArZZUJCGFi2y39FWGdiplOToMNzr1tE4v3l67DW+vGyYD2sS5PfhDdUCyrr3mjA==}
-- node_modules core link --
drwxr-xr-x 1 at at 186 Oct 12 00:31 node_modules
lrwxrwxrwx 1 at at  22 Oct 12 00:31 node_modules/single-file-core -> ../../single-file-core
/home/at/code/chrome/single-file-core
-- sibling git --
## prime
5a4cb96 (HEAD -> prime) announce reopened documents and harden the page-world records
5aab563 record intersection observers without retaining them
92f9e9a stop observing the document before a capture
b910278 (origin/main, origin/HEAD, main) keep the serialised adopted stylesheet text for one capture only
d535283 keep the size of the picture source the browser picked

exec
/run/current-system/sw/bin/zsh -lc "du -sh lib 2>/dev/null || true; find lib -maxdepth 1 -type f -printf '%f %s\\n' 2>/dev/null | sort; printf '\\n-- core package exports/name --\\n'; jq '{name,version,type,exports,main,module}' ../single-file-core/package.json; printf '\\n-- key imports core --\\n'; rg -n 'from \"single-file-core|import \"single-file-core|from '\\''single-file-core|import '\\''single-file-core' src ../single-file-core --glob '*.js' | head -200" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
4.8M	lib
chrome-browser-polyfill.js 19657
single-file-archive.js 464577
single-file-background.js 8984
single-file-bootstrap.js 105077
single-file-extension-background.js 278589
single-file-extension-bootstrap.js 15896
single-file-extension-core.js 12956
single-file-extension-editor-helper.js 1303457
single-file-extension-editor.js 429515
single-file-extension-frames.js 2973
single-file-extension.js 94826
single-file-frames.js 94845
single-file-hooks-frames.js 35407
single-file-infobar.js 15941
single-file-z-worker.js 24029
single-file-zip.js 380799
single-file-zip.min.js 65889
single-file.js 1601705
web-stream.js 1315

-- core package exports/name --
{
  "name": "single-file-core",
  "version": "1.6.28",
  "type": null,
  "exports": null,
  "main": null,
  "module": null
}

-- key imports core --
src/core/bg/config.js:33:import { DEFAULT_MAX_APPENDED_DATA_LENGTH } from "single-file-core/processors/compression/compression-constants.js";

exec
/run/current-system/sw/bin/zsh -lc 'for c in c7048b40 fe0443c9 bf4a29d9 83225eb3; do echo ===== $c =====; git show --stat --oneline --decorate $c; git show --format=fuller --no-ext-diff $c -- README-BUILD.md build-extension.sh build.sh package.json rollup.config.js .gitignore AGENTS.md | sed -n '"'1,500p'; done" in /home/at/code/chrome/SingleFile
 exited 1 in 0ms:
zsh:1: ==== not found

exec
/run/current-system/sw/bin/zsh -lc "for c in c7048b40 fe0443c9 bf4a29d9 83225eb3; do printf '\\n===== %s =====\\n' \""'$c"; git show --stat --oneline --decorate "$c"; git show --format=fuller --no-ext-diff "$c" -- README-BUILD.md build-extension.sh build.sh package.json rollup.config.js .gitignore AGENTS.md | sed -n '"'1,500p'; done" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:

===== c7048b40 =====
c7048b40 build: stop minifying the bundles and tracking lib/
 .gitignore                                 |    1 +
 lib/chrome-browser-polyfill.js             |    1 -
 lib/single-file-archive.js                 |    1 -
 lib/single-file-background.js              |    1 -
 lib/single-file-bootstrap.js               |    1 -
 lib/single-file-extension-background.js    |    1 -
 lib/single-file-extension-bootstrap.js     |    1 -
 lib/single-file-extension-core.js          |    1 -
 lib/single-file-extension-editor-helper.js |    1 -
 lib/single-file-extension-editor.js        | 6086 ----------------------------
 lib/single-file-extension-frames.js        |    1 -
 lib/single-file-extension.js               |    1 -
 lib/single-file-frames.js                  |    1 -
 lib/single-file-hooks-frames.js            |    1 -
 lib/single-file-infobar.js                 |    1 -
 lib/single-file-z-worker.js                |    1 -
 lib/single-file-zip.js                     |    1 -
 lib/single-file-zip.min.js                 |    1 -
 lib/single-file.js                         |    1 -
 lib/web-stream.js                          |    1 -
 package.json                               |    1 -
 rollup.config.dev.js                       |  171 -
 rollup.config.js                           |  205 +-
 23 files changed, 30 insertions(+), 6452 deletions(-)
commit c7048b40975f79f7f5e23aa8b9292e2c3dc9e6fa
Author:     Ivan Kozik <ivan@ludios.org>
AuthorDate: 2026-10-12 00:32:51 +0000
Commit:     Ivan Kozik <ivan@ludios.org>
CommitDate: 2026-10-12 00:32:51 +0000

    build: stop minifying the bundles and tracking lib/
    
    Model-output: Claude Opus 5.5
    
    <prompt>
    
    hi, could you please:
    - reconfigure this to use pnpm instead
    - move the single-file-core patches here to commits on the `prime` branch in ../single-file-core
    - use that local path as a dependency here
    - stop having minified javascript here. if it really needs to be copied into there, it should not be minified. if it doesn't need to be copied at all, that would be even better.
    
    Q: The bundles in lib/ have to exist when the extension loads: content scripts can't be ES modules, so single-file-core has to be bundled. They don't have to be committed, though. Should lib/ stay in git (unminified), or become a gitignored build output?
    A: Gitignore lib/ (Recommended)
    
    </prompt>
    
    <slop>
    
    Done, in two commits here and three in `../single-file-core`. The five reviews are running in the background.
    
    **single-file-core (`prime`):** the three patches are now commits 92f9e9a, 5aab563 and 5a4cb96 (`git am`, so authorship and messages are kept). `prime` was already at `origin/main`, which is v1.6.28 plus two newer upstream commits (d535283, b910278), so the patches sit on top of those. That means `lib/` now also includes those two upstream changes. Patch 0001 conflicted with b910278, which adds a listener for clearing the adopted-stylesheet cache. Both sides only add listeners in `init()`, and the patch's document-open hook re-runs `init()`, so I kept both and the new listener is re-added after `document.open()`. All 99 core suites pass (1765 checks), and eslint is clean.
    
    **This repo:**
    - `build: stop minifying the bundles and tracking lib/`
      - `rollup.config.js` is now a 30-line table with no terser. Its output is byte-identical to the old 180-line config with terser removed.
      - `rollup.config.dev.js` and the `dev` script are gone. They were the same build, unminified, resolving core from `..`, which the link now does.
      - `lib/` is gitignored and removed from git.
    - `build: use pnpm, with single-file-core linked from ../single-file-core`
      - The dependency is now `link:../single-file-core`, and `pnpm-lock.yaml` replaces `package-lock.json`.
      - The terser dependency and override are dropped, and `patches/` is deleted.
      - `build.sh` is back to a single rollup line.
      - `build-extension.sh` runs `pnpm install --frozen-lockfile` and deletes the old source zip before rebuilding it (`zip -r` would otherwise have kept `patches/` and `package-lock.json` inside it).
    
    **Verified:**
    - `./build-extension.sh` runs end to end, and all 19 bundles parse.
    - `node --test` and `pnpm exec eslint src` pass.
    - The Chrome/Firefox harness from the lazy-observers work (`/tmp/sf-lazy/scripts/e2e.js`, four pages) gives identical results for the new unminified `lib/` and for HEAD's minified one.
    
    **Worth knowing:**
    - **Minified code left:** `lib/single-file-zip.min.js` is still minified, because it is single-file-core's vendored zip.js, minified upstream. It is inlined into every self-extracting page, so it should stay small. Rollup copies it as is, including the escapes that keep it ASCII, so terser's `ascii_only` workaround is no longer needed.
    - **Saved pages grow slightly:** core embeds some scripts into saved pages with `Function.toString()`, and those are now unminified. For the infobar script that is about 1.8 KB per page instead of 0.9 KB.
    - **AMO source zip:** it can no longer build on its own, since single-file-core is now a sibling checkout. That only matters if this fork is ever submitted to AMO.
    - **Upstream merges:** upstream changes to `rollup.config.js` will conflict with the table and need re-applying by hand. Fewer lines, more merge work.
    - **Core test setup:** core's tests import `npm:happy-dom@20.14.5` exactly, while its `package.json` says `^20.14.5`. A plain install there gets 20.14.6, and 68 suites then fail to load. I used `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`.
    - **Uncommitted `lib/single-file.js`:** the change in it was a stale build from the 1.6.27 copy pnpm had resolved earlier, and the new build replaced it.
    
    </slop>
    
    Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

diff --git a/.gitignore b/.gitignore
index 1cca5af9..895b95c3 100644
--- a/.gitignore
+++ b/.gitignore
@@ -5,3 +5,4 @@
 .woleet-key
 .staging/
 singlefile-extension-*.zip
+/lib/
diff --git a/package.json b/package.json
index 9a4a6eb8..3376a8ab 100644
--- a/package.json
+++ b/package.json
@@ -5,7 +5,6 @@
 	"author": "Gildas Lormeau",
 	"license": "AGPL-3.0-or-later",
 	"scripts": {
-		"dev": "npx rollup -c rollup.config.dev.js",
 		"build": "./build-extension.sh",
 		"test": "node --test"
 	},
diff --git a/rollup.config.js b/rollup.config.js
index 1cf4d731..ac27d0d0 100644
--- a/rollup.config.js
+++ b/rollup.config.js
@@ -1,180 +1,33 @@
+// Model-output: Claude Opus 5.5
+
 import resolve from "@rollup/plugin-node-resolve";
-import terser from "@rollup/plugin-terser";
 
-const PLUGINS = [resolve({ moduleDirectories: ["node_modules"] })];
-const EXTERNAL = ["single-file-core"];
-const TERSER_HOOKS_OPTIONS = {
-	mangle: {
-		keep_fnames: true
-	}
-};
+// [entry point, bundle in lib/, format, global defined by a umd bundle]
+const BUNDLES = [
+	["single-file-core/single-file.js", "single-file.js", "umd", "singlefile"],
+	["single-file-core/single-file-frames.js", "single-file-frames.js", "umd", "singlefile"],
+	["single-file-core/single-file-bootstrap.js", "single-file-bootstrap.js", "umd", "singlefileBootstrap"],
+	["single-file-core/single-file-hooks-frames.js", "single-file-hooks-frames.js", "iife"],
+	["single-file-core/single-file-infobar.js", "single-file-infobar.js", "iife"],
+	["single-file-core/vendor/zip/z-worker.js", "single-file-z-worker.js", "es"],
+	["single-file-core/vendor/zip/zip.js", "single-file-zip.js", "es"],
+	["single-file-core/vendor/zip/zip.min.js", "single-file-zip.min.js", "es"],
+	["single-file-core/single-file-archive.js", "single-file-archive.js", "es"],
+	["single-file-core/single-file-editor-helper.js", "single-file-extension-editor-helper.js", "umd", "singlefile"],
+	["src/core/content/content-bootstrap.js", "single-file-extension-bootstrap.js", "iife"],
+	["src/core/content/content-frames.js", "single-file-extension-frames.js", "iife"],
+	["src/index.js", "single-file-extension-core.js", "umd", "extension"],
+	["src/core/content/content.js", "single-file-extension.js", "iife"],
+	["src/ui/content/content-ui-editor-web.js", "single-file-extension-editor.js", "iife"],
+	["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js", "chrome-browser-polyfill.js", "iife"],
+	["src/core/bg/index.js", "single-file-extension-background.js", "iife"],
+	["src/lib/single-file/background.js", "single-file-background.js", "iife"],
+	["src/lib/web-stream/index.js", "web-stream.js", "iife"]
+];
 
-export default [{
-	input: ["single-file-core/single-file.js"],
-	output: [{
-		file: "lib/single-file.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-frames.js"],
-	output: [{
-		file: "lib/single-file-frames.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-bootstrap.js"],
-	output: [{
-		file: "lib/single-file-bootstrap.js",
-		format: "umd",
-		name: "singlefileBootstrap",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-hooks-frames.js"],
-	output: [{
-		file: "lib/single-file-hooks-frames.js",
-		format: "iife",
-		plugins: [terser(TERSER_HOOKS_OPTIONS)]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-infobar.js"],
-	output: [{
-		file: "lib/single-file-infobar.js",
-		format: "iife",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/z-worker.js"],
-	output: [{
-		file: "lib/single-file-z-worker.js",
-		format: "es",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/zip.js"],
-	output: [{
-		file: "lib/single-file-zip.js",
-		format: "es",
-		plugins: [terser()]
-	}],
+export default BUNDLES.map(([input, file, format, name]) => ({
+	input,
+	output: { file: "lib/" + file, format, name },
 	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/vendor/zip/zip.min.js"],
-	output: [{
-		file: "lib/single-file-zip.min.js",
-		format: "es",
-		// this file is inlined into self-extracting pages, which declare windows-1252, so a
-		// literal non-ASCII character in it is re-decoded there and the CP437 table it belongs
-		// to maps every legacy entry name to garbage. single-file-core escapes them for the
-		// same reason; without this, terser prints the shortest form and undoes that
-		plugins: [terser({ format: { ascii_only: true } })]
-	}],
-	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-archive.js"],
-	output: [{
-		file: "lib/single-file-archive.js",
-		format: "es",
-		plugins: [terser()]
-	}],
-	context: "this",
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["src/core/content/content-bootstrap.js"],
-	output: [{
-		file: "lib/single-file-extension-bootstrap.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/core/content/content-frames.js"],
-	output: [{
-		file: "lib/single-file-extension-frames.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/index.js"],
-	output: [{
-		file: "lib/single-file-extension-core.js",
-		format: "umd",
-		name: "extension",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/core/content/content.js"],
-	output: [{
-		file: "lib/single-file-extension.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/ui/content/content-ui-editor-web.js"],
-	output: [{
-		file: "lib/single-file-extension-editor.js",
-		format: "iife",
-		plugins: []
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["single-file-core/single-file-editor-helper.js"],
-	output: [{
-		file: "lib/single-file-extension-editor-helper.js",
-		format: "umd",
-		name: "singlefile",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS,
-	external: EXTERNAL
-}, {
-	input: ["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js"],
-	output: [{
-		file: "lib/chrome-browser-polyfill.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/core/bg/index.js"],
-	output: [{
-		file: "lib/single-file-extension-background.js",
-		format: "iife",
-		plugins: [terser()]
-	}],
-	plugins: PLUGINS
-}, {
-	input: ["src/lib/single-file/background.js"],
-	output: [{
-		file: "lib/single-file-background.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}, {
-	input: ["src/lib/web-stream/index.js"],
-	output: [{
-		file: "lib/web-stream.js",
-		format: "iife",
-		plugins: [terser()]
-	}]
-}];
\ No newline at end of file
+	plugins: [resolve()]
+}));

===== fe0443c9 =====
fe0443c9 build: use pnpm, with single-file-core linked from ../single-file-core
 README-BUILD.md                                    |    4 +-
 build-extension.sh                                 |    5 +-
 build.sh                                           |   22 +-
 package-lock.json                                  | 1716 --------------------
 package.json                                       |    6 +-
 ...p-observing-the-document-before-a-capture.patch |  924 -----------
 ...rsection-observers-without-retaining-them.patch |  412 -----
 ...opened-documents-and-harden-the-page-worl.patch |  791 ---------
 patches/single-file-core/README.md                 |    3 -
 pnpm-lock.yaml                                     | 1026 ++++++++++++
 10 files changed, 1033 insertions(+), 3876 deletions(-)
commit fe0443c96c771c7d3ee21d1ea28d970d4e463128
Author:     Ivan Kozik <ivan@ludios.org>
AuthorDate: 2026-10-12 00:32:54 +0000
Commit:     Ivan Kozik <ivan@ludios.org>
CommitDate: 2026-10-12 00:32:54 +0000

    build: use pnpm, with single-file-core linked from ../single-file-core
    
    Model-output: Claude Opus 5.5
    
    <prompt>
    
    hi, could you please:
    - reconfigure this to use pnpm instead
    - move the single-file-core patches here to commits on the `prime` branch in ../single-file-core
    - use that local path as a dependency here
    - stop having minified javascript here. if it really needs to be copied into there, it should not be minified. if it doesn't need to be copied at all, that would be even better.
    
    Q: The bundles in lib/ have to exist when the extension loads: content scripts can't be ES modules, so single-file-core has to be bundled. They don't have to be committed, though. Should lib/ stay in git (unminified), or become a gitignored build output?
    A: Gitignore lib/ (Recommended)
    
    </prompt>
    
    <slop>
    
    Done, in two commits here and three in `../single-file-core`. The five reviews are running in the background.
    
    **single-file-core (`prime`):** the three patches are now commits 92f9e9a, 5aab563 and 5a4cb96 (`git am`, so authorship and messages are kept). `prime` was already at `origin/main`, which is v1.6.28 plus two newer upstream commits (d535283, b910278), so the patches sit on top of those. That means `lib/` now also includes those two upstream changes. Patch 0001 conflicted with b910278, which adds a listener for clearing the adopted-stylesheet cache. Both sides only add listeners in `init()`, and the patch's document-open hook re-runs `init()`, so I kept both and the new listener is re-added after `document.open()`. All 99 core suites pass (1765 checks), and eslint is clean.
    
    **This repo:**
    - `build: stop minifying the bundles and tracking lib/`
      - `rollup.config.js` is now a 30-line table with no terser. Its output is byte-identical to the old 180-line config with terser removed.
      - `rollup.config.dev.js` and the `dev` script are gone. They were the same build, unminified, resolving core from `..`, which the link now does.
      - `lib/` is gitignored and removed from git.
    - `build: use pnpm, with single-file-core linked from ../single-file-core`
      - The dependency is now `link:../single-file-core`, and `pnpm-lock.yaml` replaces `package-lock.json`.
      - The terser dependency and override are dropped, and `patches/` is deleted.
      - `build.sh` is back to a single rollup line.
      - `build-extension.sh` runs `pnpm install --frozen-lockfile` and deletes the old source zip before rebuilding it (`zip -r` would otherwise have kept `patches/` and `package-lock.json` inside it).
    
    **Verified:**
    - `./build-extension.sh` runs end to end, and all 19 bundles parse.
    - `node --test` and `pnpm exec eslint src` pass.
    - The Chrome/Firefox harness from the lazy-observers work (`/tmp/sf-lazy/scripts/e2e.js`, four pages) gives identical results for the new unminified `lib/` and for HEAD's minified one.
    
    **Worth knowing:**
    - **Minified code left:** `lib/single-file-zip.min.js` is still minified, because it is single-file-core's vendored zip.js, minified upstream. It is inlined into every self-extracting page, so it should stay small. Rollup copies it as is, including the escapes that keep it ASCII, so terser's `ascii_only` workaround is no longer needed.
    - **Saved pages grow slightly:** core embeds some scripts into saved pages with `Function.toString()`, and those are now unminified. For the infobar script that is about 1.8 KB per page instead of 0.9 KB.
    - **AMO source zip:** it can no longer build on its own, since single-file-core is now a sibling checkout. That only matters if this fork is ever submitted to AMO.
    - **Upstream merges:** upstream changes to `rollup.config.js` will conflict with the table and need re-applying by hand. Fewer lines, more merge work.
    - **Core test setup:** core's tests import `npm:happy-dom@20.14.5` exactly, while its `package.json` says `^20.14.5`. A plain install there gets 20.14.6, and 68 suites then fail to load. I used `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`.
    - **Uncommitted `lib/single-file.js`:** the change in it was a stale build from the 1.6.27 copy pnpm had resolved earlier, and the new build replaced it.
    
    </slop>
    
    Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

diff --git a/README-BUILD.md b/README-BUILD.md
index 4ceae71b..698e42ac 100644
--- a/README-BUILD.md
+++ b/README-BUILD.md
@@ -1,12 +1,12 @@
 # Building the extension
 
-Requirements: Node.js 26 (includes npm) and the `zip` command.
+Requirements: Node.js 26, pnpm, the `zip` command, and a checkout of single-file-core (branch `prime`) in `../single-file-core`.
 
 Run:
 
     ./build-extension.sh
 
-The script runs `npm ci`, applies the patches in `patches/single-file-core` to single-file-core, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`.
+The script runs `pnpm install`, which links `../single-file-core`, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`. To rebuild only the `lib` folder, run `./build.sh`.
 
 ## Difference with the published package
 
diff --git a/build-extension.sh b/build-extension.sh
index cff0c8ca..696e4b2e 100755
--- a/build-extension.sh
+++ b/build-extension.sh
@@ -5,11 +5,12 @@ if ! command -v zip &> /dev/null; then
     exit 1
 fi
 
-npm ci
+pnpm install --frozen-lockfile
 
 ./build.sh
 
-zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json package-lock.json _locales src patches rollup*.js eslint.config.mjs build-extension.sh build.sh
+rm -f singlefile-extension-source.zip
+zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh
 
 rm -f singlefile-extension-firefox.zip
 
diff --git a/build.sh b/build.sh
index 8ca1e882..8e2b5c57 100755
--- a/build.sh
+++ b/build.sh
@@ -1,23 +1,3 @@
 #!/bin/bash
-# Model-output: Claude Opus 5.5
 
-set -e
-
-# lib/ is built from single-file-core with the patches in patches/single-file-core applied. A package
-# manager may link the package from a shared store, so it is replaced by a copy before it is patched,
-# and a marker records which patches the copy has, so that building again does not apply them twice
-CORE_DIR=node_modules/single-file-core
-PATCHES_ID=$(cat patches/single-file-core/*.patch | cksum)
-if [ "$(cat "$CORE_DIR/.single-file-patches" 2>/dev/null)" != "$PATCHES_ID" ]; then
-	if [ -L "$CORE_DIR" ]; then
-		CORE_SOURCE=$(readlink -f "$CORE_DIR")
-		rm "$CORE_DIR"
-		cp -R "$CORE_SOURCE" "$CORE_DIR"
-	fi
-	for PATCH in patches/single-file-core/*.patch; do
-		git apply --directory="$CORE_DIR" --exclude="$CORE_DIR/test/*" "$PATCH"
-	done
-	echo "$PATCHES_ID" > "$CORE_DIR/.single-file-patches"
-fi
-
-npx rollup -c rollup.config.js
+pnpm exec rollup -c rollup.config.js
diff --git a/package.json b/package.json
index 3376a8ab..3386ac50 100644
--- a/package.json
+++ b/package.json
@@ -10,16 +10,12 @@
 	},
 	"type": "module",
 	"dependencies": {
-		"single-file-core": "^1.6.5"
+		"single-file-core": "link:../single-file-core"
 	},
 	"devDependencies": {
 		"@eslint/js": "^10.0.1",
 		"@rollup/plugin-node-resolve": "16.0.3",
-		"@rollup/plugin-terser": "1.0.0",
 		"eslint": "^10.0.0",
 		"rollup": "^4.57.1"
-	},
-	"overrides": {
-		"terser": "^5.15.0"
 	}
 }

===== bf4a29d9 =====
bf4a29d9 AGENTS.md: single-file-core is linked from ../single-file-core; lib/ is not committed
 AGENTS.md | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
commit bf4a29d9460e552a90f917fb2ff1d052a4091a93
Author:     Ivan Kozik <ivan@ludios.org>
AuthorDate: 2026-10-12 00:33:01 +0000
Commit:     Ivan Kozik <ivan@ludios.org>
CommitDate: 2026-10-12 00:33:01 +0000

    AGENTS.md: single-file-core is linked from ../single-file-core; lib/ is not committed
    
    Model-output: Claude Opus 5.5
    
    <prompt>
    
    hi, could you please:
    - reconfigure this to use pnpm instead
    - move the single-file-core patches here to commits on the `prime` branch in ../single-file-core
    - use that local path as a dependency here
    - stop having minified javascript here. if it really needs to be copied into there, it should not be minified. if it doesn't need to be copied at all, that would be even better.
    
    Q: The bundles in lib/ have to exist when the extension loads: content scripts can't be ES modules, so single-file-core has to be bundled. They don't have to be committed, though. Should lib/ stay in git (unminified), or become a gitignored build output?
    A: Gitignore lib/ (Recommended)
    
    </prompt>
    
    <slop>
    
    Done, in two commits here and three in `../single-file-core`. The five reviews are running in the background.
    
    **single-file-core (`prime`):** the three patches are now commits 92f9e9a, 5aab563 and 5a4cb96 (`git am`, so authorship and messages are kept). `prime` was already at `origin/main`, which is v1.6.28 plus two newer upstream commits (d535283, b910278), so the patches sit on top of those. That means `lib/` now also includes those two upstream changes. Patch 0001 conflicted with b910278, which adds a listener for clearing the adopted-stylesheet cache. Both sides only add listeners in `init()`, and the patch's document-open hook re-runs `init()`, so I kept both and the new listener is re-added after `document.open()`. All 99 core suites pass (1765 checks), and eslint is clean.
    
    **This repo:**
    - `build: stop minifying the bundles and tracking lib/`
      - `rollup.config.js` is now a 30-line table with no terser. Its output is byte-identical to the old 180-line config with terser removed.
      - `rollup.config.dev.js` and the `dev` script are gone. They were the same build, unminified, resolving core from `..`, which the link now does.
      - `lib/` is gitignored and removed from git.
    - `build: use pnpm, with single-file-core linked from ../single-file-core`
      - The dependency is now `link:../single-file-core`, and `pnpm-lock.yaml` replaces `package-lock.json`.
      - The terser dependency and override are dropped, and `patches/` is deleted.
      - `build.sh` is back to a single rollup line.
      - `build-extension.sh` runs `pnpm install --frozen-lockfile` and deletes the old source zip before rebuilding it (`zip -r` would otherwise have kept `patches/` and `package-lock.json` inside it).
    
    **Verified:**
    - `./build-extension.sh` runs end to end, and all 19 bundles parse.
    - `node --test` and `pnpm exec eslint src` pass.
    - The Chrome/Firefox harness from the lazy-observers work (`/tmp/sf-lazy/scripts/e2e.js`, four pages) gives identical results for the new unminified `lib/` and for HEAD's minified one.
    
    **Worth knowing:**
    - **Minified code left:** `lib/single-file-zip.min.js` is still minified, because it is single-file-core's vendored zip.js, minified upstream. It is inlined into every self-extracting page, so it should stay small. Rollup copies it as is, including the escapes that keep it ASCII, so terser's `ascii_only` workaround is no longer needed.
    - **Saved pages grow slightly:** core embeds some scripts into saved pages with `Function.toString()`, and those are now unminified. For the infobar script that is about 1.8 KB per page instead of 0.9 KB.
    - **AMO source zip:** it can no longer build on its own, since single-file-core is now a sibling checkout. That only matters if this fork is ever submitted to AMO.
    - **Upstream merges:** upstream changes to `rollup.config.js` will conflict with the table and need re-applying by hand. Fewer lines, more merge work.
    - **Core test setup:** core's tests import `npm:happy-dom@20.14.5` exactly, while its `package.json` says `^20.14.5`. A plain install there gets 20.14.6, and 68 suites then fail to load. I used `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`.
    - **Uncommitted `lib/single-file.js`:** the change in it was a stale build from the 1.6.27 copy pnpm had resolved earlier, and the new build replaced it.
    
    </slop>
    
    Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

diff --git a/AGENTS.md b/AGENTS.md
index 9d105cff..87ca274d 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -9,7 +9,7 @@ checks    = []
 [extra]
 environment = "npm is a stub on this machine; use pnpm, npx, or bun."
 code_conventions = "This repository is a fork of upstream SingleFile, and changes should stay upstreamable: where the rules above differ from the surrounding upstream code (camelCase names, sparse comments, the style in `eslint.config.mjs`), follow the upstream code."
-checks = "The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
+checks = "The page-capture engine is `single-file-core`, linked from `../single-file-core`: change it there, as commits on its `prime` branch, and run its tests there with `deno run --allow-read --allow-run test/run.js` (they pin happy-dom 20.14.5, so install with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`). The bundles in `lib/` are not committed; `./build.sh` rebuilds them from `src/` and single-file-core. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
 -->
 
 # Environment

===== 83225eb3 =====
83225eb3 (HEAD -> prime) AGENTS.md: regenerate from clank-right template (b2c15ee)
 AGENTS.md | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
commit 83225eb32169f758e5e60d8ef046b229131d8ec5
Author:     Ivan Kozik <ivan@ludios.org>
AuthorDate: 2026-10-12 00:33:01 +0000
Commit:     Ivan Kozik <ivan@ludios.org>
CommitDate: 2026-10-12 00:33:01 +0000

    AGENTS.md: regenerate from clank-right template (b2c15ee)

diff --git a/AGENTS.md b/AGENTS.md
index 87ca274d..2f43a014 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -95,7 +95,7 @@ When there are multiple good ways to implement something, especially involving s
 
 # After making changes
 
-The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:
+The page-capture engine is `single-file-core`, linked from `../single-file-core`: change it there, as commits on its `prime` branch, and run its tests there with `deno run --allow-read --allow-run test/run.js` (they pin happy-dom 20.14.5, so install with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`). The bundles in `lib/` are not committed; `./build.sh` rebuilds them from `src/` and single-file-core. Then run:
 
 	node --test
 	pnpm exec eslint src

exec
/run/current-system/sw/bin/zsh -lc 'git diff --check 1518ca78c17c4196590aedaffa52c70d51f273ab && bash -n build.sh build-extension.sh && node --check rollup.config.js' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
exec
/run/current-system/sw/bin/zsh -lc 'pnpm install --frozen-lockfile && ./build.sh && node --test && pnpm exec eslint src' in /home/at/code/chrome/SingleFile
 succeeded in 2842ms:
Already up to date
Done in 195ms using pnpm v11.27.0

single-file-core/single-file.js → lib/single-file.js...
created lib/single-file.js in 560ms

single-file-core/single-file-frames.js → lib/single-file-frames.js...
created lib/single-file-frames.js in 32ms

single-file-core/single-file-bootstrap.js → lib/single-file-bootstrap.js...
created lib/single-file-bootstrap.js in 31ms

single-file-core/single-file-hooks-frames.js → lib/single-file-hooks-frames.js...
created lib/single-file-hooks-frames.js in 11ms

single-file-core/single-file-infobar.js → lib/single-file-infobar.js...
created lib/single-file-infobar.js in 5ms

single-file-core/vendor/zip/z-worker.js → lib/single-file-z-worker.js...
created lib/single-file-z-worker.js in 19ms

single-file-core/vendor/zip/zip.js → lib/single-file-zip.js...
created lib/single-file-zip.js in 94ms

single-file-core/vendor/zip/zip.min.js → lib/single-file-zip.min.js...
created lib/single-file-zip.min.js in 52ms

single-file-core/single-file-archive.js → lib/single-file-archive.js...
created lib/single-file-archive.js in 121ms

single-file-core/single-file-editor-helper.js → lib/single-file-extension-editor-helper.js...
created lib/single-file-extension-editor-helper.js in 339ms

src/core/content/content-bootstrap.js → lib/single-file-extension-bootstrap.js...
created lib/single-file-extension-bootstrap.js in 6ms

src/core/content/content-frames.js → lib/single-file-extension-frames.js...
created lib/single-file-extension-frames.js in 3ms

src/index.js → lib/single-file-extension-core.js...
created lib/single-file-extension-core.js in 4ms

src/core/content/content.js → lib/single-file-extension.js...
created lib/single-file-extension.js in 26ms

src/ui/content/content-ui-editor-web.js → lib/single-file-extension-editor.js...
created lib/single-file-extension-editor.js in 173ms

src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js → lib/chrome-browser-polyfill.js...
created lib/chrome-browser-polyfill.js in 7ms

src/core/bg/index.js → lib/single-file-extension-background.js...
created lib/single-file-extension-background.js in 96ms

src/lib/single-file/background.js → lib/single-file-background.js...
created lib/single-file-background.js in 5ms

src/lib/web-stream/index.js → lib/web-stream.js...
created lib/web-stream.js in 2ms
✔ a raw header block becomes name and value pairs (4.419644ms)
✔ lines separated by a bare newline are accepted (0.110169ms)
✔ a value containing colons is kept whole (0.068049ms)
✔ the trailing blank line that getAllResponseHeaders emits is dropped (0.063019ms)
✔ an empty header block gives no pairs (0.062759ms)
✔ a line with no colon is dropped rather than becoming an empty name (0.060104ms)
✔ surrounding whitespace is trimmed from both the name and the value (0.049724ms)
✔ a header with an empty value keeps its name (0.046017ms)
✔ a repeated header name is not collapsed (0.066416ms)
✔ the shape matches what the MV3 relay produces with [...response.headers] (11.66598ms)
✔ a 404 with no referrer is fetched once (0.618163ms)
✔ a 404 with no referrer leaves nothing behind in the referrers map (3.586443ms)
✔ a 404 with a referrer is retried once so the Referer can be added (0.202013ms)
✔ the retried request id maps to the referrer the listener will inject (0.091333ms)
✔ 401 and 403 retry on the same terms as 404 (0.173469ms)
✔ a status the Referer cannot change is never retried (0.107263ms)
(node:822192) [MODULE_TYPELESS_PACKAGE_JSON] Warning: Module type of file:///home/at/code/chrome/single-file-core/core/helper.js is not specified and it doesn't parse as CommonJS.
Reparsing as ES module because module syntax was detected. This incurs a performance overhead.
To eliminate this warning, add "type": "module" to /home/at/code/chrome/single-file-core/package.json.
(Use `node --trace-warnings ...` to show where the warning was created)
✔ the options preview replaces the same characters as the core helper (1.610996ms)
✔ the default tables are the ones the core helper falls back to (0.623763ms)
✔ a replaced character with no replacement takes the fallback, wherever the table puts it (0.089079ms)
✔ the saved options keep the rows in the order the table shows them (0.1635ms)
✔ the download retry ladder has a lookalike for every character its regexp matches (1.737185ms)
ℹ tests 21
ℹ suites 0
ℹ pass 21
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 69.746537

exec
/run/current-system/sw/bin/zsh -lc "cat README-BUILD.md && printf '\\n-- gitignore base/current --\\n' && git show 1518ca78:.gitignore && printf '\\n-- source zip references --\\n' && rg -n 'singlefile-extension-source|README-BUILD|build-extension|package-lock|pnpm-lock|patches/single-file-core|lib/' . --glob '"'!lib/**'"' --glob '"'!node_modules/**'"' --glob '"'!.git/**'"' --glob '"'!.claude/**'"' | head -300 && printf '\\n-- workflows --\\n' && find .github -type f -maxdepth 3 -print -exec sed -n '1,220p' {} \\; 2>/dev/null" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
# Building the extension

Requirements: Node.js 26, pnpm, the `zip` command, and a checkout of single-file-core (branch `prime`) in `../single-file-core`.

Run:

    ./build-extension.sh

The script runs `pnpm install`, which links `../single-file-core`, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`. To rebuild only the `lib` folder, run `./build.sh`.

## Difference with the published package

The published package differs from this build by one string. The Woleet API key is injected at packaging time. This source contains the placeholder `WOLEET_API_KEY_PLACEHOLDER` in `src/lib/woleet/woleet.js`. The same placeholder appears in the bundled file `lib/single-file-extension-background.js`. Everything else is byte-identical.

-- gitignore base/current --
/.vscode/
**/node_modules/
.idea/
.amo-key
.woleet-key
.staging/
singlefile-extension-*.zip

-- source zip references --
./eslint.config.mjs:6:			"lib/**",
./eslint.config.mjs:7:			"src/lib/readability/**",
./eslint.config.mjs:8:			"src/lib/mhtml-to-html/vendor/**"
./rollup.config.js:5:// [entry point, bundle in lib/, format, global defined by a umd bundle]
./rollup.config.js:22:	["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js", "chrome-browser-polyfill.js", "iife"],
./rollup.config.js:24:	["src/lib/single-file/background.js", "single-file-background.js", "iife"],
./rollup.config.js:25:	["src/lib/web-stream/index.js", "web-stream.js", "iife"]
./rollup.config.js:30:	output: { file: "lib/" + file, format, name },
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:1:I reviewed `c349cd4a..f5b3a590`. The committed `lib/` bundles rebuild byte-for-byte from v1.6.28 plus the two patches. The new Deno suites, `node --test` and `eslint src` all pass.
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:3:I checked three behaviours in headless Firefox against the committed `lib/single-file-hooks-frames.js`:
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:11:    "file": "patches/single-file-core/README.md",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:13:    "summary": "The committed lib/ bundles now depend on locally patched single-file-core, but build-extension.sh still runs `npm ci` and `./build.sh`, which rebuild lib/ from the unpatched registry single-file-core 1.6.28 (pinned in package-lock.json). The source zip also leaves out patches/.",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:14:    "failure_scenario": "Packaging with ./build-extension.sh overwrites the patched bundles, so the shipped zip silently loses both core patches. An AMO reviewer rebuilding from the source zip gets bundles that differ from the committed ones, which breaks README-BUILD.md's 'Everything else is byte-identical' claim. Nothing in the build applies the patches, and the patches are not in the source archive."
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:17:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:23:    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:29:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:35:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:47:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:53:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:59:    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:71:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:77:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:83:    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:95:    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
./build-extension.sh:12:rm -f singlefile-extension-source.zip
./build-extension.sh:13:zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh
./build-extension.sh:27:    sed -i.bak "s|WOLEET_API_KEY_PLACEHOLDER|$WOLEET_API_KEY|" .staging/src/lib/woleet/woleet.js .staging/lib/single-file-extension-background.js
./build-extension.sh:28:    rm -f .staging/src/lib/woleet/woleet.js.bak .staging/lib/single-file-extension-background.js.bak
./build-extension.sh:29:    if ! grep -q "$WOLEET_API_KEY" .staging/lib/single-file-extension-background.js; then
./AGENTS.md:12:checks = "The page-capture engine is `single-file-core`, linked from `../single-file-core`: change it there, as commits on its `prime` branch, and run its tests there with `deno run --allow-read --allow-run test/run.js` (they pin happy-dom 20.14.5, so install with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`). The bundles in `lib/` are not committed; `./build.sh` rebuilds them from `src/` and single-file-core. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
./AGENTS.md:98:The page-capture engine is `single-file-core`, linked from `../single-file-core`: change it there, as commits on its `prime` branch, and run its tests there with `deno run --allow-read --allow-run test/run.js` (they pin happy-dom 20.14.5, so install with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`). The bundles in `lib/` are not committed; `./build.sh` rebuilds them from `src/` and single-file-core. Then run:
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:1:I found 14 issues in `c349cd4a..f5b3a590`. The two most serious: auto-save can lose frames that reopened their own document, and `build-extension.sh` rebuilds `lib/` from unpatched single-file-core, so the release zip ships without either patch. The two patches apply cleanly to v1.6.28 with `git am`. A temporary rebuild from the patched core matched every committed `lib/` bundle byte for byte, and the three new Deno hook tests pass. Patch-file line numbers refer to `patches/single-file-core/*.patch`.
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:6:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:12:    "file": "patches/single-file-core/README.md",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:14:    "summary": "The release build ignores the new patches: build-extension.sh (the package.json 'build' script) runs `npm ci` then `./build.sh`, which rebuilds lib/ from the unpatched single-file-core 1.6.28 in package-lock.json. The source zip also leaves out patches/.",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:15:    "failure_scenario": "Running ./build-extension.sh, as README-BUILD.md says, overwrites the committed patched lib/single-file-*.js with upstream bundles and packages them into singlefile-extension-firefox.zip. The shipped extension silently loses both fixes. README-BUILD.md's claim that the build is 'byte-identical' to the published package is now false, so a reviewer rebuilding from singlefile-extension-source.zip gets different lib/ files."
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:18:    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:24:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:42:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:48:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:54:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:60:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:66:    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
./ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:78:    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
./manifest.json:21:				"lib/chrome-browser-polyfill.js",
./manifest.json:22:				"lib/single-file-frames.js",
./manifest.json:23:				"lib/single-file-extension-frames.js"
./manifest.json:35:				"lib/single-file-hooks-frames.js"
./manifest.json:48:				"lib/web-stream.js",
./manifest.json:49:				"lib/chrome-browser-polyfill.js",
./manifest.json:50:				"lib/single-file-bootstrap.js",
./manifest.json:51:				"lib/single-file-extension-bootstrap.js",
./manifest.json:52:				"lib/single-file-infobar.js"
./manifest.json:127:		"lib/single-file-infobar.js",
./manifest.json:128:		"lib/single-file-extension-editor.js",
./manifest.json:129:		"lib/single-file-extension-editor-helper.js",
./manifest.json:130:		"lib/single-file-zip.min.js",
./manifest.json:131:		"lib/single-file-z-worker.js",
./manifest.json:132:		"lib/web-stream.js",
./manifest.json:133:		"src/lib/readability/Readability.js",
./manifest.json:134:		"src/lib/readability/Readability-readerable.js",
./package.json:8:		"build": "./build-extension.sh",
./README-BUILD.md:7:    ./build-extension.sh
./README-BUILD.md:13:The published package differs from this build by one string. The Woleet API key is injected at packaging time. This source contains the placeholder `WOLEET_API_KEY_PLACEHOLDER` in `src/lib/woleet/woleet.js`. The same placeholder appears in the bundled file `lib/single-file-extension-background.js`. Everything else is byte-identical.
./test/fetch-headers.test.js:13:const { parseHeaders } = await import("../src/lib/single-file/fetch/bg/fetch.js");
./ai-code-reviews/0005-yabson-linear-serialization.patch:3:Target: SingleFile v1.2.4 (src/lib/yabson/yabson.js). Hot on every save that
./ai-code-reviews/0005-yabson-linear-serialization.patch:30:--- a/src/lib/yabson/yabson.js
./ai-code-reviews/0005-yabson-linear-serialization.patch:31:+++ b/src/lib/yabson/yabson.js
./test/fetch-referrer-retry.test.js:53:const { fetchResource, referrers, REQUEST_ID_HEADER_NAME } = await import("../src/lib/single-file/fetch/bg/fetch.js");
./ai-code-reviews/claude.md:13:**0005 — yabson** (`src/lib/yabson/yabson.js`, the transfer path — mandatory on Chromium MV3 since the SW can't fetch content-script blob URLs, see `src/core/common/download.js`): both `serialize()` and `WriteStream.append()` were quadratic (full-result realloc per chunk; full-remaining-input clone per recursion level). Now linear via subarray views + single final assembly. Byte-identical across 15 value types and 128MB payloads; **8714ms → 479ms (18.2x) at 128MB**. This is the biggest real-world win for giant pages.
./ai-code-reviews/audit-2026-09-04/old-patches-status.md:3:The earlier review targeted single-file-core 1.5.84 and SingleFile 1.2.4. The extension now pins single-file-core **1.5.121**. Everything below was re-run against a `git worktree` of core v1.5.121 and the current `src/lib/yabson/yabson.js`. Harness scripts and raw outputs are in [evidence/old-patches/](evidence/old-patches/).
./ai-code-reviews/audit-2026-09-04/old-patches-status.md:13:| 0005 yabson linear serialize/append | EXT/src/lib/yabson/yabson.js | yes, clean | n/a (no tests) | yes, 16/64/128 MB payloads, strings and bytes, round-trips, 23 edge-case values across four chunk sizes | 64 MB string 477 to 213 ms (2.2x); 128 MB string 1830 to 352 ms (5.2x); 128 MB bytes 1401 to 245 ms (5.7x) | still valid, land it |
./src/index.js:24:import * as scripts from "./lib/single-file/core/bg/scripts.js";
./src/index.js:25:import { fetch, frameFetch } from "./lib/single-file/fetch/content/content-fetch.js";
./ai-code-reviews/astra/SingleFile-code-review.md:165:**Source:** `single-file-core/core/lib/processor-helper-inline.js:183-239`.
./ai-code-reviews/astra/SingleFile-code-review.md:185:**Source:** `single-file-core/core/lib/processor-helper-common.js:179-198`.
./ai-code-reviews/astra/SingleFile-code-review.md:203:**Source:** `single-file-core/core/lib/processor-helper-common.js:628-630`.
./ai-code-reviews/astra/SingleFile-code-review.md:703:**Source:** `SingleFile/src/lib/yabson/yabson.js:172-181`; `SingleFile/src/lib/yabson/yabson.js:210-233`; `SingleFile/src/lib/yabson/yabson.js:496-517`; `SingleFile/src/core/common/download.js:140-155`.
./ai-code-reviews/astra/SingleFile-code-review.md:723:**Source:** `SingleFile/src/lib/yabson/yabson.js:246-263`; `SingleFile/src/lib/yabson/yabson.js:522-537`.
./ai-code-reviews/astra/SingleFile-code-review.md:743:**Source:** `SingleFile/src/lib/yabson/yabson.js:354-357`.
./ai-code-reviews/astra/SingleFile-code-review.md:783:**Source:** `SingleFile/src/lib/single-file/fetch/content/content-fetch.js:46-56`; `SingleFile/src/lib/single-file/fetch/content/content-fetch.js:61-123`; `SingleFile/src/lib/single-file/fetch/content/content-fetch.js:171-177`; `single-file-core/core/util.js:293`.
./ai-code-reviews/astra/SingleFile-code-review.md:882:`SingleFile/rollup.config.dev.js:4` resolves modules from the sibling directory. `SingleFile/rollup.config.js:4` resolves from node_modules, and `SingleFile/build-extension.sh` runs npm ci before the production build. Therefore editing the sibling core alone is not evidence that the production extension contains that edit. Package or link the patched dependency deliberately, verify the resolved core version/hash in CI, and test the actual release artifact after source-level tests. This is a build-wiring caveat, not an allegation that the current configuration is inherently wrong.
./ai-code-reviews/astra/findings.json:81:      "single-file-core/core/lib/processor-helper-inline.js:183-239"
./ai-code-reviews/astra/findings.json:97:      "single-file-core/core/lib/processor-helper-common.js:179-198"
./ai-code-reviews/astra/findings.json:113:      "single-file-core/core/lib/processor-helper-common.js:628-630"
./ai-code-reviews/astra/findings.json:551:      "SingleFile/src/lib/yabson/yabson.js:172-181",
./ai-code-reviews/astra/findings.json:552:      "SingleFile/src/lib/yabson/yabson.js:210-233",
./ai-code-reviews/astra/findings.json:553:      "SingleFile/src/lib/yabson/yabson.js:496-517",
./ai-code-reviews/astra/findings.json:570:      "SingleFile/src/lib/yabson/yabson.js:246-263",
./ai-code-reviews/astra/findings.json:571:      "SingleFile/src/lib/yabson/yabson.js:522-537"
./ai-code-reviews/astra/findings.json:587:      "SingleFile/src/lib/yabson/yabson.js:354-357"
./ai-code-reviews/astra/findings.json:620:      "SingleFile/src/lib/single-file/fetch/content/content-fetch.js:46-56",
./ai-code-reviews/astra/findings.json:621:      "SingleFile/src/lib/single-file/fetch/content/content-fetch.js:61-123",
./ai-code-reviews/astra/findings.json:622:      "SingleFile/src/lib/single-file/fetch/content/content-fetch.js:171-177",
./ai-code-reviews/astra/response.md:67:At `core/lib/processor-helper-inline.js:183–239`, the import rewriter looks for AST shapes that do not match the pinned parser’s representation.
./ai-code-reviews/astra/response.md:82:`core/lib/processor-helper-common.js:179–198` recurses through a short whitelist of at-rules rather than all supported declaration-bearing structures.
./ai-code-reviews/astra/response.md:92:At `core/lib/processor-helper-common.js:628–630`, resource discovery recognizes `Url` nodes but not resource-bearing string candidates:
./ai-code-reviews/astra/response.md:108:`SingleFile/src/lib/single-file/fetch/content/content-fetch.js:46–123,171–177`
./ai-code-reviews/astra/response.md:320:**F34**, `SingleFile/src/lib/yabson/yabson.js:246–263`.
./ai-code-reviews/astra/response.md:328:**F35**, `SingleFile/src/lib/yabson/yabson.js:354–357`.
./ai-code-reviews/astra/response.md:377:**F33**, `SingleFile/src/lib/yabson/yabson.js:172–181,210–233,496–517`.
./src/core/content/content.js:27:import { fetch, frameFetch } from "./../../lib/single-file/fetch/content/content-fetch.js";
./src/core/content/content.js:30:import * as yabson from "./../../lib/yabson/yabson.js";
./src/core/content/content-frames.js:24:import "./../../lib/single-file/fetch/content/content-fetch.js";
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/README.md:3:Produced on 2026-09-04/05 against a `git worktree` of single-file-core v1.5.121 with patches 0001, 0002, 0004 and the rebased 0003 applied, and against `src/lib/yabson/yabson.js` with 0005 applied.
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:27: lib/single-file-bootstrap.js                       |   2 +-
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:28: lib/single-file-extension-bootstrap.js             |   2 +-
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:29: lib/single-file-extension-editor-helper.js         |   2 +-
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:30: lib/single-file-extension.js                       |   2 +-
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:31: lib/single-file-frames.js                          |   2 +-
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:32: lib/single-file-hooks-frames.js                    |   2 +-
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:33: lib/single-file.js                                 |   2 +-
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:36: patches/single-file-core/README.md                 |   3 +
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:43:/run/current-system/sw/bin/zsh -lc 'for dir in / /home /home/at /home/at/code /home/at/code/chrome /home/at/code/chrome/SingleFile; do for file in AGENTS.override.md AGENTS.md; do if test -f "$dir/$file"; then echo "--- $dir/$file"; cat "$dir/$file"; fi; done; done; find src lib patches -name AGENTS.md -o -name AGENTS.override.md; git diff c349cd4a119000274428debbeca4f942277e8aec -- src patches/single-file-core/README.md; cat package.json' in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:57:checks = "The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:143:The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:204:diff --git a/patches/single-file-core/README.md b/patches/single-file-core/README.md
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:208:+++ b/patches/single-file-core/README.md
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:210:+The bundles in `lib/` built from single-file-core are built from v1.6.28 with these patches
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:264: import { fetch, frameFetch } from "./../../lib/single-file/fetch/content/content-fetch.js";
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:334:		"build": "./build-extension.sh",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:354:/run/current-system/sw/bin/zsh -lc "sed -n '1,240p' patches/single-file-core/0001-Stop-observing-the-document-before-a-capture.patch; sed -n '1,250p' patches/single-file-core/0002-Track-intersection-observers-without-retaining-them.patch; rg --files test*; ls -ld node_modules/single-file-core; cat build.sh; rg -n 'setCancelSaveShortcut|onStartPage|cancelSave|onEndPage' src/core/content/content.js src/ui/content/content-ui.js" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:356:sed: can't read patches/single-file-core/0001-Stop-observing-the-document-before-a-capture.patch: No such file or directory
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:357:sed: can't read patches/single-file-core/0002-Track-intersection-observers-without-retaining-them.patch: No such file or directory
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:393:/run/current-system/sw/bin/zsh -lc "ls patches/single-file-core; sed -n '1,250p' patches/single-file-core/0001*; sed -n '1,260p' patches/single-file-core/0002*; sed -n '1,290p' src/core/content/content.js; sed -n '20,165p' src/ui/content/content-ui.js; cat rollup.config.js" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:934:import { fetch, frameFetch } from "./../../lib/single-file/fetch/content/content-fetch.js";
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:937:import * as yabson from "./../../lib/yabson/yabson.js";
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1358:		file: "lib/single-file.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1368:		file: "lib/single-file-frames.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1378:		file: "lib/single-file-bootstrap.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1388:		file: "lib/single-file-hooks-frames.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1397:		file: "lib/single-file-infobar.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1406:		file: "lib/single-file-z-worker.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1415:		file: "lib/single-file-zip.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1425:		file: "lib/single-file-zip.min.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1439:		file: "lib/single-file-archive.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1449:		file: "lib/single-file-extension-bootstrap.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1456:		file: "lib/single-file-extension-frames.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1463:		file: "lib/single-file-extension-core.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1471:		file: "lib/single-file-extension.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1478:		file: "lib/single-file-extension-editor.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1487:		file: "lib/single-file-extension-editor-helper.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1495:	input: ["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js"],
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1497:		file: "lib/chrome-browser-polyfill.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1504:		file: "lib/single-file-extension-background.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1510:	input: ["src/lib/single-file/background.js"],
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1512:		file: "lib/single-file-background.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1517:	input: ["src/lib/web-stream/index.js"],
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1519:		file: "lib/web-stream.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1525:/run/current-system/sw/bin/zsh -lc "sed -n '235,420p' patches/single-file-core/0001*; sed -n '100,185p' patches/single-file-core/0002*; rg -n '"'^diff|''^'"\\+.*(test|assert)|"'^@@'"' patches/single-file-core/0001* patches/single-file-core/0002*; cat manifest.json | head -125; ls -al | head -45" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1799:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:25:diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1800:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:29:@@ -92,9 +92,13 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1801:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:45:@@ -374,12 +378,13 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1802:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:65:@@ -499,64 +504,55 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1803:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:168:diff --git a/test/sfz-harness/intersection-observer-hook.js b/test/sfz-harness/intersection-observer-hook.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1804:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:172:+++ b/test/sfz-harness/intersection-observer-hook.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1805:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:173:@@ -0,0 +1,236 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1806:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:404:+	globalThis.fetch = () => Promise.reject(new Error("the hook test makes no request"));
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1807:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:35:diff --git a/core/helper.js b/core/helper.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1808:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:39:@@ -136,7 +136,6 @@ const crypto = globalThis.crypto;
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1809:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:47:@@ -241,14 +240,8 @@ function getPosterDataURI(canvasElement) {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1810:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:62:diff --git a/processors/frame-tree/content/content-frame-tree.js b/processors/frame-tree/content/content-frame-tree.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1811:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:66:@@ -64,7 +64,6 @@ const top = globalThis.top;
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1812:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:74:@@ -87,9 +86,11 @@ if (TOP_WINDOW) {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1813:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:87:diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1814:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:91:@@ -45,11 +45,12 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1815:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:108:@@ -88,19 +89,21 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1816:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:132:@@ -118,9 +121,42 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1817:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:175:@@ -407,7 +443,7 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1818:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:184:@@ -426,7 +462,7 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1819:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:193:@@ -439,8 +475,9 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1820:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:205:@@ -451,7 +488,7 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1821:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:214:@@ -620,24 +657,61 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1822:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:288:diff --git a/processors/hooks/content/content-hooks-frames.js b/processors/hooks/content/content-hooks-frames.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1823:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:292:@@ -35,65 +35,15 @@ const BLOCK_STORAGE_START_EVENT = "single-file-block-storage-start";
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1824:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:362:@@ -105,12 +55,32 @@ export {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1825:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:397:diff --git a/test/capture/content-scripts-load.js b/test/capture/content-scripts-load.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1826:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:401:+++ b/test/capture/content-scripts-load.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1827:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:402:@@ -0,0 +1,32 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1828:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:435:diff --git a/test/capture/dom.js b/test/capture/dom.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1829:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:438:+++ b/test/capture/dom.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1830:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:439:@@ -1,7 +1,7 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1831:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:451:@@ -26,9 +26,9 @@ globalThis.window = globalThis;
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1832:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:464:diff --git a/test/sfz-harness/document-open-hook.js b/test/sfz-harness/document-open-hook.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1833:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:468:+++ b/test/sfz-harness/document-open-hook.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1834:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:469:@@ -0,0 +1,213 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1835:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:679:+	globalThis.fetch = () => Promise.reject(new Error("the hook test makes no request"));
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1836:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:683:diff --git a/test/sfz-harness/font-face-hook.js b/test/sfz-harness/font-face-hook.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1837:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:686:+++ b/test/sfz-harness/font-face-hook.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1838:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:687:@@ -32,39 +32,48 @@
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1839:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:750:@@ -72,37 +81,78 @@ check("the replaced FontFace still looks native",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1840:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:846:@@ -116,8 +166,9 @@ function check(label, condition) {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1841:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:858:@@ -136,11 +187,38 @@ function installStubs() {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1842:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:897:@@ -150,17 +228,13 @@ function installStubs() {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1863:				"lib/chrome-browser-polyfill.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1864:				"lib/single-file-frames.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1865:				"lib/single-file-extension-frames.js"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1877:				"lib/single-file-hooks-frames.js"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1890:				"lib/web-stream.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1891:				"lib/chrome-browser-polyfill.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1892:				"lib/single-file-bootstrap.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1893:				"lib/single-file-extension-bootstrap.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1894:				"lib/single-file-infobar.js"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1978:-rw-r----- 1 at at   612 Sep  4 21:03 README-BUILD.md
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1982:-rwxr-x--- 1 at at  1460 Oct 11 07:07 build-extension.sh
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1990:-rw-r----- 1 at at 54112 Oct 11 07:07 package-lock.json
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2001:/run/current-system/sw/bin/zsh -lc "git diff c349cd4a119000274428debbeca4f942277e8aec >/tmp/singlefile-review.diff; node --test; ls /home/at/code/chrome; command -v google-chrome; command -v pnpm; rg -n 'frameTree|getAsync|executeScript|single-file-frames|ON_INIT_USERSCRIPT' src/core/bg src/lib/single-file src/core/content/content-frames.js; sed -n '470,685p' patches/single-file-core/0001*" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2056:src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js:493:				executeScript: (tabId, details) => new Promise((resolve, reject) => {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2057:src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js:494:					nativeAPI.tabs.executeScript(tabId, details, () => {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2058:src/lib/single-file/core/bg/scripts.js:36:	"lib/single-file-frames.js"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2059:src/lib/single-file/core/bg/scripts.js:50:			await browser.tabs.executeScript(tabId, { code: frameScript, allFrames: true, matchAboutBlank: true, runAt: "document_start" });
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2060:src/lib/single-file/core/bg/scripts.js:57:		await browser.tabs.executeScript(tabId, { code: contentScript, allFrames: false, runAt: "document_idle" });
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2061:src/lib/single-file/core/bg/scripts.js:65:			await browser.tabs.executeScript(tabId, { code: "document.documentElement.dataset.requestedFrameId = true", frameId: options.frameId, matchAboutBlank: true, runAt: "document_start" });
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2062:src/lib/single-file/frame-tree/bg/frame-tree.js:27:	if (message.method == "singlefile.frameTree.initResponse" || message.method == "singlefile.frameTree.ackInitRequest") {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2283:/run/current-system/sw/bin/zsh -lc "sed -n '24,110p' src/lib/single-file/core/bg/scripts.js; rg -n 'getAsync|onInitCapture|ON_INIT_CAPTURE|WAIT_FOR_USER|onEndPage' src/core/content/content.js; sed -n '300,430p' src/core/content/content.js; cat test/filename-replacement.test.js | head -75; sed -n '685,846p' patches/single-file-core/0001*" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2290:	"lib/web-stream.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2291:	"lib/chrome-browser-polyfill.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2292:	"lib/single-file.js"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2296:	"lib/chrome-browser-polyfill.js",
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2297:	"lib/single-file-frames.js"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2742:/run/current-system/sw/bin/zsh -lc "git log --oneline -4; head -c 400 lib/single-file-hooks-frames.js; printf '\\n'; command -v deno; command -v nix; ls /tmp | head -30" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2783:/run/current-system/sw/bin/zsh -lc "git -C /tmp/singlefile-core-review apply --check /home/at/code/chrome/SingleFile/patches/single-file-core/0001*; rg -n 'initUserScriptHandler|onInitUserScript|initDoc|waitForUserScript' /tmp/singlefile-core-review/core/helper.js; sed -n '235,320p' /tmp/singlefile-core-review/core/helper.js; sed -n '25,120p' /tmp/singlefile-core-review/processors/hooks/content/content-hooks-frames-web.js; sed -n '90,220p' /tmp/singlefile-core-review/processors/frame-tree/content/content-frame-tree.js; cat /tmp/singlefile-core-review/package.json; cat README-BUILD.md" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3126:		"bump-commit": "git commit -m \"bump up version\" package.json package-lock.json"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3148:    ./build-extension.sh
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3154:The published package differs from this build by one string. The Woleet API key is injected at packaging time. This source contains the placeholder `WOLEET_API_KEY_PLACEHOLDER` in `src/lib/woleet/woleet.js`. The same placeholder appears in the bundled file `lib/single-file-extension-background.js`. Everything else is byte-identical.
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3157:/run/current-system/sw/bin/zsh -lc "git -C /tmp/singlefile-core-review apply /home/at/code/chrome/SingleFile/patches/single-file-core/0001* /home/at/code/chrome/SingleFile/patches/single-file-core/0002*; rg -n 'getFontsData|getWorkletsData|initUserScriptHandler|init\\(|onMessage|open' /tmp/singlefile-core-review/single-file*.js /tmp/singlefile-core-review/processors/frame-tree/content/content-frame-tree.js /tmp/singlefile-core-review/core/helper.js; sed -n '270,450p' /tmp/singlefile-core-review/processors/frame-tree/content/content-frame-tree.js; cat /tmp/singlefile-core-review/single-file-bootstrap.js; cat /tmp/singlefile-core-review/single-file-hooks-frames.js; sed -n '175,405p' patches/single-file-core/0002*" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3679:/run/current-system/sw/bin/zsh -lc "rg -n 'frameTree|getAsync|getSync|save|inject' src/core/content/content-bootstrap.js src/core/content/content-autosave.js src/core/bg/autosave.js src/core/bg/*.js src/lib/single-file/core/bg/*.js /tmp/singlefile-core-review/single-file.js; sed -n '1,190p' src/core/content/content-autosave.js; cat /tmp/singlefile-core-review/single-file-frames.js; sed -n '1,90p' /tmp/singlefile-core-review/single-file.js; deno run --allow-read /tmp/singlefile-core-review/test/sfz-harness/document-open-hook.js; deno run --allow-read /tmp/singlefile-core-review/test/sfz-harness/font-face-hook.js; deno run --allow-read /tmp/singlefile-core-review/test/sfz-harness/intersection-observer-hook.js" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3689:src/lib/single-file/core/bg/scripts.js:42:	inject
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3690:src/lib/single-file/core/bg/scripts.js:45:async function inject(tabId, options) {
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4108:/run/current-system/sw/bin/zsh -lc "rg -n 'frameTree|getAsync|getSync|init|autoSave' src/core/content/content-bootstrap.js; rg -n 'single-file-on-init|on-init-user-script|on-init-capture' . --glob '"'!lib/**'"' --glob '"'!ai-code-reviews/**'"' --glob '"'!patches/**'"' --glob '"'!.claude/**'"'; sed -n '240,290p' /tmp/singlefile-core-review/core/helper.js; rg -n 'frameTree|getAsync|getSync|autoSave|pageInfo' src -g '*bootstrap*'; sed -n '130,190p' src/core/bg/business.js; rg -n 'single-file-bootstrap|request-fetch-supported|getFontsData' /tmp/singlefile-core-review/test" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4647:1	1	lib/single-file-bootstrap.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4648:1	1	lib/single-file-extension-bootstrap.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4649:1	1	lib/single-file-extension-editor-helper.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4650:1	1	lib/single-file-extension.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4651:1	1	lib/single-file-frames.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4652:1	1	lib/single-file-hooks-frames.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4653:1	1	lib/single-file.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4654:924	0	patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4655:412	0	patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4656:3	0	patches/single-file-core/README.md
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4662:/run/current-system/sw/bin/zsh -lc "mkdir -p /tmp/singlefile-browser-review; git show c349cd4a119000274428debbeca4f942277e8aec:lib/single-file.js >/tmp/singlefile-browser-review/old-core.js; git show c349cd4a119000274428debbeca4f942277e8aec:lib/single-file-frames.js >/tmp/singlefile-browser-review/old-frames.js; python3 - <<'PY'
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4743:rg -o -n '</script["'^>]*>'"' lib/single-file.js | head -5; deno eval 'const p = await import(\"npm:puppeteer-core\"); console.log(typeof p.default.launch)'" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4844:  await page.addScriptTag({path:version==='old'?'/tmp/singlefile-browser-review/old-core.js':'/home/at/code/chrome/SingleFile/lib/single-file.js'});
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4846:  await frame.addScriptTag({path:version==='"'old'?'/tmp/singlefile-browser-review/old-frames.js':'/home/at/code/chrome/SingleFile/lib/single-file-frames.js'});
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4935:/run/current-system/sw/bin/zsh -lc "rg -n 'ON_INIT_USERSCRIPT_EVENT|ON_INIT_CAPTURE_EVENT|WAIT_FOR_USERSCRIPT' /tmp/singlefile-core-review/core/helper.js; rg -n 'User.?Script|userscript|user script' README.MD faq.md known-issues.md /tmp/singlefile-core-review/test --glob '*.js' --glob '*.md' | head -60; sed -n '1,80p' build-extension.sh; git diff c349cd4a119000274428debbeca4f942277e8aec -- AGENTS.md | head -40; pnpm exec eslint src" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4956:zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json package-lock.json _locales src rollup*.js eslint.config.mjs build-extension.sh build.sh
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4970:    sed -i.bak "s|WOLEET_API_KEY_PLACEHOLDER|$WOLEET_API_KEY|" .staging/src/lib/woleet/woleet.js .staging/lib/single-file-extension-background.js
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4971:    rm -f .staging/src/lib/woleet/woleet.js.bak .staging/lib/single-file-extension-background.js.bak
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4972:    if ! grep -q "$WOLEET_API_KEY" .staging/lib/single-file-extension-background.js; then
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5001:+checks = "The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5026:/run/current-system/sw/bin/zsh -lc "rg -n -A12 -B2 'node_modules/single-file-core' package-lock.json; sed -n '108,122p' README.MD; nl -ba patches/single-file-core/0001* | sed -n '44,87p'; nl -ba patches/single-file-core/README.md; nl -ba AGENTS.md | sed -n '88,101p'; git status --short" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5102:     1	The bundles in `lib/` built from single-file-core are built from v1.6.28 with these patches
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5115:    98	The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5121:?? pnpm-lock.yaml
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5123:2026-10-11T08:07:29.164888Z ERROR codex_core::tools::router: error=exec_command failed: CreateProcess { message: "Rejected(\"`/run/current-system/sw/bin/zsh -lc \\\"rm -f pnpm-lock.yaml; curl -L -s https://raw.githubusercontent.com/wiki/gildas-lormeau/SingleFile/How-to-execute-a-user-script-before-a-page-is-saved.md | head -170; git show c349cd4a119000274428debbeca4f942277e8aec:lib/single-file-bootstrap.js >/tmp/singlefile-browser-review/old-bootstrap.js; cat >/tmp/singlefile-browser-review/user-script-test.js <…929 chars truncated…ld'?'/tmp/singlefile-browser-review/old-core.js':'/home/at/code/chrome/SingleFile/lib/single-file.js'});\\n console.log(version,'after manual-save script reinjection',await page.evaluate(()=>typeof globalThis._singleFile_waitForUserScript));\\n await page.close();\\n}\\n} finally {await browser.close();}\\nJS\\ndeno run -A --node-modules-dir=auto user-script-test.js\\\"` rejected: rm -f style commands are not permitted. Use a safer approach\")" }
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5127:p=Path('pnpm-lock.yaml')
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5131:curl -L -s https://raw.githubusercontent.com/wiki/gildas-lormeau/SingleFile/How-to-execute-a-user-script-before-a-page-is-saved.md | head -170; git show c349cd4a119000274428debbeca4f942277e8aec:lib/single-file-bootstrap.js >/tmp/singlefile-browser-review/old-bootstrap.js" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5267: await page.addScriptTag({path:version==='old'?'/tmp/singlefile-browser-review/old-bootstrap.js':'/home/at/code/chrome/SingleFile/lib/single-file-bootstrap.js'});
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5271: await page.addScriptTag({path:version==='old'?'/tmp/singlefile-browser-review/old-core.js':'/home/at/code/chrome/SingleFile/lib/single-file.js'});
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5285:/run/current-system/sw/bin/zsh -lc "curl -L -s https://registry.npmjs.org/single-file-core/-/single-file-core-1.6.28.tgz >/tmp/singlefile-browser-review/core-registry.tgz; tar -xOf /tmp/singlefile-browser-review/core-registry.tgz package/processors/hooks/content/content-hooks-frames-web.js | rg -n 'MutationObserver|new MutationObserver|observedElements|Reflect.construct'; nl -ba README-BUILD.md | head -26; nl -ba build-extension.sh | head -23; nl -ba package-lock.json | sed -n '1582,1588p'; git status --short" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5302:     7	    ./build-extension.sh
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5308:    13	The published package differs from this build by one string. The Woleet API key is injected at packaging time. This source contains the placeholder `WOLEET_API_KEY_PLACEHOLDER` in `src/lib/woleet/woleet.js`. The same placeholder appears in the bundled file `lib/single-file-extension-background.js`. Everything else is byte-identical.
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5320:    12	zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json package-lock.json _locales src rollup*.js eslint.config.mjs build-extension.sh build.sh
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5343:/run/current-system/sw/bin/zsh -lc "tar -xOf /tmp/singlefile-browser-review/core-registry.tgz package/processors/hooks/content/content-hooks-frames-web.js | sed -n '38,72p'; git log --oneline c349cd4a119000274428debbeca4f942277e8aec -6; git show c349cd4a119000274428debbeca4f942277e8aec:lib/single-file-hooks-frames.js | grep -o 'size-adjust' | head; git -C /tmp/singlefile-core-review show --format='%s' --no-patch HEAD" in /home/at/code/chrome/SingleFile
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5399: const code=await Deno.readTextFile(version==='old'?'/tmp/singlefile-browser-review/old-bootstrap.js':'/home/at/code/chrome/SingleFile/lib/single-file-bootstrap.js');
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5419:- [P2] Restore reopened-frame listeners before autosaving — /home/at/code/chrome/SingleFile/patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:81-83
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5422:- [P2] Preserve userscript initialization across document reopening — /home/at/code/chrome/SingleFile/patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:53-58
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5425:- [P2] Apply the core patches in the normal extension build — /home/at/code/chrome/SingleFile/patches/single-file-core/README.md:2-3
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5426:  When using the documented `./build-extension.sh` workflow, its `npm ci` reinstalls the unpatched registry dependency before Rollup runs, replacing even a previously configured symlink. Neither build script applies these patches, so packaging overwrites the committed core bundles with the old observer implementations. Apply the patches after dependency installation so regular builds preserve the patched-core/bundle invariant described in [AGENTS.md:98](AGENTS.md#L98).
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5431:- [P2] Restore reopened-frame listeners before autosaving — /home/at/code/chrome/SingleFile/patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:81-83
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5434:- [P2] Preserve userscript initialization across document reopening — /home/at/code/chrome/SingleFile/patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:53-58
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5437:- [P2] Apply the core patches in the normal extension build — /home/at/code/chrome/SingleFile/patches/single-file-core/README.md:2-3
./ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5438:  When using the documented `./build-extension.sh` workflow, its `npm ci` reinstalls the unpatched registry dependency before Rollup runs, replacing even a previously configured symlink. Neither build script applies these patches, so packaging overwrites the committed core bundles with the old observer implementations. Apply the patches after dependency installation so regular builds preserve the patched-core/bundle invariant described in [AGENTS.md:98](AGENTS.md#L98).
./src/core/common/download.js:26:import * as yabson from "./../../lib/yabson/yabson.js";
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:2:    at exports.createStylesheet (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/helpers/stylesheets.js:37:21)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:3:    at HTMLStyleElementImpl._updateAStyleBlock (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:68:5)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:4:    at HTMLStyleElementImpl._poppedOffStackOfOpenElements (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:42:10)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:5:    at JSDOMParse5Adapter.onItemPop (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/browser/parser/html.js:175:43)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:13:    at exports.createStylesheet (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/helpers/stylesheets.js:37:21)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:14:    at HTMLStyleElementImpl._updateAStyleBlock (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:68:5)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:15:    at HTMLStyleElementImpl._poppedOffStackOfOpenElements (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:42:10)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:16:    at JSDOMParse5Adapter.onItemPop (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/browser/parser/html.js:175:43)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:24:    at exports.createStylesheet (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/helpers/stylesheets.js:37:21)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:25:    at HTMLStyleElementImpl._updateAStyleBlock (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:68:5)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:26:    at HTMLStyleElementImpl._poppedOffStackOfOpenElements (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:42:10)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:27:    at JSDOMParse5Adapter.onItemPop (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/browser/parser/html.js:175:43)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:35:    at exports.createStylesheet (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/helpers/stylesheets.js:37:21)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:36:    at HTMLStyleElementImpl._updateAStyleBlock (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:68:5)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:37:    at HTMLStyleElementImpl._poppedOffStackOfOpenElements (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:42:10)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:38:    at JSDOMParse5Adapter.onItemPop (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/browser/parser/html.js:175:43)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:46:    at exports.createStylesheet (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/helpers/stylesheets.js:37:21)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:47:    at HTMLStyleElementImpl._updateAStyleBlock (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:68:5)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:48:    at HTMLStyleElementImpl._poppedOffStackOfOpenElements (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:42:10)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:49:    at JSDOMParse5Adapter.onItemPop (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/browser/parser/html.js:175:43)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:57:    at exports.createStylesheet (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/helpers/stylesheets.js:37:21)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:58:    at HTMLStyleElementImpl._updateAStyleBlock (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:68:5)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:59:    at HTMLStyleElementImpl._poppedOffStackOfOpenElements (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:42:10)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:60:    at JSDOMParse5Adapter.onItemPop (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/browser/parser/html.js:175:43)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:68:    at exports.createStylesheet (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/helpers/stylesheets.js:37:21)
./ai-code-reviews/audit-2026-09-04/evidence/old-patches/out-html-minifier-50k.txt:69:    at HTMLStyleElementImpl._updateAStyleBlock (file:///home/at/.cache/deno/npm/registry.npmjs.org/jsdom/25.0.1/lib/jsdom/living/nodes/HTMLStyleElement-impl.js:68:5)

-- workflows --
.github/ISSUE_TEMPLATE/feature_request.md
---
name: Feature request
about: Suggest an idea for this project
labels: 'feature request'
---

**Is your feature request related to a problem? Please describe.**
<!-- A clear and concise description of what the problem is. Ex. I'm always frustrated when [...] -->


**Describe the solution you'd like**
<!-- A clear and concise description of what you want to happen. -->


**Describe alternatives you've considered (optional)**
<!-- A clear and concise description of any alternative solutions or features you've considered. -->


**Additional context (optional)**
<!-- Add any other context or screenshots about the feature request here. -->
.github/ISSUE_TEMPLATE/bug_report.md
---
name: Bug report
about: Create a report to help us improve

---
<!--
For questions, please create or update a thread here: 
https://github.com/gildas-lormeau/SingleFile/discussions

Please ensure that you do not find an answer before reporting the issue:
 - in the FAQ: https://github.com/gildas-lormeau/SingleFile/blob/master/faq.md
 - in the list of known issues: https://github.com/gildas-lormeau/SingleFile#known-issues
 - in the help page embedded in the extension
-->

**Describe the bug**
<!-- A clear and concise description of what the bug is. -->

**To Reproduce**
Steps to reproduce the behavior:
1. Go to '...'
2. Click on '....'
3. Scroll down to '....'
4. See error

**Expected behavior**
<!-- A clear and concise description of what you expected to happen. -->

**Screenshots**
<!-- If applicable, add screenshots to help explain your problem. -->

**Environment**
 - OS: [e.g. Win10 Pro, Ubuntu 18.04.1, Android 7.1.2]
 - Browser: [e.g. Chrome, Firefox]
 - Version: [e.g. 64]

**Additional context**
<!-- Add any other context about the problem here. -->
.github/workflows/ci.yml
name: CI

on:
  push:
    branches: [master]
  pull_request:
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-26.04
    timeout-minutes: 15
    steps:
      -
        name: Checkout sources
        uses: actions/checkout@v5
      -
        name: Set up Node.js
        uses: actions/setup-node@v5
        with:
          node-version: 26
          cache: npm
      -
        name: Install dependencies
        run: npm ci
      -
        name: Run linter
        run: npx eslint .
      -
        name: Run the unit tests
        run: npm test
      -
        name: Build the extension packages
        run: ./build-extension.sh
      # the checked-in files in lib/ must be exactly what the sources produce
      -
        name: Check the committed build output
        run: git diff --exit-code
      # this file is inlined into every self-extracting page, which declares
      # windows-1252, so one non-ASCII character in it is re-decoded there and the
      # CP437 table it carries is shifted, which mangles the entry names read
      # through it (single-file-core doc/singlefile-archive.md, 2.1 and 5.8). terser
      # emits the shortest form unless told otherwise, so a rollup config that loses
      # ascii_only reintroduces this silently
      -
        name: Check the inlined zip build is pure ASCII
        run: |
          strays=$(LC_ALL=C tr -d '\11\12\15\40-\176' < lib/single-file-zip.min.js | wc -c)
          if [ "$strays" -ne 0 ]; then
            echo "lib/single-file-zip.min.js holds $strays bytes outside printable ASCII"
            exit 1
          fi
      # the repository and the packages built without WOLEET_API_KEY must stay keyless
      -
        name: Check the Woleet API key stays out of the repository
        run: |
          grep -q WOLEET_API_KEY_PLACEHOLDER src/lib/woleet/woleet.js
          grep -q WOLEET_API_KEY_PLACEHOLDER lib/single-file-extension-background.js
          if git grep -q "eyJhbGciOiJIUzI1NiJ9" -- ':!.github'; then
            echo "a committed file contains a JWT"
            exit 1
          fi
          unzip -p singlefile-extension-firefox.zip lib/single-file-extension-background.js | grep -q WOLEET_API_KEY_PLACEHOLDER
.github/workflows/publish.yml
name: Publish

on:
  release:
    types: [published]
  workflow_dispatch:
    inputs:
      dry_run:
        description: Validate the build and the store credentials without submitting
        type: boolean
        default: true

permissions:
  contents: write

concurrency:
  group: publish

jobs:
  publish:
    runs-on: ubuntu-26.04
    timeout-minutes: 30
    steps:
      -
        name: Checkout sources
        uses: actions/checkout@v5
      -
        name: Set up Node.js
        uses: actions/setup-node@v5
        with:
          node-version: 26
          cache: npm
      -
        name: Check the credentials are configured
        env:
          WOLEET_API_KEY: ${{ secrets.WOLEET_API_KEY }}
          MOZILLA_JWT_ISSUER: ${{ secrets.MOZILLA_JWT_ISSUER }}
          MOZILLA_JWT_SECRET: ${{ secrets.MOZILLA_JWT_SECRET }}
        run: |
          test -n "$WOLEET_API_KEY"
          test -n "$MOZILLA_JWT_ISSUER"
          test -n "$MOZILLA_JWT_SECRET"
      -
        name: Check the release tag matches the manifest version
        if: github.event_name == 'release'
        run: |
          tag="${{ github.event.release.tag_name }}"
          version=$(jq -r .version manifest.json)
          if [ "${tag#v}" != "$version" ]; then
            echo "release tag $tag does not match manifest version $version"
            exit 1
          fi
      -
        name: Build the extension packages
        env:
          WOLEET_API_KEY: ${{ secrets.WOLEET_API_KEY }}
        run: ./build-extension.sh
      # the store package must carry the injected key, the source zip the placeholder
      -
        name: Check the Woleet API key injection
        run: |
          if unzip -p singlefile-extension-firefox.zip lib/single-file-extension-background.js | grep -q WOLEET_API_KEY_PLACEHOLDER; then
            echo "the packaged extension still contains the placeholder"
            exit 1
          fi
          unzip -p singlefile-extension-source.zip src/lib/woleet/woleet.js | grep -q WOLEET_API_KEY_PLACEHOLDER
      # authenticated read-only call, run in dry runs too, so an expired or wrong
      # credential is caught before a release depends on it
      -
        name: Check the AMO credentials
        env:
          MOZILLA_JWT_ISSUER: ${{ secrets.MOZILLA_JWT_ISSUER }}
          MOZILLA_JWT_SECRET: ${{ secrets.MOZILLA_JWT_SECRET }}
        run: |
          # stray whitespace pasted around the stored secrets breaks the signature
          MOZILLA_JWT_ISSUER=$(printf %s "$MOZILLA_JWT_ISSUER" | tr -d "[:space:]")
          MOZILLA_JWT_SECRET=$(printf %s "$MOZILLA_JWT_SECRET" | tr -d "[:space:]")
          jwt=$(node --input-type=module -e '
            import crypto from "node:crypto";
            const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
            const now = Math.floor(Date.now() / 1000);
            const data = encode({ alg: "HS256", typ: "JWT" }) + "." +
              encode({ iss: process.env.MOZILLA_JWT_ISSUER, jti: crypto.randomUUID(), iat: now, exp: now + 300 });
            console.log(data + "." + crypto.createHmac("sha256", process.env.MOZILLA_JWT_SECRET).update(data).digest("base64url"));
          ')
          status=$(curl -s -o response.json -w "%{http_code}" -H "Authorization: JWT $jwt" https://addons.mozilla.org/api/v5/accounts/profile/)
          if [ "$status" != "200" ]; then
            echo "AMO authentication failed (HTTP $status)"
            # the error detail says whether the issuer is unknown or the signature
            # is wrong, without exposing any credential
            jq .detail response.json
            exit 1
          fi
      # fails early if a web-ext update ever renames an option used below
      -
        name: Check the web-ext sign options
        run: |
          help=$(npx --yes web-ext@8 sign --help)
          for option in --channel --api-key --api-secret --amo-metadata --upload-source-code --approval-timeout; do
            if ! echo "$help" | grep -q -- "$option"; then
              echo "web-ext sign no longer supports $option"
              exit 1
            fi
          done
      -
        name: Attach the packages to the release
        if: github.event_name == 'release'
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh release upload "${{ github.event.release.tag_name }}" singlefile-extension-firefox.zip singlefile-extension-source.zip --clobber
      -
        name: Submit to addons.mozilla.org
        if: github.event_name == 'release' || !inputs.dry_run
        env:
          MOZILLA_JWT_ISSUER: ${{ secrets.MOZILLA_JWT_ISSUER }}
          MOZILLA_JWT_SECRET: ${{ secrets.MOZILLA_JWT_SECRET }}
        run: |
          MOZILLA_JWT_ISSUER=$(printf %s "$MOZILLA_JWT_ISSUER" | tr -d "[:space:]")
          MOZILLA_JWT_SECRET=$(printf %s "$MOZILLA_JWT_SECRET" | tr -d "[:space:]")
          rm -rf .amo-package
          unzip -q singlefile-extension-firefox.zip -d .amo-package
          cat > amo-metadata.json << 'EOF'
          {
            "version": {
              "approval_notes": "Build instructions are in README-BUILD.md in the source archive. The published package differs from the built source by one string: the Woleet API key, injected at packaging time (the source contains the placeholder WOLEET_API_KEY_PLACEHOLDER). Everything else is byte-identical when built with build-extension.sh (Node.js 26; the script runs npm ci and rollup)."
            }
          }
          EOF
          npx --yes web-ext@8 sign \
            --source-dir .amo-package \
            --channel listed \
            --api-key "$MOZILLA_JWT_ISSUER" \
            --api-secret "$MOZILLA_JWT_SECRET" \
            --upload-source-code singlefile-extension-source.zip \
            --amo-metadata amo-metadata.json \
            --approval-timeout 0
.github/FUNDING.yml
custom: https://www.paypal.me/glormeau
liberapay: gildas

2026-10-12T00:34:55.591411Z ERROR codex_core::tools::router: error=exec_command failed: CreateProcess { message: "Rejected(\"`/run/current-system/sw/bin/zsh -lc \\\"set -o pipefail\\nrm -rf /tmp/sf-review-clean /tmp/sf-source-review\\nmkdir /tmp/sf-review-clean\\ngit archive HEAD | tar -x -C /tmp/sf-review-clean\\nprintf '%s\\\\\\\\n' '-- clean checkout pnpm install --'\\n(cd /tmp/sf-review-clean && pnpm install --frozen-lockfile) 2>&1; status=\\\"'$?; echo \\\"status=$status\\\"\\nprintf '\\\"'%s\\\\\\\\n' '-- clean checkout npm ci --'\\n(cd /tmp/sf-review-clean && npm ci) 2>&1; status=\\\"'$?; echo \\\"status=$status\\\"\\nexit 0'` rejected: rm -f style commands are not permitted. Use a safer approach\")" }
exec
/run/current-system/sw/bin/zsh -lc 'd=$(mktemp -d /tmp/sf-review-clean.XXXXXX)
git archive HEAD | tar -x -C "$d"
printf '"'%s\\n' \"dir="'$d" '"'-- clean checkout pnpm install --'
(cd \""'$d" && pnpm install --frozen-lockfile) 2>&1
status=$?
echo "status=$status"
exit 0' in /home/at/code/chrome/SingleFile
 exited 1 in 637ms:
dir=/tmp/sf-review-clean.uaPHPP
-- clean checkout pnpm install --
✓ Lockfile passes supply-chain policies (verified 3m ago)
Lockfile is up to date, resolution step is skipped
Progress: resolved 1, reused 0, downloaded 0, added 0
Packages: +95
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
Packages are cloned from the content-addressable store to the virtual store.
  Content-addressable store is at: /tmp/.pnpm-store/v11
  Virtual store is at:             node_modules/.pnpm
Progress: resolved 95, reused 87, downloaded 8, added 95, done

dependencies:
+ single-file-core 0.0.0 <- ../single-file-core

devDependencies:
+ @eslint/js 10.0.1
+ @rollup/plugin-node-resolve 16.0.3
+ eslint 10.12.0
+ rollup 4.64.4

Done in 715ms using pnpm v11.27.0
zsh:5: read-only variable: status

exec
/run/current-system/sw/bin/zsh -lc 'ls -ld /tmp/single-file-core /tmp/sf-review-clean.uaPHPP/node_modules/single-file-core 2>/dev/null; readlink -f /tmp/sf-review-clean.uaPHPP/node_modules/single-file-core 2>/dev/null; d=$(mktemp -d /var/tmp/sf-review-clean.XXXXXX); git archive HEAD | tar -x -C "$d"; printf '"'%s\\n' \"dir="'$d" '"'-- no sibling pnpm install --'; (cd \""'$d" && pnpm install --frozen-lockfile); code=$?; echo "exit=$code"; exit 0' in /home/at/code/chrome/SingleFile
 succeeded in 1654ms:
lrwxrwxrwx 1 at at 22 Oct 12 00:35 /tmp/sf-review-clean.uaPHPP/node_modules/single-file-core -> ../../single-file-core
/tmp/single-file-core
dir=/var/tmp/sf-review-clean.Wvnar3
-- no sibling pnpm install --
✓ Lockfile passes supply-chain policies (verified 3m ago)
Lockfile is up to date, resolution step is skipped
Progress: resolved 1, reused 0, downloaded 0, added 0
Packages: +95
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
Packages are cloned from the content-addressable store to the virtual store.
  Content-addressable store is at: /var/tmp/.pnpm-store/v11
  Virtual store is at:             node_modules/.pnpm
Progress: resolved 95, reused 0, downloaded 77, added 77
Progress: resolved 95, reused 0, downloaded 95, added 95, done

dependencies:
+ single-file-core 0.0.0 <- ../single-file-core

devDependencies:
+ @eslint/js 10.0.1
+ @rollup/plugin-node-resolve 16.0.3
+ eslint 10.12.0
+ rollup 4.64.4

Done in 1.7s using pnpm v11.27.0
exit=0

exec
/run/current-system/sw/bin/zsh -lc 'd=/var/tmp/sf-review-clean.Wvnar3; ls -l "$d/node_modules/single-file-core"; readlink -f "$d/node_modules/single-file-core" || true; test -e "$d/node_modules/single-file-core"; echo "exists=$?"; (cd "$d" && ./build.sh); code=$?; echo "build_exit=$code"' in /home/at/code/chrome/SingleFile
 succeeded in 121ms:
lrwxrwxrwx 1 at at 22 Oct 12 00:35 /var/tmp/sf-review-clean.Wvnar3/node_modules/single-file-core -> ../../single-file-core
/var/tmp/single-file-core
exists=1

single-file-core/single-file.js → lib/single-file.js...
[!] RollupError: Could not resolve entry module "single-file-core/single-file.js".
    at getRollupError (/var/tmp/sf-review-clean.Wvnar3/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/parseAst.js:300:41)
    at Object.error (/var/tmp/sf-review-clean.Wvnar3/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/parseAst.js:296:42)
    at ModuleLoader.loadEntryModule (/var/tmp/sf-review-clean.Wvnar3/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/rollup.js:23906:32)
    at async Promise.all (index 0)


build_exit=1

exec
/run/current-system/sw/bin/zsh -lc 'git -C ../single-file-core remote -v && git -C ../single-file-core branch -vv && git remote -v && git branch -vv' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
origin	https://github.com/gildas-lormeau/single-file-core (fetch)
origin	https://github.com/gildas-lormeau/single-file-core (push)
  main  b910278 [origin/main] keep the serialised adopted stylesheet text for one capture only
* prime 5a4cb96 announce reopened documents and harden the page-world records
origin	https://github.com/gildas-lormeau/SingleFile (fetch)
origin	https://github.com/gildas-lormeau/SingleFile (push)
  master                  c349cd4a [origin/master] bump up version
* prime                   83225eb3 AGENTS.md: regenerate from clank-right template (b2c15ee)
  worktree-lazy-observers ad32ee05 listen to the cancel shortcut only while a page is saved
  worktree-ts-port        9e7db141 Merge pull request #1984 from NickWick13/patch-2

exec
/run/current-system/sw/bin/zsh -lc "find .claude -maxdepth 3 -type f -printf '%p %s\\n' -exec sed -n '1,220p' {} \\; 2>/dev/null | head -1000; printf '\\n-- recent processes --\\n'; ps aux | rg 'codex review|claude.*code-review' | rg -v rg || true" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
.claude/worktrees/ts-port/.git 63
gitdir: /home/at/code/chrome/SingleFile/.git/worktrees/ts-port
.claude/worktrees/ts-port/bun.lock 42173
{
  "lockfileVersion": 1,
  "configVersion": 0,
  "workspaces": {
    "": {
      "name": "single-file",
      "dependencies": {
        "single-file-core": "1.5.121",
      },
      "devDependencies": {
        "@eslint/js": "^10.0.1",
        "@rollup/plugin-node-resolve": "16.0.3",
        "@rollup/plugin-terser": "1.0.0",
        "@types/chrome": "^0.2.8",
        "@types/firefox-webext-browser": "^143.0.0",
        "@types/node": "^26.4.1",
        "esbuild": "^0.28.2",
        "eslint": "^10.0.0",
        "rollup": "^4.57.1",
        "rollup-plugin-esbuild": "^6.2.1",
        "typescript": "7.0.2",
      },
    },
  },
  "overrides": {
    "terser": "^5.15.0",
  },
  "packages": {
    "@esbuild/aix-ppc64": ["@esbuild/aix-ppc64@0.28.2", "", { "os": "aix", "cpu": "ppc64" }, "sha512-XExcO+dvLKvVtNTibSTBej1NCAbaGhWn9Ww1ZPx80qsahhPFe/8jgWP0IchNe0F3HwkU7n8ejhH8bjonqht8mQ=="],

    "@esbuild/android-arm": ["@esbuild/android-arm@0.28.2", "", { "os": "android", "cpu": "arm" }, "sha512-kXXoiPVVGQcnIYGOeaovwOURpniDBpSq4A03qkQ+BMQqtGG6HYap3xne9C1O1yo4TR3qxlCX5IqqmX6fFo2Lqg=="],

    "@esbuild/android-arm64": ["@esbuild/android-arm64@0.28.2", "", { "os": "android", "cpu": "arm64" }, "sha512-5YfKeeI8qWfBZIX+u2xZC3Zlb3Os/gLS2sbEKM+I4ZOcsWmHS2WLysCcQZDAFRslDUU5Oiq44gf6PYN1vGwG5A=="],

    "@esbuild/android-x64": ["@esbuild/android-x64@0.28.2", "", { "os": "android", "cpu": "x64" }, "sha512-O387ite7SzUyCcy3JQX4P4bLtEA7bLLkx+esve5JHnyYfNTxcVpXZo9jhdB0lTKN44gztELTdU7nS8Nr16Fs1Q=="],

    "@esbuild/darwin-arm64": ["@esbuild/darwin-arm64@0.28.2", "", { "os": "darwin", "cpu": "arm64" }, "sha512-n4KqkOQrraxHJcgjM1RvwbigfQKIKJVpM7xp+KsxiyUSrRdIXnt73VhrPAx0fV44hgfmIVKjxMN9J1t5jySVkw=="],

    "@esbuild/darwin-x64": ["@esbuild/darwin-x64@0.28.2", "", { "os": "darwin", "cpu": "x64" }, "sha512-uq6suIWYP37qzGddBKPw5QEQPi6HiLGsO7UmkpfyaYNQ3D+rN6w6WfwH+nuqcGXWvawGwxOEroO4YGnFh95azw=="],

    "@esbuild/freebsd-arm64": ["@esbuild/freebsd-arm64@0.28.2", "", { "os": "freebsd", "cpu": "arm64" }, "sha512-n+I0BTSRIoy+d6RPKnEVwql5UwBJolytvY4mAOIEJorKlqgPII8ix6slVVrfZ5Tnj7glIZvloylbB/EJPMWEXw=="],

    "@esbuild/freebsd-x64": ["@esbuild/freebsd-x64@0.28.2", "", { "os": "freebsd", "cpu": "x64" }, "sha512-78XJTJkvPs0kz2w61301PJjXl4g7q3JqiYMZ/M/yVI73EHBrCRTgkhu9oqG7vPqq+a/yadEW8aD+agKlk5xrmg=="],

    "@esbuild/linux-arm": ["@esbuild/linux-arm@0.28.2", "", { "os": "linux", "cpu": "arm" }, "sha512-XlDnu2q5yoqems+xay6wSAcg9DDD7K9RLKZEBOMZm3ckNpJBvOX20tSfby8KfrrhINDyv9V2YVZKY/SpoGJI8w=="],

    "@esbuild/linux-arm64": ["@esbuild/linux-arm64@0.28.2", "", { "os": "linux", "cpu": "arm64" }, "sha512-pW4AC0P3it8c7do9MVM4p51FzHzdM/TZrerurgRcHJ2WTa1VQ1CIq18xncfpBJw4ojkiZZrKW2yIBWBP92j6Ug=="],

    "@esbuild/linux-ia32": ["@esbuild/linux-ia32@0.28.2", "", { "os": "linux", "cpu": "ia32" }, "sha512-CYbnj78HsIeA+DhgUKgFCfvNsTHFhMMrinUrMZpDXJXKN8T3XViTZ/+wtHeVxEWY8ewSzTFN+nRmSwO2tZaLUQ=="],

    "@esbuild/linux-loong64": ["@esbuild/linux-loong64@0.28.2", "", { "os": "linux", "cpu": "none" }, "sha512-buwkd8nsph4R+ajRvw0qM5Hja/TXQow3ptzWO2EbG/cqcIkHloRrdlBtQlshyYGTNFvfkfJ5tpPLVkY4DtsPfQ=="],

    "@esbuild/linux-mips64el": ["@esbuild/linux-mips64el@0.28.2", "", { "os": "linux", "cpu": "none" }, "sha512-ZVykbDyk7519VwiNb9Lcj9m8XM6v5V9uKPvrEMkkEedVewf+0itkhahp4HDpgERXhwLRpWFypsGbG/J8s0QjJA=="],

    "@esbuild/linux-ppc64": ["@esbuild/linux-ppc64@0.28.2", "", { "os": "linux", "cpu": "ppc64" }, "sha512-CAXl+Dtd9UUuJd8pKKdwh6MLm3MUMiqMPmhZ3tTSXPqfyQ3vDl6R5hZdZ/kYojK4ofXtdfSv1tFq8XzWx3heNQ=="],

    "@esbuild/linux-riscv64": ["@esbuild/linux-riscv64@0.28.2", "", { "os": "linux", "cpu": "none" }, "sha512-GeXCej4IQtU1B+QlDV8W/RRvbzI3O/Stss+/bCXv4lZls5WGRtu2a+3JkA3i4qIUlMXpcHebWpF8AkJhATowuA=="],

    "@esbuild/linux-s390x": ["@esbuild/linux-s390x@0.28.2", "", { "os": "linux", "cpu": "s390x" }, "sha512-3H1weTYZPxt/WOhByszQZybS9w5lKzUn1FDMsgEChbHWQwHYQQRfBxgCcZvPhjHfKyJjIievvMmEUawJrdY9Dg=="],

    "@esbuild/linux-x64": ["@esbuild/linux-x64@0.28.2", "", { "os": "linux", "cpu": "x64" }, "sha512-4xTZr1FUmSoQW4XIWmit3tzQrUTZM+N3P0XV8xROKYF50XfI7xeO90+1bZvNwxIufQ9hDQVRJH5YhgPVF8A/HQ=="],

    "@esbuild/netbsd-arm64": ["@esbuild/netbsd-arm64@0.28.2", "", { "os": "none", "cpu": "arm64" }, "sha512-sSATRjPeDBg3pdgHoQfoYBob11Kk1FGa9lui5RIHZCoCkJa9QKlvl3/vKz2usCmYYjs7ymJR/2Nnsqe+Hjt5nw=="],

    "@esbuild/netbsd-x64": ["@esbuild/netbsd-x64@0.28.2", "", { "os": "none", "cpu": "x64" }, "sha512-lqnzCV+mM0gIADaKihiCg6ifgfU2L3h5E33rNQBN1Y4MaVGnzryzmvvf7UHxprpQdE8hpqLolJ9Rl+SkIRDpyw=="],

    "@esbuild/openbsd-arm64": ["@esbuild/openbsd-arm64@0.28.2", "", { "os": "openbsd", "cpu": "arm64" }, "sha512-AL2qJILH7lNjrDmCQDvdxMfAUIv8KMNZOvrwAQ8i8//ntL9FflhOyMJ8OZSMBb8/AWXe3/5v5S20y3zCoZWKoQ=="],

    "@esbuild/openbsd-x64": ["@esbuild/openbsd-x64@0.28.2", "", { "os": "openbsd", "cpu": "x64" }, "sha512-QtiuPytchRyC4rwUKhexJdQKvDuZ6hWloi3igqPQNUJCS1/v9EiO3UTOXR6A3FoMo4fnAKbWJdqaIwhOzh8qEw=="],

    "@esbuild/openharmony-arm64": ["@esbuild/openharmony-arm64@0.28.2", "", { "os": "none", "cpu": "arm64" }, "sha512-WkhYDmpTjLvGlScA1rwjRUmhl4k8oXR3cIbtqWmELgU/dFeHHlEllxDvdWcNJV9rbzCexB5vz8gtNewWLgCT7Q=="],

    "@esbuild/sunos-x64": ["@esbuild/sunos-x64@0.28.2", "", { "os": "sunos", "cpu": "x64" }, "sha512-GPMSkTOtMnv2U2F8gxe4Io6qmVs+YKyp832Etqqxr0hFngmXQ3rzwytelm3GIn7T4VviRUlf3sOgBOiTdvaf7g=="],

    "@esbuild/win32-arm64": ["@esbuild/win32-arm64@0.28.2", "", { "os": "win32", "cpu": "arm64" }, "sha512-PIhhEkE9uPBleRBrQEJpUn7MBnibZzbGzYWPmY3x+YoVg/95zbjB4CxPPOQ8l5tYYM4mMaCthF8/1DIfBQQyWQ=="],

    "@esbuild/win32-ia32": ["@esbuild/win32-ia32@0.28.2", "", { "os": "win32", "cpu": "ia32" }, "sha512-YmJbfTlvU7Sdn9BB+4PRES4oB6pxgS37MAONj+hBr/cpXS1aBPKXxNnDbu+QCWPj0o9dgyxeq79g6c5P8KeuYA=="],

    "@esbuild/win32-x64": ["@esbuild/win32-x64@0.28.2", "", { "os": "win32", "cpu": "x64" }, "sha512-5ebpxr3nWMzrL/rnUI755Jkuee0bHL/Gq0WTF9lvcpv73wAp5eu8MfBUgWK9bhWvZjj7yX8etf/8tI8Ney695g=="],

    "@eslint-community/eslint-utils": ["@eslint-community/eslint-utils@4.10.1", "", { "dependencies": { "eslint-visitor-keys": "^3.4.3" }, "peerDependencies": { "eslint": "^6.0.0 || ^7.0.0 || >=8.0.0" } }, "sha512-cuadcxVFE8sDK6iWJbs8Sn0av2Nrh2QSGQhVlBW9AaAHqHwjWsZHT8LJ4hFGPh7ASBV2deFdM7H/DPjulmh8rg=="],

    "@eslint-community/regexpp": ["@eslint-community/regexpp@4.12.2", "", {}, "sha512-EriSTlt5OC9/7SXkRSCAhfSxxoSUgBm33OH+IkwbdpgoqsSsUg7y3uh+IICI/Qg4BBWr3U2i39RpmycbxMq4ew=="],

    "@eslint/config-array": ["@eslint/config-array@0.23.5", "", { "dependencies": { "@eslint/object-schema": "^3.0.5", "debug": "^4.3.1", "minimatch": "^10.2.4" } }, "sha512-Y3kKLvC1dvTOT+oGlqNQ1XLqK6D1HU2YXPc52NmAlJZbMMWDzGYXMiPRJ8TYD39muD/OTjlZmNJ4ib7dvSrMBA=="],

    "@eslint/config-helpers": ["@eslint/config-helpers@0.7.0", "", { "dependencies": { "@eslint/core": "^1.2.1" } }, "sha512-DObd/KKUsU+FaFv4PLxSRenpXfQWmPXXP3pPZ6/K1PCrMu2vQpMDMuQe/BqYeoLcz8ro0bVDF1RxOJgfVEdhUw=="],

    "@eslint/core": ["@eslint/core@1.2.1", "", { "dependencies": { "@types/json-schema": "^7.0.15" } }, "sha512-MwcE1P+AZ4C6DWlpin/OmOA54mmIZ/+xZuJiQd4SyB29oAJjN30UW9wkKNptW2ctp4cEsvhlLY/CsQ1uoHDloQ=="],

    "@eslint/js": ["@eslint/js@10.0.1", "", { "peerDependencies": { "eslint": "^10.0.0" } }, "sha512-zeR9k5pd4gxjZ0abRoIaxdc7I3nDktoXZk2qOv9gCNWx3mVwEn32VRhyLaRsDiJjTs0xq/T8mfPtyuXu7GWBcA=="],

    "@eslint/object-schema": ["@eslint/object-schema@3.0.5", "", {}, "sha512-vqTaUEgxzm+YDSdElad6PiRoX4t8VGDjCtt05zn4nU810UIx/uNEV7/lZJ6KwFThKZOzOxzXy48da+No7HZaMw=="],

    "@eslint/plugin-kit": ["@eslint/plugin-kit@0.7.2", "", { "dependencies": { "@eslint/core": "^1.2.1", "levn": "^0.4.1" } }, "sha512-+CNAzxglkrpNf/kKywqQfk74QjtceuOE7Qm+AF8miRvPF/wmmK5+OJOgVh3AVTT3RP2mH3+FOaxlE5v72owk0A=="],

    "@humanfs/core": ["@humanfs/core@0.19.2", "", { "dependencies": { "@humanfs/types": "^0.15.0" } }, "sha512-UhXNm+CFMWcbChXywFwkmhqjs3PRCmcSa/hfBgLIb7oQ5HNb1wS0icWsGtSAUNgefHeI+eBrA8I1fxmbHsGdvA=="],

    "@humanfs/node": ["@humanfs/node@0.16.8", "", { "dependencies": { "@humanfs/core": "^0.19.2", "@humanfs/types": "^0.15.0", "@humanwhocodes/retry": "^0.4.0" } }, "sha512-gE1eQNZ3R++kTzFUpdGlpmy8kDZD/MLyHqDwqjkVQI0JMdI1D51sy1H958PNXYkM2rAac7e5/CnIKZrHtPh3BQ=="],

    "@humanfs/types": ["@humanfs/types@0.15.0", "", {}, "sha512-ZZ1w0aoQkwuUuC7Yf+7sdeaNfqQiiLcSRbfI08oAxqLtpXQr9AIVX7Ay7HLDuiLYAaFPu8oBYNq/QIi9URHJ3Q=="],

    "@humanwhocodes/module-importer": ["@humanwhocodes/module-importer@1.0.1", "", {}, "sha512-bxveV4V8v5Yb4ncFTT3rPSgZBOpCkjfK0y4oVVVJwIuDVBRMDXrPyXRL988i5ap9m9bnyEEjWfm5WkBmtffLfA=="],

    "@humanwhocodes/retry": ["@humanwhocodes/retry@0.4.3", "", {}, "sha512-bV0Tgo9K4hfPCek+aMAn81RppFKv2ySDQeMoSZuvTASywNTnVJCArCZE2FWqpvIatKu7VMRLWlR1EazvVhDyhQ=="],

    "@jridgewell/gen-mapping": ["@jridgewell/gen-mapping@0.3.13", "", { "dependencies": { "@jridgewell/sourcemap-codec": "^1.5.0", "@jridgewell/trace-mapping": "^0.3.24" } }, "sha512-2kkt/7niJ6MgEPxF0bYdQ6etZaA+fQvDcLKckhy1yIQOzaoKjBBjSj63/aLVjYE3qhRt5dvM+uUyfCg6UKCBbA=="],

    "@jridgewell/resolve-uri": ["@jridgewell/resolve-uri@3.1.2", "", {}, "sha512-bRISgCIjP20/tbWSPWMEi54QVPRZExkuD9lJL+UIxUKtwVJA8wW1Trb1jMs1RFXo1CBTNZ/5hpC9QvmKWdopKw=="],

    "@jridgewell/source-map": ["@jridgewell/source-map@0.3.11", "", { "dependencies": { "@jridgewell/gen-mapping": "^0.3.5", "@jridgewell/trace-mapping": "^0.3.25" } }, "sha512-ZMp1V8ZFcPG5dIWnQLr3NSI1MiCU7UETdS/A0G8V/XWHvJv3ZsFqutJn1Y5RPmAPX6F3BiE397OqveU/9NCuIA=="],

    "@jridgewell/sourcemap-codec": ["@jridgewell/sourcemap-codec@1.5.5", "", {}, "sha512-cYQ9310grqxueWbl+WuIUIaiUaDcj7WOq5fVhEljNVgRfOUhY9fy2zTvfoqWsnebh8Sl70VScFbICvJnLKB0Og=="],

    "@jridgewell/trace-mapping": ["@jridgewell/trace-mapping@0.3.31", "", { "dependencies": { "@jridgewell/resolve-uri": "^3.1.0", "@jridgewell/sourcemap-codec": "^1.4.14" } }, "sha512-zzNR+SdQSDJzc8joaeP8QQoCQr8NuYx2dIIytl1QeBEZHJ9uW6hebsrYgbz8hJwUQao3TWCMtmfV8Nu1twOLAw=="],

    "@napi-rs/lzma-linux-x64-gnu": ["@napi-rs/lzma-linux-x64-gnu@1.5.1", "", { "os": "linux", "cpu": "x64" }, "sha512-oTXEIha4SsuXdTA4Iyskj0kpdx2yVXdhd75c2v3xGrHFfVMsbhTPZU/nMPL4sWKo4pBHm3aucLaqGlF696dTyQ=="],

    "@rollup/plugin-node-resolve": ["@rollup/plugin-node-resolve@16.0.3", "", { "dependencies": { "@rollup/pluginutils": "^5.0.1", "@types/resolve": "1.20.2", "deepmerge": "^4.2.2", "is-module": "^1.0.0", "resolve": "^1.22.1" }, "peerDependencies": { "rollup": "^2.78.0||^3.0.0||^4.0.0" } }, "sha512-lUYM3UBGuM93CnMPG1YocWu7X802BrNF3jW2zny5gQyLQgRFJhV1Sq0Zi74+dh/6NBx1DxFC4b4GXg9wUCG5Qg=="],

    "@rollup/plugin-terser": ["@rollup/plugin-terser@1.0.0", "", { "dependencies": { "serialize-javascript": "^7.0.3", "smob": "^1.0.0", "terser": "^5.17.4" }, "peerDependencies": { "rollup": "^2.0.0||^3.0.0||^4.0.0" } }, "sha512-FnCxhTBx6bMOYQrar6C8h3scPt8/JwIzw3+AJ2K++6guogH5fYaIFia+zZuhqv0eo1RN7W1Pz630SyvLbDjhtQ=="],

    "@rollup/pluginutils": ["@rollup/pluginutils@5.4.0", "", { "dependencies": { "@types/estree": "^1.0.0", "estree-walker": "^2.0.2", "picomatch": "^4.0.2" }, "peerDependencies": { "rollup": "^1.20.0||^2.0.0||^3.0.0||^4.0.0" } }, "sha512-MfPp06CjRLfXQ3wY0R8vJDYBy/MvVcc9OulEfR0B8Iv9ko+GCNaRZ+EpJYFl27LhKsZK0o420sYCRHCjfCgeUg=="],

    "@rollup/rollup-android-arm-eabi": ["@rollup/rollup-android-arm-eabi@4.63.0", "", { "os": "android", "cpu": "arm" }, "sha512-70TeIFezKKy65LgAVyQh+w94/gjWhvPWaLaGGeMEgVrPkQhuj/M5bAYYZzIFUj9Y69oHyTm5Um/R6gcLh4A8JA=="],

    "@rollup/rollup-android-arm64": ["@rollup/rollup-android-arm64@4.63.0", "", { "os": "android", "cpu": "arm64" }, "sha512-YC86tYIHK6M1IV+wbzO+Bxk8RCBr6ZyWYgWxUCzaZD8mc8rrFoIJDNzDrkHBYRc/wKdrsIXmm6/F7NzrAO+OrA=="],

    "@rollup/rollup-darwin-arm64": ["@rollup/rollup-darwin-arm64@4.63.0", "", { "os": "darwin", "cpu": "arm64" }, "sha512-oI+ECtUcli0y0fi4xpW82GdPIXdTkI8G8DSjG2LRuw09fPAGykaWYH/hXxiKuTxiAjiPSTIIuYUqof5Z2hShWw=="],

    "@rollup/rollup-darwin-x64": ["@rollup/rollup-darwin-x64@4.63.0", "", { "os": "darwin", "cpu": "x64" }, "sha512-NwV+1s7TiKrMe4owHyKB/dTLD7ZJD0YEBEhIz+hvav1Cu1GReJjF+rsdNwjzENQeIAbE/CoNiaAc5Vz2h5DPAA=="],

    "@rollup/rollup-freebsd-arm64": ["@rollup/rollup-freebsd-arm64@4.63.0", "", { "os": "freebsd", "cpu": "arm64" }, "sha512-tWtHBTu5gOPK4u4Urtk4qAHW3zZ9rQAmbssO8gp7ELvGTGI3aCiq6NqyTQ0PCIg7KbHJF2UkGDDs77YZGxfjCA=="],

    "@rollup/rollup-freebsd-x64": ["@rollup/rollup-freebsd-x64@4.63.0", "", { "os": "freebsd", "cpu": "x64" }, "sha512-2qPoJiwTvtHQ27NnYvTnsgk8laXWYuVmNESG8WFZBcEPKLfZ3I27qBJarjVRQtwGeYyRfq5ZowHXih9lm2BItw=="],

    "@rollup/rollup-linux-arm-gnueabihf": ["@rollup/rollup-linux-arm-gnueabihf@4.63.0", "", { "os": "linux", "cpu": "arm" }, "sha512-FQwsTRvLNuHoTdICABJQfbPUSEueISGmnpT06tXTMpfprf5NiKLSXKA0A+w45wJnCmZAnzgqBwbt6ARFuyOi5w=="],

    "@rollup/rollup-linux-arm-musleabihf": ["@rollup/rollup-linux-arm-musleabihf@4.63.0", "", { "os": "linux", "cpu": "arm" }, "sha512-BBVTXziw8mY1a4ZbWME9tZyfzqXCDPqaC7Z3heQ29p5dkvXzwL0NwelO8zLa8c3RBKvl3YTuSnBgsBhYBtwjIw=="],

    "@rollup/rollup-linux-arm64-gnu": ["@rollup/rollup-linux-arm64-gnu@4.63.0", "", { "os": "linux", "cpu": "arm64" }, "sha512-w2Iyy9+RqKwx3d9qWMKsJg0FfRBsY0/pXNv0mCQ3ueRvJI6+QAScfD4nrMlzFLs2HNVW6Ew+mtZfDl9b7Ew5/Q=="],

    "@rollup/rollup-linux-arm64-musl": ["@rollup/rollup-linux-arm64-musl@4.63.0", "", { "os": "linux", "cpu": "arm64" }, "sha512-YK++KtrFRHYE0P6/RtYEAy9t8F37znP+K03RrIuLPYOL6SVlObRumf/0OE4V/h63xL9DwkWbNssZfmA9hawuDA=="],

    "@rollup/rollup-linux-loong64-gnu": ["@rollup/rollup-linux-loong64-gnu@4.63.0", "", { "os": "linux", "cpu": "none" }, "sha512-aBfOG6fP7YkkPmTqPwufRJeFyz7WPpECv9XNbnsk9+vg7rxdih0lbtEel7jcRng4LZrrmU3FfitCFyEj4BWDWg=="],

    "@rollup/rollup-linux-loong64-musl": ["@rollup/rollup-linux-loong64-musl@4.63.0", "", { "os": "linux", "cpu": "none" }, "sha512-LGaHEOeHNAag9VuS1Crs5DFg4RrU9MPi2nVnNJk9DTePx/B6RRYKVmrIXt2h7YOJlwjaFJ6lwtFDliZxScTLrQ=="],

    "@rollup/rollup-linux-ppc64-gnu": ["@rollup/rollup-linux-ppc64-gnu@4.63.0", "", { "os": "linux", "cpu": "ppc64" }, "sha512-jClvk+J0FC3b7Udvegiw5/4hErbHtmsNsQgENnKXDWtNCJXsJYZH5WURvu7imDOO38xYml24eeh5x3A04ppwCw=="],

    "@rollup/rollup-linux-ppc64-musl": ["@rollup/rollup-linux-ppc64-musl@4.63.0", "", { "os": "linux", "cpu": "ppc64" }, "sha512-0OJlaGK+8+B777Ql5okIpD7ua5Ro9+VB9Ve0OKa28OQJZ1RbuUBVNHK/e3pr4BROqsyPl1JrPO1ZxJseCNffcA=="],

    "@rollup/rollup-linux-riscv64-gnu": ["@rollup/rollup-linux-riscv64-gnu@4.63.0", "", { "os": "linux", "cpu": "none" }, "sha512-Ygsx+HoNH7afwi1bTIXbnTvVnsO+zurPLSYxybV1hHFVU72OWOCl6v05ql/z0hkpAPx+DK7Kn9Bi7MayCcjLTA=="],

    "@rollup/rollup-linux-riscv64-musl": ["@rollup/rollup-linux-riscv64-musl@4.63.0", "", { "os": "linux", "cpu": "none" }, "sha512-pDQxtMGb+OvG3fLwR2OkZlSd47hW+kWg4BYMG/++sR6RqorQccwPTDsxda5hPwiIeIErAnCF9ma3SAU06bdQtQ=="],

    "@rollup/rollup-linux-s390x-gnu": ["@rollup/rollup-linux-s390x-gnu@4.63.0", "", { "os": "linux", "cpu": "s390x" }, "sha512-0BnUG9mS8I4SSHr3XsxVhuCMEiu+rX61xxZF5vujso4LaiAGFZFxvDjg6Xn6tLPNTUAfuCvQYas4LMQMVsKRSQ=="],

    "@rollup/rollup-linux-x64-gnu": ["@rollup/rollup-linux-x64-gnu@4.63.0", "", { "os": "linux", "cpu": "x64" }, "sha512-Adu/VttB1dpPNW+FEacrZ+xVm9tFty84+RrFzsqlFaPxoJB+9XXyDGtp5dCOoBwGBIEVH0To7lExFXEx0BIF4A=="],

    "@rollup/rollup-linux-x64-musl": ["@rollup/rollup-linux-x64-musl@4.63.0", "", { "os": "linux", "cpu": "x64" }, "sha512-NQ3bDvjUbFKmP23671xUlXtKmqVsUBd6M4PQCvbmNtOy06hnQIdKHy8oG/6S3R/S6He1JgPk6A5VT+prAJMYEw=="],

    "@rollup/rollup-openbsd-x64": ["@rollup/rollup-openbsd-x64@4.63.0", "", { "os": "openbsd", "cpu": "x64" }, "sha512-u2eDAl4+0aFvA13GxlGBtTI3SS3sdgwgtV0HyjZ0QaQVCgNE+jqNGey+GtxWiq+wxr/UycAx/OnfJzApCFamvA=="],

    "@rollup/rollup-openharmony-arm64": ["@rollup/rollup-openharmony-arm64@4.63.0", "", { "os": "none", "cpu": "arm64" }, "sha512-XvRb5vfW3wAZQ+ZUG21AnHHDKtNcw99eigzEhjr//NZ3u7SoBaPP0seSc7FgP7p1epAEdAoZckMW9WY/+4w70w=="],

    "@rollup/rollup-win32-arm64-msvc": ["@rollup/rollup-win32-arm64-msvc@4.63.0", "", { "os": "win32", "cpu": "arm64" }, "sha512-iZPmniy4kNBf5yo2RezbkYNNK5HPbXE9+g+twnbqSng7dtLEJy1SKoxiE/ni4FDacjyuZpEeb9U054N4EoKHYw=="],

    "@rollup/rollup-win32-ia32-msvc": ["@rollup/rollup-win32-ia32-msvc@4.63.0", "", { "os": "win32", "cpu": "ia32" }, "sha512-mFBBd+LF37fnE8JnYUOH+imj0aPFPK30vpar4ehJkgnLj9sZn8ZxiRENmLtgIwxK7TC8klF6N57fxdNBwQoqOA=="],

    "@rollup/rollup-win32-x64-gnu": ["@rollup/rollup-win32-x64-gnu@4.63.0", "", { "os": "win32", "cpu": "x64" }, "sha512-ujeqEY3B+zbGn3Z4Q03cUBG/LGWnBJncVT36WER31LcOsQk9+1dmINKKtvmmfChUvRbK1G0R8OhMWFgHgaZtAw=="],

    "@rollup/rollup-win32-x64-msvc": ["@rollup/rollup-win32-x64-msvc@4.63.0", "", { "os": "win32", "cpu": "x64" }, "sha512-hncn90N4sOky0L2LKE5oESKLbxCPeVo4eLA2LSMoDzM+879ml4WSr+Rr4DWknNIVVvS1Hirkc9hx02W6YxS8rQ=="],

    "@types/chrome": ["@types/chrome@0.2.8", "", { "dependencies": { "@types/filesystem": "*", "@types/har-format": "*" } }, "sha512-dznDYMiJUyuc7b+78PxnWhaGOonmbX/OmcWu7NE42sg/yTLJMYnJ7Uah40SLPNFiCh8reqcthk7vOva2+MSvzw=="],

    "@types/esrecurse": ["@types/esrecurse@4.3.1", "", {}, "sha512-xJBAbDifo5hpffDBuHl0Y8ywswbiAp/Wi7Y/GtAgSlZyIABppyurxVueOPE8LUQOxdlgi6Zqce7uoEpqNTeiUw=="],

    "@types/estree": ["@types/estree@1.0.9", "", {}, "sha512-GhdPgy1el4/ImP05X05Uw4cw2/M93BCUmnEvWZNStlCzEKME4Fkk+YpoA5OiHNQmoS7Cafb8Xa3Pya8m1Qrzeg=="],

    "@types/filesystem": ["@types/filesystem@0.0.36", "", { "dependencies": { "@types/filewriter": "*" } }, "sha512-vPDXOZuannb9FZdxgHnqSwAG/jvdGM8Wq+6N4D/d80z+D4HWH+bItqsZaVRQykAn6WEVeEkLm2oQigyHtgb0RA=="],

    "@types/filewriter": ["@types/filewriter@0.0.33", "", {}, "sha512-xFU8ZXTw4gd358lb2jw25nxY9QAgqn2+bKKjKOYfNCzN4DKCFetK7sPtrlpg66Ywe3vWY9FNxprZawAh9wfJ3g=="],

    "@types/firefox-webext-browser": ["@types/firefox-webext-browser@143.0.0", "", {}, "sha512-865dYKMOP0CllFyHmgXV4IQgVL51OSQQCwSoihQ17EwugePKFSAZRc0EI+y7Ly4q7j5KyURlA7LgRpFieO4JOw=="],

    "@types/har-format": ["@types/har-format@1.2.16", "", {}, "sha512-fluxdy7ryD3MV6h8pTfTYpy/xQzCFC7m89nOH9y94cNqJ1mDIDPut7MnRHI3F6qRmh/cT2fUjG1MLdCNb4hE9A=="],

    "@types/json-schema": ["@types/json-schema@7.0.15", "", {}, "sha512-5+fP8P8MFNC+AyZCDxrB2pkZFPGzqQWUzpSeuuVLvm8VMcorNYavBqoFcxK8bQz4Qsbn4oUEEem4wDLfcysGHA=="],

    "@types/node": ["@types/node@26.4.1", "", { "dependencies": { "undici-types": "~8.3.0" } }, "sha512-k97ENvZWtvA6yqz5/FS6a7duDgOPEeOQOc2iKS/nY6mX6qJUKtLnWzQS+Xj6tXweyj6ZcTAK2Qecetnvi9nCLA=="],

    "@types/resolve": ["@types/resolve@1.20.2", "", {}, "sha512-60BCwRFOZCQhDncwQdxxeOEEkbc5dIMccYLwbxsS4TUNeVECQ/pBJ0j09mrHOl/JJvpRPGwO9SvE4nR2Nb/a4Q=="],

    "@typescript/typescript-aix-ppc64": ["@typescript/typescript-aix-ppc64@7.0.2", "", { "os": "aix", "cpu": "ppc64" }, "sha512-MTKKkWB7p/0E9xi1d1tHtZ5PiLkGEMIq88pK2CubZjOsLtYTLqhgIgi6zepFa+9GHZ6h05NMCkQxGKiPXMxXtQ=="],

    "@typescript/typescript-darwin-arm64": ["@typescript/typescript-darwin-arm64@7.0.2", "", { "os": "darwin", "cpu": "arm64" }, "sha512-gowzar9MwS/aRWp6f3a4KUqzRjAZjOsmGNCM6LcTgXum+dBfgsBVMN+AgvOCCbguXyick6LJhpBszxMebJ8syA=="],

    "@typescript/typescript-darwin-x64": ["@typescript/typescript-darwin-x64@7.0.2", "", { "os": "darwin", "cpu": "x64" }, "sha512-SZ9xZInqApNlNGc9s0W1VSsktYSOe9cFqNOIqmN1Gs8SmkjKZYFt017G4VwPxASInODuAdbTW7sXiFUf893RgA=="],

    "@typescript/typescript-freebsd-arm64": ["@typescript/typescript-freebsd-arm64@7.0.2", "", { "os": "freebsd", "cpu": "arm64" }, "sha512-W5NH4y/J0plIIS5b2xvTEkU7JFxyqdMAOgf+Ilhl0vHQXKO5dZoxd+C/jEtq56c4F3wk71RB4BMRQ2XdI+bwYQ=="],

    "@typescript/typescript-freebsd-x64": ["@typescript/typescript-freebsd-x64@7.0.2", "", { "os": "freebsd", "cpu": "x64" }, "sha512-UMGDx5sTpzNw3WiPebH7l90IWfJggEd+egHt/q6p7/Cm3zqoV7VxkGXt+3DxPIw8CcmvAB0j3sVVfbhX+M4Tpw=="],

    "@typescript/typescript-linux-arm": ["@typescript/typescript-linux-arm@7.0.2", "", { "os": "linux", "cpu": "arm" }, "sha512-gffT3xPz9sR7j/YJExkyPntrI0P2EP9XbOyWzth2/Gs0RstK+90RBcO0ncXoXy/beYll1SXw846Nf2zdnEz0QQ=="],

    "@typescript/typescript-linux-arm64": ["@typescript/typescript-linux-arm64@7.0.2", "", { "os": "linux", "cpu": "arm64" }, "sha512-Qh4eU4/y3yDjnfjjyPYihMj5/ODIlmt+Bzu17OI+fiSRDW57QmU5SiN63exPRNJPKUzcc1INa1NXdrJ+MqHjUQ=="],

    "@typescript/typescript-linux-loong64": ["@typescript/typescript-linux-loong64@7.0.2", "", { "os": "linux", "cpu": "none" }, "sha512-uEHck9i8hoAzXPiYRib1O7miOnz23SxIeVl6F4LXox+qov1K35jHcEW6VHKvZI+pyvl7fZEP4MCU5LYvIq1GuQ=="],

    "@typescript/typescript-linux-mips64el": ["@typescript/typescript-linux-mips64el@7.0.2", "", { "os": "linux", "cpu": "none" }, "sha512-R4KvAMnE43W5Qeqb0Ly56O3mWMWIAgsMyz36DCaycd5nbg/9kzm0liw3JocfRqyJY0KPmzFjbswozXyW0DnIYA=="],

    "@typescript/typescript-linux-ppc64": ["@typescript/typescript-linux-ppc64@7.0.2", "", { "os": "linux", "cpu": "ppc64" }, "sha512-DORx5b3sd/4S7eayxm4FQv+A7CrkUIGRaHiwI8oiHTAI1fAPWhF4J0vAlkC8biAlHSVVwxMQ3tjZ2/DVbnQiiA=="],

    "@typescript/typescript-linux-riscv64": ["@typescript/typescript-linux-riscv64@7.0.2", "", { "os": "linux", "cpu": "none" }, "sha512-wf0jqEDOjrPRnKwYRyyJDRo11KMbvMFrU+q4zqKyChODBzvlkbhNQfKvLxQCcwTpdDaXSHZTVuh0JoCrKCUMHQ=="],

    "@typescript/typescript-linux-s390x": ["@typescript/typescript-linux-s390x@7.0.2", "", { "os": "linux", "cpu": "s390x" }, "sha512-IkwJc3L7yhytWd/ewjyxNDfOmswCm9GWMJT/ue/dU4aZNbwZeYAetq42VyLmsmSjvoX7z74X6ZaYCtzAr0EuGw=="],

    "@typescript/typescript-linux-x64": ["@typescript/typescript-linux-x64@7.0.2", "", { "os": "linux", "cpu": "x64" }, "sha512-EYdf2cNg7rgCWJnxCdJ+F3V39O8ihb37eHAu1LK8oAFizgTQbPOK7zHHXbPt8rX24COqODXeI3sIf0fCXG7H/A=="],

.claude/worktrees/ts-port/eslint.config.mjs 497
import js from "@eslint/js";

export default [
	{
		ignores: [
			"lib/**",
			"src/lib/readability/**",
			"src/lib/mhtml-to-html/vendor/**"
		]
	},
	js.configs.recommended,
	{
		languageOptions: {
			ecmaVersion: 2025,
			sourceType: "module",
			globals: {
				console: "readonly",
			}
		},
		rules: {
			"linebreak-style": [
				"error",
				"unix"
			],
			"quotes": [
				"error",
				"double"
			],
			"semi": [
				"error",
				"always"
			],
			"no-console": [
				"warn"
			]
		}
	}
];
.claude/worktrees/ts-port/manifest.json 3905
{
	"name": "SingleFile",
	"author": "Gildas Lormeau",
	"homepage_url": "https://www.getsinglefile.com",
	"icons": {
		"16": "src/ui/resources/icon_16.png",
		"32": "src/ui/resources/icon_32.png",
		"48": "src/ui/resources/icon_48.png",
		"64": "src/ui/resources/icon_64.png",
		"128": "src/ui/resources/icon_128.png"
	},
	"version": "1.24.0",
	"description": "__MSG_extensionDescription__",
	"content_scripts": [
		{
			"matches": [
				"<all_urls>"
			],
			"run_at": "document_start",
			"js": [
				"lib/chrome-browser-polyfill.js",
				"lib/single-file-frames.js",
				"lib/single-file-extension-frames.js"
			],
			"all_frames": true,
			"match_about_blank": true,
			"match_origin_as_fallback": true
		},
		{
			"matches": [
				"<all_urls>"
			],
			"run_at": "document_start",
			"js": [
				"lib/single-file-hooks-frames.js"
			],
			"all_frames": true,
			"match_about_blank": true,
			"match_origin_as_fallback": true,
			"world": "MAIN"
		},
		{
			"matches": [
				"<all_urls>"
			],
			"run_at": "document_start",
			"js": [
				"lib/web-stream.js",
				"lib/chrome-browser-polyfill.js",
				"lib/single-file-bootstrap.js",
				"lib/single-file-extension-bootstrap.js",
				"lib/single-file-infobar.js"
			]
		}
	],
	"background": {
		"page": "src/core/bg/background.html"
	},
	"sidebar_action": {
		"browser_style": true,
		"default_title": "SingleFile",
		"default_panel": "src/ui/pages/panel.html",
		"default_icon": "src/ui/resources/icon_128.png",
		"open_at_install": false
	},
	"options_ui": {
		"browser_style": true,
		"page": "src/ui/pages/options.html",
		"open_in_tab": false
	},
	"browser_action": {
		"default_icon": {
			"16": "src/ui/resources/icon_16.png",
			"32": "src/ui/resources/icon_32.png",
			"48": "src/ui/resources/icon_48.png",
			"64": "src/ui/resources/icon_64.png",
			"128": "src/ui/resources/icon_128.png"
		},
		"default_title": "__MSG_buttonDefaultTooltip__"
	},
	"commands": {
		"save-selected-tabs": {
			"suggested_key": {
				"default": "Ctrl+Shift+Y",
				"linux": "Ctrl+Alt+S"
			},
			"description": "__MSG_commandSaveSelectedTabs__"
		},
		"save-all-tabs": {
			"suggested_key": {
				"default": "Ctrl+Shift+U"
			},
			"description": "__MSG_commandSaveAllTabs__"
		},
		"custom-command-0": {
			"description": "__MSG_commandCustomShortcut0__"
		},
		"custom-command-1": {
			"description": "__MSG_commandCustomShortcut1__"
		},
		"custom-command-2": {
			"description": "__MSG_commandCustomShortcut2__"
		},
		"custom-command-3": {
			"description": "__MSG_commandCustomShortcut3__"
		},
		"custom-command-4": {
			"description": "__MSG_commandCustomShortcut4__"
		},
		"custom-command-5": {
			"description": "__MSG_commandCustomShortcut5__"
		},
		"custom-command-6": {
			"description": "__MSG_commandCustomShortcut6__"
		},
		"custom-command-7": {
			"description": "__MSG_commandCustomShortcut7__"
		},
		"custom-command-8": {
			"description": "__MSG_commandCustomShortcut8__"
		},
		"custom-command-9": {
			"description": "__MSG_commandCustomShortcut9__"
		}
	},
	"web_accessible_resources": [
		"lib/single-file-infobar.js",
		"lib/single-file-extension-editor.js",
		"lib/single-file-extension-editor-helper.js",
		"lib/single-file-zip.min.js",
		"lib/single-file-z-worker.js",
		"lib/web-stream.js",
		"src/lib/readability/Readability.js",
		"src/lib/readability/Readability-readerable.js",
		"src/ui/pages/editor-note-web.css",
		"src/ui/pages/editor-mask-web.css",
		"src/ui/pages/editor-frame-web.css"
	],
	"permissions": [
		"identity",
		"menus",
		"downloads",
		"storage",
		"tabs",
		"<all_urls>"
	],
	"optional_permissions": [
		"clipboardWrite",
		"nativeMessaging",
		"bookmarks",
		"webRequest",
		"webRequestBlocking"
	],
	"browser_specific_settings": {
		"gecko": {
			"id": "{531906d3-e22f-4a6c-a102-8057b88a1a63}"
		},
		"gecko_android": {}
	},
	"incognito": "spanning",
	"manifest_version": 2,
	"default_locale": "en"
}.claude/worktrees/ts-port/privacy.md 1979
# Privacy Policy
Your data always belongs to you, and only you. SingleFile does not collect any data.

## How your data is protected and used
- By default, SingleFile does not send any data to our servers or any third parties. All your data is processed and stored locally on your device. 
- If you connect SingleFile to your Google Drive account, data is only transmitted from your browser to servers belonging to Google. 
- If you connect SingleFile to your Dropbox account, data is only transmitted from your browser to servers belonging to Dropbox. 
- If you save pages on GitHub, data is only transmitted from your browser to servers belonging to GitHub. 
- If you enable the "synchronize options" setting, your options will be sent to servers belonging to the vendor of the browser you are using. 
- If you enable the "add proof of existence" setting, a SHA256 hash of each saved page will be sent to servers belonging to Woleet. 
- When processing a page, SingleFile needs to inject temporary data into the page to save it accurately. SingleFile can download resources that are not displayed or not already cached but present in the page. When using SingleFile in Chromium-based browsers, websites can fetch resources declared in the "web_accessible_resources" section of the manifest.json file. Because of this, a website may be able to detect you are using SingleFile or have saved a page on the website with SingleFile.

## Customer support
When you request for customer support, we may ask for your email address to get back to you.

## Changes to our privacy policy
We keep our privacy notice under regular review and we will place any updates on this document. This privacy notice was last updated on December 2019.

## How to contact us
Please contact us if you have any questions about our privacy policy by email to gildas.lormeau &lt;at&gt; gmail.com.

## History
cf. https://github.com/gildas-lormeau/SingleFile/commits/master/privacy.md
.claude/worktrees/ts-port/LICENSE 34523
                    GNU AFFERO GENERAL PUBLIC LICENSE
                       Version 3, 19 November 2007

 Copyright (C) 2007 Free Software Foundation, Inc. <https://fsf.org/>
 Everyone is permitted to copy and distribute verbatim copies
 of this license document, but changing it is not allowed.

                            Preamble

  The GNU Affero General Public License is a free, copyleft license for
software and other kinds of works, specifically designed to ensure
cooperation with the community in the case of network server software.

  The licenses for most software and other practical works are designed
to take away your freedom to share and change the works.  By contrast,
our General Public Licenses are intended to guarantee your freedom to
share and change all versions of a program--to make sure it remains free
software for all its users.

  When we speak of free software, we are referring to freedom, not
price.  Our General Public Licenses are designed to make sure that you
have the freedom to distribute copies of free software (and charge for
them if you wish), that you receive source code or can get it if you
want it, that you can change the software or use pieces of it in new
free programs, and that you know you can do these things.

  Developers that use our General Public Licenses protect your rights
with two steps: (1) assert copyright on the software, and (2) offer
you this License which gives you legal permission to copy, distribute
and/or modify the software.

  A secondary benefit of defending all users' freedom is that
improvements made in alternate versions of the program, if they
receive widespread use, become available for other developers to
incorporate.  Many developers of free software are heartened and
encouraged by the resulting cooperation.  However, in the case of
software used on network servers, this result may fail to come about.
The GNU General Public License permits making a modified version and
letting the public access it on a server without ever releasing its
source code to the public.

  The GNU Affero General Public License is designed specifically to
ensure that, in such cases, the modified source code becomes available
to the community.  It requires the operator of a network server to
provide the source code of the modified version running there to the
users of that server.  Therefore, public use of a modified version, on
a publicly accessible server, gives the public access to the source
code of the modified version.

  An older license, called the Affero General Public License and
published by Affero, was designed to accomplish similar goals.  This is
a different license, not a version of the Affero GPL, but Affero has
released a new version of the Affero GPL which permits relicensing under
this license.

  The precise terms and conditions for copying, distribution and
modification follow.

                       TERMS AND CONDITIONS

  0. Definitions.

  "This License" refers to version 3 of the GNU Affero General Public License.

  "Copyright" also means copyright-like laws that apply to other kinds of
works, such as semiconductor masks.

  "The Program" refers to any copyrightable work licensed under this
License.  Each licensee is addressed as "you".  "Licensees" and
"recipients" may be individuals or organizations.

  To "modify" a work means to copy from or adapt all or part of the work
in a fashion requiring copyright permission, other than the making of an
exact copy.  The resulting work is called a "modified version" of the
earlier work or a work "based on" the earlier work.

  A "covered work" means either the unmodified Program or a work based
on the Program.

  To "propagate" a work means to do anything with it that, without
permission, would make you directly or secondarily liable for
infringement under applicable copyright law, except executing it on a
computer or modifying a private copy.  Propagation includes copying,
distribution (with or without modification), making available to the
public, and in some countries other activities as well.

  To "convey" a work means any kind of propagation that enables other
parties to make or receive copies.  Mere interaction with a user through
a computer network, with no transfer of a copy, is not conveying.

  An interactive user interface displays "Appropriate Legal Notices"
to the extent that it includes a convenient and prominently visible
feature that (1) displays an appropriate copyright notice, and (2)
tells the user that there is no warranty for the work (except to the
extent that warranties are provided), that licensees may convey the
work under this License, and how to view a copy of this License.  If
the interface presents a list of user commands or options, such as a
menu, a prominent item in the list meets this criterion.

  1. Source Code.

  The "source code" for a work means the preferred form of the work
for making modifications to it.  "Object code" means any non-source
form of a work.

  A "Standard Interface" means an interface that either is an official
standard defined by a recognized standards body, or, in the case of
interfaces specified for a particular programming language, one that
is widely used among developers working in that language.

  The "System Libraries" of an executable work include anything, other
than the work as a whole, that (a) is included in the normal form of
packaging a Major Component, but which is not part of that Major
Component, and (b) serves only to enable use of the work with that
Major Component, or to implement a Standard Interface for which an
implementation is available to the public in source code form.  A
"Major Component", in this context, means a major essential component
(kernel, window system, and so on) of the specific operating system
(if any) on which the executable work runs, or a compiler used to
produce the work, or an object code interpreter used to run it.

  The "Corresponding Source" for a work in object code form means all
the source code needed to generate, install, and (for an executable
work) run the object code and to modify the work, including scripts to
control those activities.  However, it does not include the work's
System Libraries, or general-purpose tools or generally available free
programs which are used unmodified in performing those activities but
which are not part of the work.  For example, Corresponding Source
includes interface definition files associated with source files for
the work, and the source code for shared libraries and dynamically
linked subprograms that the work is specifically designed to require,
such as by intimate data communication or control flow between those
subprograms and other parts of the work.

  The Corresponding Source need not include anything that users
can regenerate automatically from other parts of the Corresponding
Source.

  The Corresponding Source for a work in source code form is that
same work.

  2. Basic Permissions.

  All rights granted under this License are granted for the term of
copyright on the Program, and are irrevocable provided the stated
conditions are met.  This License explicitly affirms your unlimited
permission to run the unmodified Program.  The output from running a
covered work is covered by this License only if the output, given its
content, constitutes a covered work.  This License acknowledges your
rights of fair use or other equivalent, as provided by copyright law.

  You may make, run and propagate covered works that you do not
convey, without conditions so long as your license otherwise remains
in force.  You may convey covered works to others for the sole purpose
of having them make modifications exclusively for you, or provide you
with facilities for running those works, provided that you comply with
the terms of this License in conveying all material for which you do
not control copyright.  Those thus making or running the covered works
for you must do so exclusively on your behalf, under your direction
and control, on terms that prohibit them from making any copies of
your copyrighted material outside their relationship with you.

  Conveying under any other circumstances is permitted solely under
the conditions stated below.  Sublicensing is not allowed; section 10
makes it unnecessary.

  3. Protecting Users' Legal Rights From Anti-Circumvention Law.

  No covered work shall be deemed part of an effective technological
measure under any applicable law fulfilling obligations under article
11 of the WIPO copyright treaty adopted on 20 December 1996, or
similar laws prohibiting or restricting circumvention of such
measures.

  When you convey a covered work, you waive any legal power to forbid
circumvention of technological measures to the extent such circumvention
is effected by exercising rights under this License with respect to
the covered work, and you disclaim any intention to limit operation or
modification of the work as a means of enforcing, against the work's
users, your or third parties' legal rights to forbid circumvention of
technological measures.

  4. Conveying Verbatim Copies.

  You may convey verbatim copies of the Program's source code as you
receive it, in any medium, provided that you conspicuously and
appropriately publish on each copy an appropriate copyright notice;
keep intact all notices stating that this License and any
non-permissive terms added in accord with section 7 apply to the code;
keep intact all notices of the absence of any warranty; and give all
recipients a copy of this License along with the Program.

  You may charge any price or no price for each copy that you convey,
and you may offer support or warranty protection for a fee.

  5. Conveying Modified Source Versions.

  You may convey a work based on the Program, or the modifications to
produce it from the Program, in the form of source code under the
terms of section 4, provided that you also meet all of these conditions:

    a) The work must carry prominent notices stating that you modified
    it, and giving a relevant date.

    b) The work must carry prominent notices stating that it is
    released under this License and any conditions added under section
    7.  This requirement modifies the requirement in section 4 to
    "keep intact all notices".

    c) You must license the entire work, as a whole, under this
    License to anyone who comes into possession of a copy.  This
    License will therefore apply, along with any applicable section 7
    additional terms, to the whole of the work, and all its parts,
    regardless of how they are packaged.  This License gives no
    permission to license the work in any other way, but it does not
    invalidate such permission if you have separately received it.

    d) If the work has interactive user interfaces, each must display
    Appropriate Legal Notices; however, if the Program has interactive
    interfaces that do not display Appropriate Legal Notices, your
.claude/worktrees/ts-port/build-extension.sh 1685
#!/bin/bash

dpkg -s zip &> /dev/null
if [ $? -ne 0 ]
then
    if ! command -v zip &> /dev/null; then
        echo "Installing zip"
        sudo apt install zip
    fi
fi

dpkg -s jq &> /dev/null
if [ $? -ne 0 ]
then
    if ! command -v jq &> /dev/null; then
        echo "Installing jq"
        sudo apt install jq
    fi
fi

npm ci

npx rollup -c rollup.config.js

zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json package-lock.json _locales src rollup*.js eslint.config.mjs build-extension.sh

rm -f singlefile-extension-firefox.zip

# The Woleet API key is kept out of the repository and injected into the
# packaged files only, from the WOLEET_API_KEY variable or the .woleet-key file
WOLEET_API_KEY="${WOLEET_API_KEY:-$([ -f .woleet-key ] && cat .woleet-key)}"

rm -rf .staging
mkdir .staging
cp manifest.json .staging/
cp -R lib _locales src .staging

if [ -n "$WOLEET_API_KEY" ]; then
    sed -i.bak "s|WOLEET_API_KEY_PLACEHOLDER|$WOLEET_API_KEY|" .staging/src/lib/woleet/woleet.js .staging/lib/single-file-extension-background.js
    rm -f .staging/src/lib/woleet/woleet.js.bak .staging/lib/single-file-extension-background.js.bak
    if ! grep -q "$WOLEET_API_KEY" .staging/lib/single-file-extension-background.js; then
        echo "The Woleet API key could not be injected"
        exit 1
    fi
fi

# forceWebAuthFlow is no longer patched here: gdrive.js now detects at runtime
# whether identity.launchWebAuthFlow is usable (it is not on Firefox for Android,
# which supports neither that method nor the windows API it relies on).
(cd .staging && zip -r ../singlefile-extension-firefox.zip manifest.json lib _locales src)

rm -rf .staging
.claude/worktrees/ts-port/package-lock.json 54113
{
	"name": "single-file",
	"version": "1.2.4",
	"lockfileVersion": 3,
	"requires": true,
	"packages": {
		"": {
			"name": "single-file",
			"version": "1.2.4",
			"license": "AGPL-3.0-or-later",
			"dependencies": {
				"single-file-core": "1.5.121"
			},
			"devDependencies": {
				"@eslint/js": "^10.0.1",
				"@rollup/plugin-node-resolve": "16.0.3",
				"@rollup/plugin-terser": "1.0.0",
				"eslint": "^10.0.0",
				"rollup": "^4.57.1"
			}
		},
		"node_modules/@eslint-community/eslint-utils": {
			"version": "4.10.1",
			"resolved": "https://registry.npmjs.org/@eslint-community/eslint-utils/-/eslint-utils-4.10.1.tgz",
			"integrity": "sha512-cuadcxVFE8sDK6iWJbs8Sn0av2Nrh2QSGQhVlBW9AaAHqHwjWsZHT8LJ4hFGPh7ASBV2deFdM7H/DPjulmh8rg==",
			"dev": true,
			"license": "MIT",
			"dependencies": {
				"eslint-visitor-keys": "^3.4.3"
			},
			"engines": {
				"node": "^12.22.0 || ^14.17.0 || >=16.0.0"
			},
			"funding": {
				"url": "https://opencollective.com/eslint"
			},
			"peerDependencies": {
				"eslint": "^6.0.0 || ^7.0.0 || >=8.0.0"
			}
		},
		"node_modules/@eslint-community/eslint-utils/node_modules/eslint-visitor-keys": {
			"version": "3.4.3",
			"resolved": "https://registry.npmjs.org/eslint-visitor-keys/-/eslint-visitor-keys-3.4.3.tgz",
			"integrity": "sha512-wpc+LXeiyiisxPlEkUzU6svyS1frIO3Mgxj1fdy7Pm8Ygzguax2N3Fa/D/ag1WqbOprdI+uY6wMUl8/a2G+iag==",
			"dev": true,
			"license": "Apache-2.0",
			"engines": {
				"node": "^12.22.0 || ^14.17.0 || >=16.0.0"
			},
			"funding": {
				"url": "https://opencollective.com/eslint"
			}
		},
		"node_modules/@eslint-community/regexpp": {
			"version": "4.12.2",
			"resolved": "https://registry.npmjs.org/@eslint-community/regexpp/-/regexpp-4.12.2.tgz",
			"integrity": "sha512-EriSTlt5OC9/7SXkRSCAhfSxxoSUgBm33OH+IkwbdpgoqsSsUg7y3uh+IICI/Qg4BBWr3U2i39RpmycbxMq4ew==",
			"dev": true,
			"license": "MIT",
			"engines": {
				"node": "^12.0.0 || ^14.0.0 || >=16.0.0"
			}
		},
		"node_modules/@eslint/config-array": {
			"version": "0.23.5",
			"resolved": "https://registry.npmjs.org/@eslint/config-array/-/config-array-0.23.5.tgz",
			"integrity": "sha512-Y3kKLvC1dvTOT+oGlqNQ1XLqK6D1HU2YXPc52NmAlJZbMMWDzGYXMiPRJ8TYD39muD/OTjlZmNJ4ib7dvSrMBA==",
			"dev": true,
			"license": "Apache-2.0",
			"dependencies": {
				"@eslint/object-schema": "^3.0.5",
				"debug": "^4.3.1",
				"minimatch": "^10.2.4"
			},
			"engines": {
				"node": "^20.19.0 || ^22.13.0 || >=24"
			}
		},
		"node_modules/@eslint/config-helpers": {
			"version": "0.7.0",
			"resolved": "https://registry.npmjs.org/@eslint/config-helpers/-/config-helpers-0.7.0.tgz",
			"integrity": "sha512-DObd/KKUsU+FaFv4PLxSRenpXfQWmPXXP3pPZ6/K1PCrMu2vQpMDMuQe/BqYeoLcz8ro0bVDF1RxOJgfVEdhUw==",
			"dev": true,
			"license": "Apache-2.0",
			"dependencies": {
				"@eslint/core": "^1.2.1"
			},
			"engines": {
				"node": "^20.19.0 || ^22.13.0 || >=24"
			}
		},
		"node_modules/@eslint/core": {
			"version": "1.2.1",
			"resolved": "https://registry.npmjs.org/@eslint/core/-/core-1.2.1.tgz",
			"integrity": "sha512-MwcE1P+AZ4C6DWlpin/OmOA54mmIZ/+xZuJiQd4SyB29oAJjN30UW9wkKNptW2ctp4cEsvhlLY/CsQ1uoHDloQ==",
			"dev": true,
			"license": "Apache-2.0",
			"dependencies": {
				"@types/json-schema": "^7.0.15"
			},
			"engines": {
				"node": "^20.19.0 || ^22.13.0 || >=24"
			}
		},
		"node_modules/@eslint/js": {
			"version": "10.0.1",
			"resolved": "https://registry.npmjs.org/@eslint/js/-/js-10.0.1.tgz",
			"integrity": "sha512-zeR9k5pd4gxjZ0abRoIaxdc7I3nDktoXZk2qOv9gCNWx3mVwEn32VRhyLaRsDiJjTs0xq/T8mfPtyuXu7GWBcA==",
			"dev": true,
			"license": "MIT",
			"engines": {
				"node": "^20.19.0 || ^22.13.0 || >=24"
			},
			"funding": {
				"url": "https://eslint.org/donate"
			},
			"peerDependencies": {
				"eslint": "^10.0.0"
			},
			"peerDependenciesMeta": {
				"eslint": {
					"optional": true
				}
			}
		},
		"node_modules/@eslint/object-schema": {
			"version": "3.0.5",
			"resolved": "https://registry.npmjs.org/@eslint/object-schema/-/object-schema-3.0.5.tgz",
			"integrity": "sha512-vqTaUEgxzm+YDSdElad6PiRoX4t8VGDjCtt05zn4nU810UIx/uNEV7/lZJ6KwFThKZOzOxzXy48da+No7HZaMw==",
			"dev": true,
			"license": "Apache-2.0",
			"engines": {
				"node": "^20.19.0 || ^22.13.0 || >=24"
			}
		},
		"node_modules/@eslint/plugin-kit": {
			"version": "0.7.2",
			"resolved": "https://registry.npmjs.org/@eslint/plugin-kit/-/plugin-kit-0.7.2.tgz",
			"integrity": "sha512-+CNAzxglkrpNf/kKywqQfk74QjtceuOE7Qm+AF8miRvPF/wmmK5+OJOgVh3AVTT3RP2mH3+FOaxlE5v72owk0A==",
			"dev": true,
			"license": "Apache-2.0",
			"dependencies": {
				"@eslint/core": "^1.2.1",
				"levn": "^0.4.1"
			},
			"engines": {
				"node": "^20.19.0 || ^22.13.0 || >=24"
			}
		},
		"node_modules/@humanfs/core": {
			"version": "0.19.2",
			"resolved": "https://registry.npmjs.org/@humanfs/core/-/core-0.19.2.tgz",
			"integrity": "sha512-UhXNm+CFMWcbChXywFwkmhqjs3PRCmcSa/hfBgLIb7oQ5HNb1wS0icWsGtSAUNgefHeI+eBrA8I1fxmbHsGdvA==",
			"dev": true,
			"license": "Apache-2.0",
			"dependencies": {
				"@humanfs/types": "^0.15.0"
			},
			"engines": {
				"node": ">=18.18.0"
			}
		},
		"node_modules/@humanfs/node": {
			"version": "0.16.8",
			"resolved": "https://registry.npmjs.org/@humanfs/node/-/node-0.16.8.tgz",
			"integrity": "sha512-gE1eQNZ3R++kTzFUpdGlpmy8kDZD/MLyHqDwqjkVQI0JMdI1D51sy1H958PNXYkM2rAac7e5/CnIKZrHtPh3BQ==",
			"dev": true,
			"license": "Apache-2.0",
			"dependencies": {
				"@humanfs/core": "^0.19.2",
				"@humanfs/types": "^0.15.0",
				"@humanwhocodes/retry": "^0.4.0"
			},
			"engines": {
				"node": ">=18.18.0"
			}
		},
		"node_modules/@humanfs/types": {
			"version": "0.15.0",
			"resolved": "https://registry.npmjs.org/@humanfs/types/-/types-0.15.0.tgz",
			"integrity": "sha512-ZZ1w0aoQkwuUuC7Yf+7sdeaNfqQiiLcSRbfI08oAxqLtpXQr9AIVX7Ay7HLDuiLYAaFPu8oBYNq/QIi9URHJ3Q==",
			"dev": true,
			"license": "Apache-2.0",
			"engines": {
				"node": ">=18.18.0"
			}
		},
		"node_modules/@humanwhocodes/module-importer": {
			"version": "1.0.1",
			"resolved": "https://registry.npmjs.org/@humanwhocodes/module-importer/-/module-importer-1.0.1.tgz",
			"integrity": "sha512-bxveV4V8v5Yb4ncFTT3rPSgZBOpCkjfK0y4oVVVJwIuDVBRMDXrPyXRL988i5ap9m9bnyEEjWfm5WkBmtffLfA==",
			"dev": true,
			"license": "Apache-2.0",
			"engines": {
				"node": ">=12.22"
			},
			"funding": {
				"type": "github",
				"url": "https://github.com/sponsors/nzakas"
			}
		},
		"node_modules/@humanwhocodes/retry": {
			"version": "0.4.3",
			"resolved": "https://registry.npmjs.org/@humanwhocodes/retry/-/retry-0.4.3.tgz",
			"integrity": "sha512-bV0Tgo9K4hfPCek+aMAn81RppFKv2ySDQeMoSZuvTASywNTnVJCArCZE2FWqpvIatKu7VMRLWlR1EazvVhDyhQ==",
			"dev": true,
			"license": "Apache-2.0",
			"engines": {
				"node": ">=18.18"
			},
			"funding": {
				"type": "github",
				"url": "https://github.com/sponsors/nzakas"
			}
		},
		"node_modules/@jridgewell/gen-mapping": {
			"version": "0.3.13",
			"resolved": "https://registry.npmjs.org/@jridgewell/gen-mapping/-/gen-mapping-0.3.13.tgz",
			"integrity": "sha512-2kkt/7niJ6MgEPxF0bYdQ6etZaA+fQvDcLKckhy1yIQOzaoKjBBjSj63/aLVjYE3qhRt5dvM+uUyfCg6UKCBbA==",
			"dev": true,
.claude/worktrees/ts-port/known-issues.md 4022
# SingleFile

## Known Issues

- All browsers:
  - For security reasons, you cannot save pages hosted on
    https://chrome.google.com, https://addons.mozilla.org and some other Mozilla
    domains. When this happens, 🛇 is displayed on top of the SingleFile icon.
  - For
    [security reasons](https://developer.mozilla.org/en-US/docs/Web/HTML/CORS_enabled_image),
    SingleFile is sometimes unable to save the image representation of
    [canvas](https://developer.mozilla.org/docs/Web/HTML/Element/canvas) and
    snapshots of
    [video](https://developer.mozilla.org/docs/Web/HTML/Element/video) elements.
  - The last saved path cannot be remembered by default. To circumvent this
    limitation, disable the option "Misc > save pages in background".
  - The following characters are replaced by their full-width equivalent 
    symbols in file names: ~, +, ?, %, *, :, |, ", &lt;, &gt;, \. The 
    replacement characters are respectively: ～, ＋, ？, ％, ＊, ：, ｜, ＂, ＜, ＞, ＼.
    Other invalid charcaters are replaced by _. This is done to maintain 
    compatibility with various OSs and file systems. If you don't need that 
    level of compatibility and know what you are doing, you can change the
    list of forbidden characters and the replacement characters in the Hidden 
    options(https://github.com/gildas-lormeau/SingleFile/wiki/Hidden-options).
- Chromium-based browsers:
  - You must enable the option "Allow access to file URLs" in the extension page
    to display the infobar when viewing a saved page, and to save or to annotate
    a page stored on the filesystem.
  - If the file name of a saved page looks like
    "56833935-156b-4d8c-a00f-19599c6513d3.html", disable the option "Misc > save
    pages in background". Reinstalling the browser may also fix this issue. This
    issue might also be due to a conflict with another "downloader" extension. 
    You can find more info about this bug
    [here](https://bugs.chromium.org/p/chromium/issues/detail?id=892133).
  - Disabling the option "File name > open the "Save as" dialog to confirm the
    file name" will work if and only if the option "Ask where to save each file
    before downloading" is disabled in chrome://settings/downloads.
- Firefox:
  - The "File name > file name conflict resolution" option does not work if set
    to "prompt for a name"
  - Sometimes, SingleFile is unable to save the contents of sandboxed iframes
    because of [this bug](https://bugzilla.mozilla.org/show_bug.cgi?id=1411641).
  - When processing a page from the filesystem, external resources (e.g. images,
    stylesheets, fonts etc.) will not be embedded into the saved page. You can
    find more info about this bug
    [here](https://bugzilla.mozilla.org/show_bug.cgi?id=1644488). This bug has
    been closed by Mozilla as "WontFix". But there is a simple workaround
    proposed
    [here](https://github.com/gildas-lormeau/SingleFile/issues/7#issuecomment-618980153).
- Waterfox Classic
  - User interface elements displayed in the page (progress bar, logs panel)
    won't be displayed unless `dom.webcomponents.enabled` is enabled in
    `about:config`.
  - When opening pages saved with the option "Images > group duplicate images
    together" enabled, some duplicate images might not displayed. It is

-- recent processes --
at        818631  0.8  0.4 7005192 277788 ?      Sl   00:33   0:01 codex review --base 1518ca78 -c model=gpt-6-astra -c model_reasoning_effort=xhigh
at        818632  0.7  0.4 6022216 278300 ?      Sl   00:33   0:00 codex review --base 1518ca78 -c model=gpt-6.1-sol -c model_reasoning_effort=xhigh
at        818633  0.7  0.4 4994104 275732 ?      Sl   00:33   0:00 codex review --base 1518ca78 -c model=gpt-5.6-sol -c model_reasoning_effort=xhigh
at        818634  1.4  0.4 5619708 282456 ?      Sl   00:33   0:01 claude -p --model claude-fable-5-1 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3
at        818635  1.5  0.4 5619772 286144 ?      Sl   00:33   0:01 claude -p --model claude-opus-5-5 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3
at        819189  0.7  0.4 5303384 279896 ?      Sl   00:33   0:00 codex review --base b910278 -c model=gpt-6-astra -c model_reasoning_effort=xhigh
at        819190  0.7  0.4 5176444 280316 ?      Sl   00:33   0:00 codex review --base b910278 -c model=gpt-6.1-sol -c model_reasoning_effort=xhigh
at        819191  0.8  0.4 5041240 287240 ?      Sl   00:33   0:01 codex review --base b910278 -c model=gpt-5.6-sol -c model_reasoning_effort=xhigh
at        819192  1.6  0.4 5615640 309620 ?      Sl   00:33   0:02 claude -p --model claude-fable-5-1 --effort xhigh /code-review xhigh commits b910278..5a4cb96
at        819193  1.4  0.4 5623840 273028 ?      Sl   00:33   0:01 claude -p --model claude-opus-5-5 --effort xhigh /code-review xhigh commits b910278..5a4cb96

exec
/run/current-system/sw/bin/zsh -lc "ps -o pid,ppid,etime,args -p 818631,818632,818633,818634,818635,819189,819190,819191,819192,819193; for p in 818631 818632 818633 818634 818635; do printf '\\n-- %s fds --\\n' \""'$p"; ls -l /proc/$p/fd/1 /proc/$p/fd/2 2>/dev/null; done' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
    PID    PPID     ELAPSED COMMAND
 818631  818630       02:09 codex review --base 1518ca78 -c model=gpt-6-astra -c model_reasoning_effort=xhigh
 818632  818630       02:09 codex review --base 1518ca78 -c model=gpt-6.1-sol -c model_reasoning_effort=xhigh
 818633  818630       02:09 codex review --base 1518ca78 -c model=gpt-5.6-sol -c model_reasoning_effort=xhigh
 818634  818630       02:09 claude -p --model claude-fable-5-1 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3
 818635  818630       02:09 claude -p --model claude-opus-5-5 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3
 819189  819187       02:08 codex review --base b910278 -c model=gpt-6-astra -c model_reasoning_effort=xhigh
 819190  819187       02:08 codex review --base b910278 -c model=gpt-6.1-sol -c model_reasoning_effort=xhigh
 819191  819187       02:08 codex review --base b910278 -c model=gpt-5.6-sol -c model_reasoning_effort=xhigh
 819192  819187       02:08 claude -p --model claude-fable-5-1 --effort xhigh /code-review xhigh commits b910278..5a4cb96
 819193  819187       02:08 claude -p --model claude-opus-5-5 --effort xhigh /code-review xhigh commits b910278..5a4cb96

-- 818631 fds --
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818631/fd/1 -> /tmp/sf-reviews/singlefile/codex-gpt-6-astra.md
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818631/fd/2 -> /tmp/sf-reviews/singlefile/codex-gpt-6-astra.md

-- 818632 fds --
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818632/fd/1 -> /tmp/sf-reviews/singlefile/codex-gpt-6.1-sol.md
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818632/fd/2 -> /tmp/sf-reviews/singlefile/codex-gpt-6.1-sol.md

-- 818633 fds --
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818633/fd/1 -> /tmp/sf-reviews/singlefile/codex-gpt-5.6-sol.md
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818633/fd/2 -> /tmp/sf-reviews/singlefile/codex-gpt-5.6-sol.md

-- 818634 fds --
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818634/fd/1 -> /tmp/sf-reviews/singlefile/claude-fable-5-1.md
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818634/fd/2 -> /tmp/sf-reviews/singlefile/claude-fable-5-1.md

-- 818635 fds --
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818635/fd/1 -> /tmp/sf-reviews/singlefile/claude-opus-5-5.md
l-wx------ 1 at at 64 Oct 12 00:35 /proc/818635/fd/2 -> /tmp/sf-reviews/singlefile/claude-opus-5-5.md

exec
/run/current-system/sw/bin/zsh -lc "nl -ba .github/workflows/ci.yml | sed -n '1,95p'; printf '\\n'; nl -ba .github/workflows/publish.yml | sed -n '1,145p'; printf '\\n-- changed line nums --\\n'; nl -ba package.json; nl -ba README-BUILD.md; nl -ba build-extension.sh | sed -n '1,18p'" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
     1	name: CI
     2	
     3	on:
     4	  push:
     5	    branches: [master]
     6	  pull_request:
     7	  workflow_dispatch:
     8	
     9	jobs:
    10	  build:
    11	    runs-on: ubuntu-26.04
    12	    timeout-minutes: 15
    13	    steps:
    14	      -
    15	        name: Checkout sources
    16	        uses: actions/checkout@v5
    17	      -
    18	        name: Set up Node.js
    19	        uses: actions/setup-node@v5
    20	        with:
    21	          node-version: 26
    22	          cache: npm
    23	      -
    24	        name: Install dependencies
    25	        run: npm ci
    26	      -
    27	        name: Run linter
    28	        run: npx eslint .
    29	      -
    30	        name: Run the unit tests
    31	        run: npm test
    32	      -
    33	        name: Build the extension packages
    34	        run: ./build-extension.sh
    35	      # the checked-in files in lib/ must be exactly what the sources produce
    36	      -
    37	        name: Check the committed build output
    38	        run: git diff --exit-code
    39	      # this file is inlined into every self-extracting page, which declares
    40	      # windows-1252, so one non-ASCII character in it is re-decoded there and the
    41	      # CP437 table it carries is shifted, which mangles the entry names read
    42	      # through it (single-file-core doc/singlefile-archive.md, 2.1 and 5.8). terser
    43	      # emits the shortest form unless told otherwise, so a rollup config that loses
    44	      # ascii_only reintroduces this silently
    45	      -
    46	        name: Check the inlined zip build is pure ASCII
    47	        run: |
    48	          strays=$(LC_ALL=C tr -d '\11\12\15\40-\176' < lib/single-file-zip.min.js | wc -c)
    49	          if [ "$strays" -ne 0 ]; then
    50	            echo "lib/single-file-zip.min.js holds $strays bytes outside printable ASCII"
    51	            exit 1
    52	          fi
    53	      # the repository and the packages built without WOLEET_API_KEY must stay keyless
    54	      -
    55	        name: Check the Woleet API key stays out of the repository
    56	        run: |
    57	          grep -q WOLEET_API_KEY_PLACEHOLDER src/lib/woleet/woleet.js
    58	          grep -q WOLEET_API_KEY_PLACEHOLDER lib/single-file-extension-background.js
    59	          if git grep -q "eyJhbGciOiJIUzI1NiJ9" -- ':!.github'; then
    60	            echo "a committed file contains a JWT"
    61	            exit 1
    62	          fi
    63	          unzip -p singlefile-extension-firefox.zip lib/single-file-extension-background.js | grep -q WOLEET_API_KEY_PLACEHOLDER

     1	name: Publish
     2	
     3	on:
     4	  release:
     5	    types: [published]
     6	  workflow_dispatch:
     7	    inputs:
     8	      dry_run:
     9	        description: Validate the build and the store credentials without submitting
    10	        type: boolean
    11	        default: true
    12	
    13	permissions:
    14	  contents: write
    15	
    16	concurrency:
    17	  group: publish
    18	
    19	jobs:
    20	  publish:
    21	    runs-on: ubuntu-26.04
    22	    timeout-minutes: 30
    23	    steps:
    24	      -
    25	        name: Checkout sources
    26	        uses: actions/checkout@v5
    27	      -
    28	        name: Set up Node.js
    29	        uses: actions/setup-node@v5
    30	        with:
    31	          node-version: 26
    32	          cache: npm
    33	      -
    34	        name: Check the credentials are configured
    35	        env:
    36	          WOLEET_API_KEY: ${{ secrets.WOLEET_API_KEY }}
    37	          MOZILLA_JWT_ISSUER: ${{ secrets.MOZILLA_JWT_ISSUER }}
    38	          MOZILLA_JWT_SECRET: ${{ secrets.MOZILLA_JWT_SECRET }}
    39	        run: |
    40	          test -n "$WOLEET_API_KEY"
    41	          test -n "$MOZILLA_JWT_ISSUER"
    42	          test -n "$MOZILLA_JWT_SECRET"
    43	      -
    44	        name: Check the release tag matches the manifest version
    45	        if: github.event_name == 'release'
    46	        run: |
    47	          tag="${{ github.event.release.tag_name }}"
    48	          version=$(jq -r .version manifest.json)
    49	          if [ "${tag#v}" != "$version" ]; then
    50	            echo "release tag $tag does not match manifest version $version"
    51	            exit 1
    52	          fi
    53	      -
    54	        name: Build the extension packages
    55	        env:
    56	          WOLEET_API_KEY: ${{ secrets.WOLEET_API_KEY }}
    57	        run: ./build-extension.sh
    58	      # the store package must carry the injected key, the source zip the placeholder
    59	      -
    60	        name: Check the Woleet API key injection
    61	        run: |
    62	          if unzip -p singlefile-extension-firefox.zip lib/single-file-extension-background.js | grep -q WOLEET_API_KEY_PLACEHOLDER; then
    63	            echo "the packaged extension still contains the placeholder"
    64	            exit 1
    65	          fi
    66	          unzip -p singlefile-extension-source.zip src/lib/woleet/woleet.js | grep -q WOLEET_API_KEY_PLACEHOLDER
    67	      # authenticated read-only call, run in dry runs too, so an expired or wrong
    68	      # credential is caught before a release depends on it
    69	      -
    70	        name: Check the AMO credentials
    71	        env:
    72	          MOZILLA_JWT_ISSUER: ${{ secrets.MOZILLA_JWT_ISSUER }}
    73	          MOZILLA_JWT_SECRET: ${{ secrets.MOZILLA_JWT_SECRET }}
    74	        run: |
    75	          # stray whitespace pasted around the stored secrets breaks the signature
    76	          MOZILLA_JWT_ISSUER=$(printf %s "$MOZILLA_JWT_ISSUER" | tr -d "[:space:]")
    77	          MOZILLA_JWT_SECRET=$(printf %s "$MOZILLA_JWT_SECRET" | tr -d "[:space:]")
    78	          jwt=$(node --input-type=module -e '
    79	            import crypto from "node:crypto";
    80	            const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
    81	            const now = Math.floor(Date.now() / 1000);
    82	            const data = encode({ alg: "HS256", typ: "JWT" }) + "." +
    83	              encode({ iss: process.env.MOZILLA_JWT_ISSUER, jti: crypto.randomUUID(), iat: now, exp: now + 300 });
    84	            console.log(data + "." + crypto.createHmac("sha256", process.env.MOZILLA_JWT_SECRET).update(data).digest("base64url"));
    85	          ')
    86	          status=$(curl -s -o response.json -w "%{http_code}" -H "Authorization: JWT $jwt" https://addons.mozilla.org/api/v5/accounts/profile/)
    87	          if [ "$status" != "200" ]; then
    88	            echo "AMO authentication failed (HTTP $status)"
    89	            # the error detail says whether the issuer is unknown or the signature
    90	            # is wrong, without exposing any credential
    91	            jq .detail response.json
    92	            exit 1
    93	          fi
    94	      # fails early if a web-ext update ever renames an option used below
    95	      -
    96	        name: Check the web-ext sign options
    97	        run: |
    98	          help=$(npx --yes web-ext@8 sign --help)
    99	          for option in --channel --api-key --api-secret --amo-metadata --upload-source-code --approval-timeout; do
   100	            if ! echo "$help" | grep -q -- "$option"; then
   101	              echo "web-ext sign no longer supports $option"
   102	              exit 1
   103	            fi
   104	          done
   105	      -
   106	        name: Attach the packages to the release
   107	        if: github.event_name == 'release'
   108	        env:
   109	          GH_TOKEN: ${{ github.token }}
   110	        run: gh release upload "${{ github.event.release.tag_name }}" singlefile-extension-firefox.zip singlefile-extension-source.zip --clobber
   111	      -
   112	        name: Submit to addons.mozilla.org
   113	        if: github.event_name == 'release' || !inputs.dry_run
   114	        env:
   115	          MOZILLA_JWT_ISSUER: ${{ secrets.MOZILLA_JWT_ISSUER }}
   116	          MOZILLA_JWT_SECRET: ${{ secrets.MOZILLA_JWT_SECRET }}
   117	        run: |
   118	          MOZILLA_JWT_ISSUER=$(printf %s "$MOZILLA_JWT_ISSUER" | tr -d "[:space:]")
   119	          MOZILLA_JWT_SECRET=$(printf %s "$MOZILLA_JWT_SECRET" | tr -d "[:space:]")
   120	          rm -rf .amo-package
   121	          unzip -q singlefile-extension-firefox.zip -d .amo-package
   122	          cat > amo-metadata.json << 'EOF'
   123	          {
   124	            "version": {
   125	              "approval_notes": "Build instructions are in README-BUILD.md in the source archive. The published package differs from the built source by one string: the Woleet API key, injected at packaging time (the source contains the placeholder WOLEET_API_KEY_PLACEHOLDER). Everything else is byte-identical when built with build-extension.sh (Node.js 26; the script runs npm ci and rollup)."
   126	            }
   127	          }
   128	          EOF
   129	          npx --yes web-ext@8 sign \
   130	            --source-dir .amo-package \
   131	            --channel listed \
   132	            --api-key "$MOZILLA_JWT_ISSUER" \
   133	            --api-secret "$MOZILLA_JWT_SECRET" \
   134	            --upload-source-code singlefile-extension-source.zip \
   135	            --amo-metadata amo-metadata.json \
   136	            --approval-timeout 0

-- changed line nums --
     1	{
     2		"name": "single-file",
     3		"version": "1.2.4",
     4		"description": "SingleFile",
     5		"author": "Gildas Lormeau",
     6		"license": "AGPL-3.0-or-later",
     7		"scripts": {
     8			"build": "./build-extension.sh",
     9			"test": "node --test"
    10		},
    11		"type": "module",
    12		"dependencies": {
    13			"single-file-core": "link:../single-file-core"
    14		},
    15		"devDependencies": {
    16			"@eslint/js": "^10.0.1",
    17			"@rollup/plugin-node-resolve": "16.0.3",
    18			"eslint": "^10.0.0",
    19			"rollup": "^4.57.1"
    20		}
    21	}
     1	# Building the extension
     2	
     3	Requirements: Node.js 26, pnpm, the `zip` command, and a checkout of single-file-core (branch `prime`) in `../single-file-core`.
     4	
     5	Run:
     6	
     7	    ./build-extension.sh
     8	
     9	The script runs `pnpm install`, which links `../single-file-core`, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`. To rebuild only the `lib` folder, run `./build.sh`.
    10	
    11	## Difference with the published package
    12	
    13	The published package differs from this build by one string. The Woleet API key is injected at packaging time. This source contains the placeholder `WOLEET_API_KEY_PLACEHOLDER` in `src/lib/woleet/woleet.js`. The same placeholder appears in the bundled file `lib/single-file-extension-background.js`. Everything else is byte-identical.
     1	#!/bin/bash
     2	
     3	if ! command -v zip &> /dev/null; then
     4	    echo "zip is required, please install it"
     5	    exit 1
     6	fi
     7	
     8	pnpm install --frozen-lockfile
     9	
    10	./build.sh
    11	
    12	rm -f singlefile-extension-source.zip
    13	zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh
    14	
    15	rm -f singlefile-extension-firefox.zip
    16	
    17	# The Woleet API key is kept out of the repository and injected into the
    18	# packaged files only, from the WOLEET_API_KEY variable or the .woleet-key file

exec
/run/current-system/sw/bin/zsh -lc "rg -n \"terser|serialize-javascript\" pnpm-lock.yaml package.json || true; printf '\\n-- non-ascii count built zip min --\\n'; LC_ALL=C tr -d '\\11\\12\\15\\40-\\176' < lib/single-file-zip.min.js | wc -c; printf '\\n-- output syntax check --\\n'; for f in lib/*.js; do node --check \""'$f" >/dev/null || echo FAIL:$f; done' in /home/at/code/chrome/SingleFile
 succeeded in 138ms:

-- non-ascii count built zip min --
0

-- output syntax check --

exec
/run/current-system/sw/bin/zsh -lc 'wait-for-process-exit 818631 818632 818633 818634 818635' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
exec
/run/current-system/sw/bin/zsh -lc "ps -o pid,etime,args -p 818631,818632,818633,818634,818635 || true; printf '\\n-- review tails --\\n'; for f in /tmp/sf-reviews/singlefile/*.md; do echo ==="'$f===; tail -80 "$f"; done' in /home/at/code/chrome/SingleFile
 exited 1 in 0ms:
    PID     ELAPSED COMMAND
 818632       03:06 codex review --base 1518ca78 -c model=gpt-6.1-sol -c model_reasoning_effort=xhigh
 818633       03:06 codex review --base 1518ca78 -c model=gpt-5.6-sol -c model_reasoning_effort=xhigh
 818634       03:06 claude -p --model claude-fable-5-1 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3
 818635       03:06 claude -p --model claude-opus-5-5 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3

-- review tails --
zsh:1: ==/tmp/sf-reviews/singlefile/claude-fable-5-1.md=== not found

exec
/run/current-system/sw/bin/zsh -lc "for f in /tmp/sf-reviews/singlefile/*.md; do printf '\\n=== %s ===\\n' \""'$f"; tail -120 "$f"; done' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:

=== /tmp/sf-reviews/singlefile/claude-fable-5-1.md ===

=== /tmp/sf-reviews/singlefile/claude-opus-5-5.md ===

=== /tmp/sf-reviews/singlefile/codex-gpt-5.6-sol.md ===
    96	        name: Check the web-ext sign options
    97	        run: |
    98	          help=$(npx --yes web-ext@8 sign --help)
    99	          for option in --channel --api-key --api-secret --amo-metadata --upload-source-code --approval-timeout; do
   100	            if ! echo "$help" | grep -q -- "$option"; then
   101	              echo "web-ext sign no longer supports $option"
   102	              exit 1
   103	            fi
   104	          done
   105	      -
   106	        name: Attach the packages to the release
   107	        if: github.event_name == 'release'
   108	        env:
   109	          GH_TOKEN: ${{ github.token }}
   110	        run: gh release upload "${{ github.event.release.tag_name }}" singlefile-extension-firefox.zip singlefile-extension-source.zip --clobber
   111	      -
   112	        name: Submit to addons.mozilla.org
   113	        if: github.event_name == 'release' || !inputs.dry_run
   114	        env:
   115	          MOZILLA_JWT_ISSUER: ${{ secrets.MOZILLA_JWT_ISSUER }}
   116	          MOZILLA_JWT_SECRET: ${{ secrets.MOZILLA_JWT_SECRET }}
   117	        run: |
   118	          MOZILLA_JWT_ISSUER=$(printf %s "$MOZILLA_JWT_ISSUER" | tr -d "[:space:]")
   119	          MOZILLA_JWT_SECRET=$(printf %s "$MOZILLA_JWT_SECRET" | tr -d "[:space:]")
   120	          rm -rf .amo-package
   121	          unzip -q singlefile-extension-firefox.zip -d .amo-package
   122	          cat > amo-metadata.json << 'EOF'
   123	          {
   124	            "version": {
   125	              "approval_notes": "Build instructions are in README-BUILD.md in the source archive. The published package differs from the built source by one string: the Woleet API key, injected at packaging time (the source contains the placeholder WOLEET_API_KEY_PLACEHOLDER). Everything else is byte-identical when built with build-extension.sh (Node.js 26; the script runs npm ci and rollup)."
   126	            }
   127	          }
   128	          EOF
   129	          npx --yes web-ext@8 sign \
   130	            --source-dir .amo-package \
   131	            --channel listed \
   132	            --api-key "$MOZILLA_JWT_ISSUER" \
   133	            --api-secret "$MOZILLA_JWT_SECRET" \
   134	            --upload-source-code singlefile-extension-source.zip \
   135	            --amo-metadata amo-metadata.json \
   136	            --approval-timeout 0

-- changed line nums --
     1	{
     2		"name": "single-file",
     3		"version": "1.2.4",
     4		"description": "SingleFile",
     5		"author": "Gildas Lormeau",
     6		"license": "AGPL-3.0-or-later",
     7		"scripts": {
     8			"build": "./build-extension.sh",
     9			"test": "node --test"
    10		},
    11		"type": "module",
    12		"dependencies": {
    13			"single-file-core": "link:../single-file-core"
    14		},
    15		"devDependencies": {
    16			"@eslint/js": "^10.0.1",
    17			"@rollup/plugin-node-resolve": "16.0.3",
    18			"eslint": "^10.0.0",
    19			"rollup": "^4.57.1"
    20		}
    21	}
     1	# Building the extension
     2	
     3	Requirements: Node.js 26, pnpm, the `zip` command, and a checkout of single-file-core (branch `prime`) in `../single-file-core`.
     4	
     5	Run:
     6	
     7	    ./build-extension.sh
     8	
     9	The script runs `pnpm install`, which links `../single-file-core`, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`. To rebuild only the `lib` folder, run `./build.sh`.
    10	
    11	## Difference with the published package
    12	
    13	The published package differs from this build by one string. The Woleet API key is injected at packaging time. This source contains the placeholder `WOLEET_API_KEY_PLACEHOLDER` in `src/lib/woleet/woleet.js`. The same placeholder appears in the bundled file `lib/single-file-extension-background.js`. Everything else is byte-identical.
     1	#!/bin/bash
     2	
     3	if ! command -v zip &> /dev/null; then
     4	    echo "zip is required, please install it"
     5	    exit 1
     6	fi
     7	
     8	pnpm install --frozen-lockfile
     9	
    10	./build.sh
    11	
    12	rm -f singlefile-extension-source.zip
    13	zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh
    14	
    15	rm -f singlefile-extension-firefox.zip
    16	
    17	# The Woleet API key is kept out of the repository and injected into the
    18	# packaged files only, from the WOLEET_API_KEY variable or the .woleet-key file

exec
/run/current-system/sw/bin/zsh -lc "rg -n \"terser|serialize-javascript\" pnpm-lock.yaml package.json || true; printf '\\n-- non-ascii count built zip min --\\n'; LC_ALL=C tr -d '\\11\\12\\15\\40-\\176' < lib/single-file-zip.min.js | wc -c; printf '\\n-- output syntax check --\\n'; for f in lib/*.js; do node --check \""'$f" >/dev/null || echo FAIL:$f; done' in /home/at/code/chrome/SingleFile
 succeeded in 138ms:

-- non-ascii count built zip min --
0

-- output syntax check --

exec
/run/current-system/sw/bin/zsh -lc 'wait-for-process-exit 818631 818632 818633 818634 818635' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
exec
/run/current-system/sw/bin/zsh -lc "ps -o pid,etime,args -p 818631,818632,818633,818634,818635 || true; printf '\\n-- review tails --\\n'; for f in /tmp/sf-reviews/singlefile/*.md; do echo ==="'$f===; tail -80 "$f"; done' in /home/at/code/chrome/SingleFile
 exited 1 in 0ms:
    PID     ELAPSED COMMAND
 818632       03:06 codex review --base 1518ca78 -c model=gpt-6.1-sol -c model_reasoning_effort=xhigh
 818633       03:06 codex review --base 1518ca78 -c model=gpt-5.6-sol -c model_reasoning_effort=xhigh
 818634       03:06 claude -p --model claude-fable-5-1 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3
 818635       03:06 claude -p --model claude-opus-5-5 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3

-- review tails --
zsh:1: ==/tmp/sf-reviews/singlefile/claude-fable-5-1.md=== not found


=== /tmp/sf-reviews/singlefile/codex-gpt-6-astra.md ===
install exit status: 0
Progress: resolved 1, reused 0, downloaded 0, added 0
Packages: +95
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
Packages are cloned from the content-addressable store to the virtual store.
  Content-addressable store is at: /tmp/.pnpm-store/v11
  Virtual store is at:             node_modules/.pnpm
Progress: resolved 95, reused 95, downloaded 0, added 95, done

dependencies:
+ single-file-core 0.0.0 <- ../single-file-core

devDependencies:
+ @eslint/js 10.0.1
+ @rollup/plugin-node-resolve 16.0.3
+ eslint 10.12.0
+ rollup 4.64.4

Done in 362ms using pnpm v11.27.0

--- core dependency link ---
lrwxrwxrwx 1 at at 22 Oct 12 00:35 node_modules/single-file-core -> ../../single-file-core

--- build ---
build exit status: 1

single-file-core/single-file.js → lib/single-file.js...
[!] RollupError: Could not resolve entry module "single-file-core/single-file.js".
    at getRollupError (/tmp/singlefile-source-review.i7gcv1/extension/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/parseAst.js:300:41)
    at Object.error (/tmp/singlefile-source-review.i7gcv1/extension/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/parseAst.js:296:42)
    at ModuleLoader.loadEntryModule (/tmp/singlefile-source-review.i7gcv1/extension/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/rollup.js:23906:32)
    at async Promise.all (index 0)



exec
/run/current-system/sw/bin/zsh -lc "git status --short; printf '\\n--- workflow references ---\\n'; nl -ba .github/workflows/ci.yml | sed -n '14,38p'; nl -ba .github/workflows/publish.yml | sed -n '23,34p;120,136p'; printf '\\n--- source archive contents ---\\n'; REVIEW_DIR="'$(cat /tmp/singlefile-source-review-dir); unzip -Z1 "$REVIEW_DIR/source.zip" | grep -E '"'("'^package|''^pnpm|''^single-file-core|''^patches|''^lib/|''^README-BUILD)'"'" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
?? .claude/

--- workflow references ---
    14	      -
    15	        name: Checkout sources
    16	        uses: actions/checkout@v5
    17	      -
    18	        name: Set up Node.js
    19	        uses: actions/setup-node@v5
    20	        with:
    21	          node-version: 26
    22	          cache: npm
    23	      -
    24	        name: Install dependencies
    25	        run: npm ci
    26	      -
    27	        name: Run linter
    28	        run: npx eslint .
    29	      -
    30	        name: Run the unit tests
    31	        run: npm test
    32	      -
    33	        name: Build the extension packages
    34	        run: ./build-extension.sh
    35	      # the checked-in files in lib/ must be exactly what the sources produce
    36	      -
    37	        name: Check the committed build output
    38	        run: git diff --exit-code
    23	    steps:
    24	      -
    25	        name: Checkout sources
    26	        uses: actions/checkout@v5
    27	      -
    28	        name: Set up Node.js
    29	        uses: actions/setup-node@v5
    30	        with:
    31	          node-version: 26
    32	          cache: npm
    33	      -
    34	        name: Check the credentials are configured
   120	          rm -rf .amo-package
   121	          unzip -q singlefile-extension-firefox.zip -d .amo-package
   122	          cat > amo-metadata.json << 'EOF'
   123	          {
   124	            "version": {
   125	              "approval_notes": "Build instructions are in README-BUILD.md in the source archive. The published package differs from the built source by one string: the Woleet API key, injected at packaging time (the source contains the placeholder WOLEET_API_KEY_PLACEHOLDER). Everything else is byte-identical when built with build-extension.sh (Node.js 26; the script runs npm ci and rollup)."
   126	            }
   127	          }
   128	          EOF
   129	          npx --yes web-ext@8 sign \
   130	            --source-dir .amo-package \
   131	            --channel listed \
   132	            --api-key "$MOZILLA_JWT_ISSUER" \
   133	            --api-secret "$MOZILLA_JWT_SECRET" \
   134	            --upload-source-code singlefile-extension-source.zip \
   135	            --amo-metadata amo-metadata.json \
   136	            --approval-timeout 0

--- source archive contents ---
README-BUILD.md
package.json
pnpm-lock.yaml

codex
The local build, 21 unit tests, and lint checks pass. However, the dependency migration breaks the existing GitHub workflows and leaves the release source archive without reproducible core sources.

Full review comments:

- [P1] Migrate the CI and publishing workflows with the build — /home/at/code/chrome/SingleFile/build-extension.sh:8-8
  Both `.github/workflows/ci.yml` and `publish.yml` still use `actions/setup-node` with `cache: npm`, which fails after deletion of `package-lock.json`; CI also still runs `npm ci`. Neither workflow provisions pnpm or the sibling core checkout. Update both workflows for these prerequisites, including the `prime` checkout described in [AGENTS.md:98](AGENTS.md#L98), otherwise pull-request checks and release publishing cannot build this revision.

- [P2] Include reproducible core sources in the source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The publishing workflow uploads this zip to AMO as the source archive, but it now omits the required `single-file-core` sources and provides neither a repository URL nor an immutable revision to retrieve them. Extracting this archive in isolation lets pnpm create a dangling dependency link, then `./build.sh` fails with `Could not resolve entry module "single-file-core/single-file.js"`. Include the exact linked core sources, or pinned retrieval instructions, so reviewers can reproduce the submitted extension.
The local build, 21 unit tests, and lint checks pass. However, the dependency migration breaks the existing GitHub workflows and leaves the release source archive without reproducible core sources.

Full review comments:

- [P1] Migrate the CI and publishing workflows with the build — /home/at/code/chrome/SingleFile/build-extension.sh:8-8
  Both `.github/workflows/ci.yml` and `publish.yml` still use `actions/setup-node` with `cache: npm`, which fails after deletion of `package-lock.json`; CI also still runs `npm ci`. Neither workflow provisions pnpm or the sibling core checkout. Update both workflows for these prerequisites, including the `prime` checkout described in [AGENTS.md:98](AGENTS.md#L98), otherwise pull-request checks and release publishing cannot build this revision.

- [P2] Include reproducible core sources in the source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The publishing workflow uploads this zip to AMO as the source archive, but it now omits the required `single-file-core` sources and provides neither a repository URL nor an immutable revision to retrieve them. Extracting this archive in isolation lets pnpm create a dangling dependency link, then `./build.sh` fails with `Could not resolve entry module "single-file-core/single-file.js"`. Include the exact linked core sources, or pinned retrieval instructions, so reviewers can reproduce the submitted extension.

=== /tmp/sf-reviews/singlefile/codex-gpt-6.1-sol.md ===
{"dir":"/tmp/singlefile-review-build-8VUgjC","bundles":19,"nonASCII":0}

exec
/run/current-system/sw/bin/zsh -lc 'root=$(mktemp -d /tmp/singlefile-review-clean-XXXXXX)
mkdir "$root/SingleFile"
git archive HEAD | tar -x -C "$root/SingleFile"
cd "$root/SingleFile"
printf '"'--- clean checkout: %s ---\\n' \""'$PWD"
pnpm install --offline --frozen-lockfile --ignore-scripts
install_status=$?
printf '"'\\ninstall status: %s\\n' \""'$install_status"
./build.sh
build_status=$?
printf '"'\\nbuild status without sibling core: %s\\n' \""'$build_status"
printf '"'\\nroot lockfiles used by setup-node npm caching:\\n'
find . -maxdepth 1 \\( -name package-lock.json -o -name npm-shrinkwrap.json -o -name yarn.lock \\) -print
zip -q -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh
printf '\\nsource archive core/patch entries:\\n'
unzip -Z1 singlefile-extension-source.zip | grep -E 'single-file-core|patches' || true
printf '\\ncore link created by install:\\n'
ls -l node_modules/single-file-core" in /home/at/code/chrome/SingleFile
 succeeded in 741ms:
--- clean checkout: /tmp/singlefile-review-clean-Ma2EMr/SingleFile ---
✓ Lockfile passes supply-chain policies (verified 4m ago)
Lockfile is up to date, resolution step is skipped
Progress: resolved 1, reused 0, downloaded 0, added 0
Packages: +95
++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
Packages are cloned from the content-addressable store to the virtual store.
  Content-addressable store is at: /tmp/.pnpm-store/v11
  Virtual store is at:             node_modules/.pnpm
Progress: resolved 95, reused 95, downloaded 0, added 95, done

dependencies:
+ single-file-core 0.0.0 <- ../single-file-core

devDependencies:
+ @eslint/js 10.0.1
+ @rollup/plugin-node-resolve 16.0.3
+ eslint 10.12.0
+ rollup 4.64.4

Done in 468ms using pnpm v11.27.0

install status: 0

single-file-core/single-file.js → lib/single-file.js...
[!] RollupError: Could not resolve entry module "single-file-core/single-file.js".
    at getRollupError (/tmp/singlefile-review-clean-Ma2EMr/SingleFile/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/parseAst.js:300:41)
    at Object.error (/tmp/singlefile-review-clean-Ma2EMr/SingleFile/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/parseAst.js:296:42)
    at ModuleLoader.loadEntryModule (/tmp/singlefile-review-clean-Ma2EMr/SingleFile/node_modules/.pnpm/rollup@4.64.4/node_modules/rollup/dist/shared/rollup.js:23906:32)
    at async Promise.all (index 0)



build status without sibling core: 1

root lockfiles used by setup-node npm caching:

source archive core/patch entries:

core link created by install:
lrwxrwxrwx 1 at at 22 Oct 12 00:35 node_modules/single-file-core -> ../../single-file-core

exec
/run/current-system/sw/bin/zsh -lc "nl -ba AGENTS.md | sed -n '92,104p'; git status --short; rg -n --max-columns 180 'source archive|pnpm|prime|single-file-core' README* .github/workflows/* AGENTS.md; git show 1518ca78c17c4196590aedaffa52c70d51f273ab:patches/single-file-core/README.md; rg --files --hidden -g AGENTS.override.md -g AGENTS.md -g '"'!.git'"' -g '"'!node_modules'"' -g '"'!.claude'"' /home/at/code/chrome/SingleFile/.github" in /home/at/code/chrome/SingleFile
 exited 1 in 0ms:
    92	Sometimes a program can log or assert to generate interesting observations which feed into further development of the program. We do our own science on the outputs later to improve the program.
    93	
    94	When there are multiple good ways to implement something, especially involving state or the definition of a type: please ask the user. User loves AskUserQuestion.
    95	
    96	# After making changes
    97	
    98	The page-capture engine is `single-file-core`, linked from `../single-file-core`: change it there, as commits on its `prime` branch, and run its tests there with `deno run --allow-read --allow-run test/run.js` (they pin happy-dom 20.14.5, so install with `pnpm install --config.resolution-mode=lowest-direct --config.lockfile=false`). The bundles in `lib/` are not committed; `./build.sh` rebuilds them from `src/` and single-file-core. Then run:
    99	
   100		node --test
   101		pnpm exec eslint src
   102	
   103	Never `git commit -a` because there may be others working; stage changes manually.
   104	
?? .claude/
AGENTS.md:10:environment = "npm is a stub on this machine; use pnpm, npx, or bun."
AGENTS.md:12:[Omitted long matching line]
AGENTS.md:19:[Omitted long matching line]
AGENTS.md:26:npm is a stub on this machine; use pnpm, npx, or bun.
AGENTS.md:98:[Omitted long matching line]
AGENTS.md:101:	pnpm exec eslint src
.github/workflows/publish.yml:125:[Omitted long matching line]
.github/workflows/ci.yml:42:      # through it (single-file-core doc/singlefile-archive.md, 2.1 and 5.8). terser
README-BUILD.md:3:Requirements: Node.js 26, pnpm, the `zip` command, and a checkout of single-file-core (branch `prime`) in `../single-file-core`.
README-BUILD.md:9:[Omitted long matching line]
The bundles in `lib/` built from single-file-core are built from v1.6.28 with these patches
applied, in order. `./build.sh` applies them to `node_modules/single-file-core` before running
rollup, so install the dependencies (`npm ci` installs the version in `package-lock.json`) and run it.

codex
Local tests, lint, and all 19 bundle builds pass with the existing sibling checkout. However, clean CI and publishing builds are broken, and the submitted source archive no longer contains sufficient sources to reproduce the extension.

Full review comments:

- [P1] Migrate the CI and publishing workflows to pnpm — /home/at/code/chrome/SingleFile/build-extension.sh:8-8
  Both GitHub workflows still configure `actions/setup-node` with `cache: npm`, and CI still runs `npm ci`. With `package-lock.json` deleted, setup-node cannot locate its supported lockfile, so pull-request checks and publishing fail before building. Provision pnpm and update the cache and installation steps alongside this change.

- [P1] Check out the linked core repository in automated builds — /home/at/code/chrome/SingleFile/package.json:13-13
  On a clean runner, both workflows check out only this repository, leaving `../single-file-core` absent. Even after migrating them to pnpm, installation creates a dangling link and Rollup fails with `Could not resolve entry module "single-file-core/single-file.js"`; this is reproducible from a clean checkout. Provide the patched sibling checkout before installing or building, using the `prime` branch specified in [AGENTS.md:98](AGENTS.md#L98).

- [P2] Include the linked core sources in the submitted source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The source archive now contains neither the patched core nor a way to retrieve its exact revision, while `package.json` requires an external sibling checkout. This affects the existing publishing path: `.github/workflows/publish.yml` uploads this archive to AMO with instructions claiming it reproduces the package. A reviewer cannot rebuild it from the supplied sources. Include a snapshot of the linked core and build instructions matching the archive layout.
Local tests, lint, and all 19 bundle builds pass with the existing sibling checkout. However, clean CI and publishing builds are broken, and the submitted source archive no longer contains sufficient sources to reproduce the extension.

Full review comments:

- [P1] Migrate the CI and publishing workflows to pnpm — /home/at/code/chrome/SingleFile/build-extension.sh:8-8
  Both GitHub workflows still configure `actions/setup-node` with `cache: npm`, and CI still runs `npm ci`. With `package-lock.json` deleted, setup-node cannot locate its supported lockfile, so pull-request checks and publishing fail before building. Provision pnpm and update the cache and installation steps alongside this change.

- [P1] Check out the linked core repository in automated builds — /home/at/code/chrome/SingleFile/package.json:13-13
  On a clean runner, both workflows check out only this repository, leaving `../single-file-core` absent. Even after migrating them to pnpm, installation creates a dangling link and Rollup fails with `Could not resolve entry module "single-file-core/single-file.js"`; this is reproducible from a clean checkout. Provide the patched sibling checkout before installing or building, using the `prime` branch specified in [AGENTS.md:98](AGENTS.md#L98).

- [P2] Include the linked core sources in the submitted source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The source archive now contains neither the patched core nor a way to retrieve its exact revision, while `package.json` requires an external sibling checkout. This affects the existing publishing path: `.github/workflows/publish.yml` uploads this archive to AMO with instructions claiming it reproduces the package. A reviewer cannot rebuild it from the supplied sources. Include a snapshot of the linked core and build instructions matching the archive layout.

exec
/run/current-system/sw/bin/zsh -lc 'for p in 818632 818633 818634 818635; do if test -d /proc/$p; then echo running:$p; fi; done; for f in /tmp/sf-reviews/singlefile/*.md; do printf '"'%s %s\\n' \""'$(stat -c %s "$f")" "$f"; done' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
running:818633
running:818634
running:818635
0 /tmp/sf-reviews/singlefile/claude-fable-5-1.md
0 /tmp/sf-reviews/singlefile/claude-opus-5-5.md
244735 /tmp/sf-reviews/singlefile/codex-gpt-5.6-sol.md
124744 /tmp/sf-reviews/singlefile/codex-gpt-6-astra.md
1357906 /tmp/sf-reviews/singlefile/codex-gpt-6.1-sol.md

exec
/run/current-system/sw/bin/zsh -lc 'for i in 1 2 3 4 5; do alive=0; for p in 818633 818634 818635; do test -d /proc/$p && alive=1; done; test "$alive" -eq 0 && break; wait-for-process-exit 818633 818634 818635 2>/dev/null || true; done; ps -o pid,etime,args -p 818633,818634,818635 || true' in /home/at/code/chrome/SingleFile
 exited 130 in 17091ms:
exec
/run/current-system/sw/bin/zsh -lc "ps -o pid,etime,args -p 818633,818634,818635 || true; printf '\\n'; for f in /tmp/sf-reviews/singlefile/codex-gpt-5.6-sol.md /tmp/sf-reviews/singlefile/claude-fable-5-1.md /tmp/sf-reviews/singlefile/claude-opus-5-5.md; do printf '%s %s\\n' \""'$(stat -c %s "$f")" "$f"; tail -35 "$f"; done' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
    PID     ELAPSED COMMAND
 818633       04:03 codex review --base 1518ca78 -c model=gpt-5.6-sol -c model_reasoning_effort=xhigh
 818634       04:03 claude -p --model claude-fable-5-1 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3
 818635       04:03 claude -p --model claude-opus-5-5 --effort xhigh /code-review xhigh commits 1518ca78..83225eb3

245689 /tmp/sf-reviews/singlefile/codex-gpt-5.6-sol.md
  Both GitHub workflows still configure `actions/setup-node` with `cache: npm`, and CI still runs `npm ci`. With `package-lock.json` deleted, setup-node cannot locate its supported lockfile, so pull-request checks and publishing fail before building. Provision pnpm and update the cache and installation steps alongside this change.

- [P1] Check out the linked core repository in automated builds — /home/at/code/chrome/SingleFile/package.json:13-13
  On a clean runner, both workflows check out only this repository, leaving `../single-file-core` absent. Even after migrating them to pnpm, installation creates a dangling link and Rollup fails with `Could not resolve entry module "single-file-core/single-file.js"`; this is reproducible from a clean checkout. Provide the patched sibling checkout before installing or building, using the `prime` branch specified in [AGENTS.md:98](AGENTS.md#L98).

- [P2] Include the linked core sources in the submitted source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The source archive now contains neither the patched core nor a way to retrieve its exact revision, while `package.json` requires an external sibling checkout. This affects the existing publishing path: `.github/workflows/publish.yml` uploads this archive to AMO with instructions claiming it reproduces the package. A reviewer cannot rebuild it from the supplied sources. Include a snapshot of the linked core and build instructions matching the archive layout.
Local tests, lint, and all 19 bundle builds pass with the existing sibling checkout. However, clean CI and publishing builds are broken, and the submitted source archive no longer contains sufficient sources to reproduce the extension.

Full review comments:

- [P1] Migrate the CI and publishing workflows to pnpm — /home/at/code/chrome/SingleFile/build-extension.sh:8-8
  Both GitHub workflows still configure `actions/setup-node` with `cache: npm`, and CI still runs `npm ci`. With `package-lock.json` deleted, setup-node cannot locate its supported lockfile, so pull-request checks and publishing fail before building. Provision pnpm and update the cache and installation steps alongside this change.

- [P1] Check out the linked core repository in automated builds — /home/at/code/chrome/SingleFile/package.json:13-13
  On a clean runner, both workflows check out only this repository, leaving `../single-file-core` absent. Even after migrating them to pnpm, installation creates a dangling link and Rollup fails with `Could not resolve entry module "single-file-core/single-file.js"`; this is reproducible from a clean checkout. Provide the patched sibling checkout before installing or building, using the `prime` branch specified in [AGENTS.md:98](AGENTS.md#L98).

- [P2] Include the linked core sources in the submitted source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The source archive now contains neither the patched core nor a way to retrieve its exact revision, while `package.json` requires an external sibling checkout. This affects the existing publishing path: `.github/workflows/publish.yml` uploads this archive to AMO with instructions claiming it reproduces the package. A reviewer cannot rebuild it from the supplied sources. Include a snapshot of the linked core and build instructions matching the archive layout.

exec
/run/current-system/sw/bin/zsh -lc 'for p in 818632 818633 818634 818635; do if test -d /proc/$p; then echo running:$p; fi; done; for f in /tmp/sf-reviews/singlefile/*.md; do printf '"'%s %s\\n' \""'$(stat -c %s "$f")" "$f"; done' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
running:818633
running:818634
running:818635
0 /tmp/sf-reviews/singlefile/claude-fable-5-1.md
0 /tmp/sf-reviews/singlefile/claude-opus-5-5.md
244735 /tmp/sf-reviews/singlefile/codex-gpt-5.6-sol.md
124744 /tmp/sf-reviews/singlefile/codex-gpt-6-astra.md
1357906 /tmp/sf-reviews/singlefile/codex-gpt-6.1-sol.md

exec
/run/current-system/sw/bin/zsh -lc 'for i in 1 2 3 4 5; do alive=0; for p in 818633 818634 818635; do test -d /proc/$p && alive=1; done; test "$alive" -eq 0 && break; wait-for-process-exit 818633 818634 818635 2>/dev/null || true; done; ps -o pid,etime,args -p 818633,818634,818635 || true' in /home/at/code/chrome/SingleFile
 exited 130 in 17091ms:
0 /tmp/sf-reviews/singlefile/claude-fable-5-1.md
0 /tmp/sf-reviews/singlefile/claude-opus-5-5.md

exec
/run/current-system/sw/bin/zsh -lc "rg -n '[\"'\"']single-file-core[\"'\"']' ../single-file-core src --glob '*.js' || true; printf '\\n-- top-level this rough search --\\n'; rg -n '"'^'"\\s*(const|let|var)?["'^'"\\n]*\\bthis\\b' src ../single-file-core --glob '*.js' | head -200" in /home/at/code/chrome/SingleFile
 exited 1 in 0ms:
zsh:1: unmatched '

exec
/run/current-system/sw/bin/zsh -lc "rg -n '([\"'\"'])single-file-core\\1' ../single-file-core src --glob '*.js' || true
printf '\\n-- top-level this rough search --\\n'
rg -n '"'^'"\\s*(const|let|var)?["'^'"\\n]*\\bthis\\b' src ../single-file-core --glob '*.js' | head -200" in /home/at/code/chrome/SingleFile
 exited 1 in 0ms:
zsh:3: unmatched "

exec
/run/current-system/sw/bin/zsh -lc "rg -n 'single-file-core' ../single-file-core src --glob '*.js' || true
printf '\\n-- top-level this rough search --\\n'
rg -n '"'^'"\\s*(const|let|var)?["'^[:cntrl:]]*'"\\bthis\\b' src ../single-file-core --glob '*.js' | head -200" in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
src/core/bg/config.js:33:import { DEFAULT_MAX_APPENDED_DATA_LENGTH } from "single-file-core/processors/compression/compression-constants.js";

-- top-level this rough search --
../single-file-core/single-file-editor-helper.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/single-file-editor-helper.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/single-file-editor-helper.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/single-file-hooks-frames.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/single-file-hooks-frames.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/single-file-hooks-frames.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/single-file-infobar.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/single-file-infobar.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/single-file-infobar.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/single-file-archive.js:7: *   The code in this file is free software: you can redistribute it and/or
../single-file-core/single-file-archive.js:12: *   The code in this file is distributed in the hope that it will be useful,
../single-file-core/single-file-archive.js:19: *   AGPL normally required by section 4, provided you include this license
../single-file-core/processors/index.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/index.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/index.js:19: *   AGPL normally required by section 4, provided you include this license 
src/index.js:7: *   The code in this file is free software: you can redistribute it and/or 
src/index.js:12: *   The code in this file is distributed in the hope that it will be useful, 
src/index.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/lazy/content/content-lazy-loader.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/lazy/content/content-lazy-loader.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/lazy/content/content-lazy-loader.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/single-file-frames.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/single-file-frames.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/single-file-frames.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/compression/compression-packager.js:7: *   The code in this file is free software: you can redistribute it and/or
../single-file-core/processors/compression/compression-packager.js:12: *   The code in this file is distributed in the hope that it will be useful,
../single-file-core/processors/compression/compression-packager.js:19: *   AGPL normally required by section 4, provided you include this license
../single-file-core/modules/index.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/index.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/index.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/compression/compression-extract.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/compression/compression-extract.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/compression/compression-extract.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/html-serializer.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/html-serializer.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/html-serializer.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/compression/compression.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/compression/compression.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/compression/compression.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/template-parser.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/template-parser.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/template-parser.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/template-parser.js:40:	function ctor() { this.constructor = child; }
../single-file-core/modules/template-parser.js:46:	this.message = message;
../single-file-core/modules/template-parser.js:47:	this.expected = expected;
../single-file-core/modules/template-parser.js:48:	this.found = found;
../single-file-core/modules/template-parser.js:49:	this.location = location;
../single-file-core/modules/template-parser.js:50:	this.name = "SyntaxError";
../single-file-core/modules/template-parser.js:53:		Error.captureStackTrace(this, peg$SyntaxError);
../single-file-core/modules/css-rules-minifier.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/css-rules-minifier.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/css-rules-minifier.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/compression/compression-display.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/compression/compression-display.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/compression/compression-display.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/html-minifier.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/html-minifier.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/html-minifier.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/html-images-alt-minifier.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/html-images-alt-minifier.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/html-images-alt-minifier.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/css-scope-prelude-parser.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/css-scope-prelude-parser.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/css-scope-prelude-parser.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/css-scope-prelude-parser.js:57:					// keep this conservative: disallow known pseudo-element names if used as pseudo-class
../single-file-core/processors/compression/compression-router.js:7: *   The code in this file is free software: you can redistribute it and/or
../single-file-core/processors/compression/compression-router.js:12: *   The code in this file is distributed in the hope that it will be useful,
../single-file-core/processors/compression/compression-router.js:19: *   AGPL normally required by section 4, provided you include this license
../single-file-core/processors/compression/compression-router.js:42:	const UNARCHIVED_TITLE = "Not saved in this archive";
../single-file-core/modules/css-selector-sanitizer.js:8: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/css-selector-sanitizer.js:13: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/css-selector-sanitizer.js:20: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/css-selector-sanitizer.js:84:	// parses it into the selector list the rest of this module walks.
../single-file-core/modules/css-specificity.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/css-specificity.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/css-specificity.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/compression/compression-constants.js:7: *   The code in this file is free software: you can redistribute it and/or
../single-file-core/processors/compression/compression-constants.js:12: *   The code in this file is distributed in the hope that it will be useful,
../single-file-core/processors/compression/compression-constants.js:19: *   AGPL normally required by section 4, provided you include this license
../single-file-core/modules/css-identifier.js:7: *   The code in this file is free software: you can redistribute it and/or
../single-file-core/modules/css-identifier.js:12: *   The code in this file is distributed in the hope that it will be useful,
../single-file-core/modules/css-identifier.js:19: *   AGPL normally required by section 4, provided you include this license
../single-file-core/modules/css-medias-alt-minifier.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/css-medias-alt-minifier.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/css-medias-alt-minifier.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/css-nested-rules.js:7: *   The code in this file is free software: you can redistribute it and/or
../single-file-core/modules/css-nested-rules.js:12: *   The code in this file is distributed in the hope that it will be useful,
../single-file-core/modules/css-nested-rules.js:19: *   AGPL normally required by section 4, provided you include this license
../single-file-core/processors/hooks/content/content-hooks-frames.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/hooks/content/content-hooks-frames.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/hooks/content/content-hooks-frames.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/hooks/content/content-hooks-frames.js:58:// only when a capture needs them, so nothing in this world has to listen to the page before
../single-file-core/vendor/css-unescape.js:7: * of this software and associated documentation files (the "Software"), to deal
../single-file-core/vendor/css-unescape.js:13: * The above copyright notice and this permission notice shall be included in all
../single-file-core/vendor/css-unescape.js:32: * of this software and associated documentation files (the "Software"), to deal
../single-file-core/vendor/css-unescape.js:38: * The above copyright notice and this permission notice shall be included in
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:155:					if (methodName == "open" || this.readyState != "loading" || !this.currentScript) {
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:157:							this.dispatchEvent(new CustomEvent(DOCUMENT_OPEN_EVENT));
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:163:					return method.apply(this, args);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:174:					return hook.call(this, method, arguments);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:322:					const boundingRect = globalThis._singleFile_getBoundingClientRect.call(this);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:323:					if (this == scrollingElement) {
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:580:			const result = method.apply(this, args);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:581:			const observer = observersData.get(this);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:592:			const result = originalReplaceSync.apply(this, [text]);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:593:			adoptedStylesheetsData.set(this, text);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:605:			const result = await orginalReplace.apply(this, [text]);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:606:			adoptedStylesheetsData.set(this, text);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:618:			const result = originalInsertRule.apply(this, [rule, arguments[1]]);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:619:			adoptedStylesheetsData.delete(this);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:620:			adoptedStylesheetsTexts.delete(this);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:632:			const result = originalDeleteRule.apply(this, [index]);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:633:			adoptedStylesheetsData.delete(this);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:634:			adoptedStylesheetsTexts.delete(this);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:649:			const shadowRoot = originalAttachShadow.apply(this, [init]);
../single-file-core/processors/hooks/content/content-hooks-frames-web.js:650:			shadowRootsData.set(this, shadowRoot);
../single-file-core/modules/template-formatter.js:7: *   The code in this file is free software: you can redistribute it and/or
../single-file-core/modules/template-formatter.js:12: *   The code in this file is distributed in the hope that it will be useful,
../single-file-core/modules/template-formatter.js:19: *   AGPL normally required by section 4, provided you include this license
../single-file-core/modules/template-formatter.js:1919:// License, v. 2.0. If a copy of the MPL was not distributed with this
../single-file-core/modules/template-formatter.js:1922:// Please pull this list from, and only from https://publicsuffix.org/list/public_suffix_list.dat,
../single-file-core/modules/template-formatter.js:1925:// Instructions on pulling and using this list can be found at https://publicsuffix.org/list/.
../single-file-core/modules/template-formatter.js:2574:// bv : No registrations at this time.
../single-file-core/modules/template-formatter.js:7474:// sj : No registrations at this time.
../single-file-core/modules/template-formatter.js:8293:// U-label, and follow this format:
../single-file-core/modules/template-formatter.js:14140:groks-this.info
../single-file-core/processors/frame-tree/content/content-frame-tree.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/processors/frame-tree/content/content-frame-tree.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/processors/frame-tree/content/content-frame-tree.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/modules/css-fonts-minifier.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/modules/css-fonts-minifier.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/modules/css-fonts-minifier.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/single-file-bootstrap.js:7: *   The code in this file is free software: you can redistribute it and/or 
../single-file-core/single-file-bootstrap.js:12: *   The code in this file is distributed in the hope that it will be useful, 
../single-file-core/single-file-bootstrap.js:19: *   AGPL normally required by section 4, provided you include this license 
../single-file-core/test/run.js:2:// of shell commands. Two failure modes are worth naming, because this exists to remove the first
../single-file-core/test/run.js:7:// quietly. Keep this list in step when a helper or a tool is added.
../single-file-core/test/run.js:88:		// module scope. Nothing in a suite needs it; widen no further than this.
../single-file-core/zip-build/lib/fflate.js:1:// DEFLATE is a complex format; to read this code, you should probably check the RFC first:
../single-file-core/zip-build/lib/fflate.js:3:// You may also wish to take a look at the guide I made about this program:
../single-file-core/zip-build/lib/fflate.js:30:// aliases for shorter compressed code (most minifers don't do this)
../single-file-core/zip-build/lib/fflate.js:168: * Codes for errors generated within this library
../single-file-core/zip-build/lib/fflate.js:246:            // BFINAL - this is only 1 when last chunk is next
../single-file-core/zip-build/lib/fflate.js:328:        // Make sure the buffer can hold this + the largest possible addition
../single-file-core/zip-build/lib/fflate.js:455:        // TODO: find out how this code works (debt)
../single-file-core/zip-build/lib/fflate.js:628:    // writing to this writes to the output buffer
../single-file-core/zip-build/lib/fflate.js:657:            // this data is not yet processed ("wait" for wait index)
../single-file-core/zip-build/lib/fflate.js:687:                                // now, find the rarest 2-byte sequence within this
../single-file-core/zip-build/lib/fflate.js:709:                    // Make sure this is recognized as a len/dist with 28th bit (2^28)
../single-file-core/zip-build/lib/fflate.js:825:// The only parameter to this function is a closure that returns an array of variables outside of the function scope.
../single-file-core/zip-build/lib/fflate.js:1020:    this.ondata = cb;
../single-file-core/zip-build/lib/fflate.js:1030:        this.ondata = cb;
../single-file-core/zip-build/lib/fflate.js:1031:        this.o = opts || {};
../single-file-core/zip-build/lib/fflate.js:1032:        this.s = { l: 0, i: 32768, w: 32768, z: 32768 };
../single-file-core/zip-build/lib/fflate.js:1035:        this.b = new u8(98304);
../single-file-core/zip-build/lib/fflate.js:1036:        if (this.o.dictionary) {
../single-file-core/zip-build/lib/fflate.js:1037:            var dict = this.o.dictionary.subarray(-32768);
../single-file-core/zip-build/lib/fflate.js:1038:            this.b.set(dict, 32768 - dict.length);
../single-file-core/zip-build/lib/fflate.js:1039:            this.s.i = 32768 - dict.length;
../single-file-core/zip-build/lib/fflate.js:1043:        this.ondata(dopt(c, this.o, 0, 0, this.s), f);
../single-file-core/zip-build/lib/fflate.js:1048:     * @param final Whether this is the last chunk
../single-file-core/zip-build/lib/fflate.js:1051:        if (!this.ondata)
../single-file-core/zip-build/lib/fflate.js:1053:        if (this.s.l)
../single-file-core/zip-build/lib/fflate.js:1055:        var endLen = chunk.length + this.s.z;
../single-file-core/zip-build/lib/fflate.js:1056:        if (endLen > this.b.length) {
../single-file-core/zip-build/lib/fflate.js:1057:            if (endLen > 2 * this.b.length - 32768) {
../single-file-core/zip-build/lib/fflate.js:1059:                newBuf.set(this.b.subarray(0, this.s.z));
../single-file-core/zip-build/lib/fflate.js:1060:                this.b = newBuf;
../single-file-core/zip-build/lib/fflate.js:1062:            var split = this.b.length - this.s.z;
../single-file-core/zip-build/lib/fflate.js:1063:            this.b.set(chunk.subarray(0, split), this.s.z);
../single-file-core/zip-build/lib/fflate.js:1064:            this.s.z = this.b.length;
../single-file-core/zip-build/lib/fflate.js:1065:            this.p(this.b, false);
../single-file-core/zip-build/lib/fflate.js:1066:            this.b.set(this.b.subarray(-32768));
../single-file-core/zip-build/lib/fflate.js:1067:            this.b.set(chunk.subarray(split), 32768);
../single-file-core/zip-build/lib/fflate.js:1068:            this.s.z = chunk.length - split + 32768;
../single-file-core/zip-build/lib/fflate.js:1069:            this.s.i = 32766, this.s.w = 32768;
../single-file-core/zip-build/lib/fflate.js:1072:            this.b.set(chunk, this.s.z);
../single-file-core/zip-build/lib/fflate.js:1073:            this.s.z += chunk.length;
../single-file-core/zip-build/lib/fflate.js:1075:        this.s.l = final & 1;
../single-file-core/zip-build/lib/fflate.js:1076:        if (this.s.z > this.s.w + 8191 || final) {
../single-file-core/zip-build/lib/fflate.js:1077:            this.p(this.b, final || false);
../single-file-core/zip-build/lib/fflate.js:1078:            this.s.w = this.s.i, this.s.i -= 2;
../single-file-core/zip-build/lib/fflate.js:1082:            this.s = this.o = {};
../single-file-core/zip-build/lib/fflate.js:1083:            this.b = et;
../single-file-core/zip-build/lib/fflate.js:1095:        if (!this.ondata)
../single-file-core/zip-build/lib/fflate.js:1097:        if (this.s.l)
../single-file-core/zip-build/lib/fflate.js:1099:        this.p(this.b, false);
../single-file-core/zip-build/lib/fflate.js:1100:        this.s.w = this.s.i, this.s.i -= 2;
../single-file-core/zip-build/lib/fflate.js:1101:        // could technically skip writing the type-0 block for (this.s.r & 7) == 0,
../single-file-core/zip-build/lib/fflate.js:1105:            c[0] = this.s.r >> 3;
../single-file-core/zip-build/lib/fflate.js:1107:            var ep = wfblk(c, this.s.r, et);
../single-file-core/zip-build/lib/fflate.js:1108:            this.s.r = 0;
../single-file-core/zip-build/lib/fflate.js:1109:            this.ondata(c.subarray(0, ep >> 3), false);
../single-file-core/zip-build/lib/fflate.js:1123:        ], this, StrmOpt.call(this, opts, cb), function (ev) {
../single-file-core/zip-build/lib/fflate.js:1157:        this.ondata = cb;
../single-file-core/zip-build/lib/fflate.js:1159:        this.s = { i: 0, b: dict ? dict.length : 0 };
../single-file-core/zip-build/lib/fflate.js:1160:        this.o = new u8(32768);

exec
/run/current-system/sw/bin/zsh -lc 'for p in 818633 818634 818635; do test -d /proc/$p && echo running:$p; done; for f in /tmp/sf-reviews/singlefile/claude-*.md; do printf '"'%s %s\\n' \""'$(stat -c %s "$f")" "$f"; done' in /home/at/code/chrome/SingleFile
 succeeded in 0ms:
running:818633
running:818634
running:818635
0 /tmp/sf-reviews/singlefile/claude-fable-5-1.md
0 /tmp/sf-reviews/singlefile/claude-opus-5-5.md

codex
The local build and tests pass when the sibling core checkout already exists. Clean CI, publishing, and AMO source builds are broken because the package-manager workflows and required core sources were not migrated with the build configuration.

Full review comments:

- [P1] Migrate the GitHub workflows to pnpm — /home/at/code/chrome/SingleFile/build-extension.sh:8-8
  Both GitHub workflows still configure `actions/setup-node` with `cache: npm`, while this patch deletes the npm lockfile; CI also continues to run `npm ci`. Consequently pull-request checks and publishing fail before reaching the new build command. Provision/cache pnpm and update the installation commands in both workflows.

- [P1] Check out the linked core in automated builds — /home/at/code/chrome/SingleFile/package.json:13-13
  After the workflows are migrated to pnpm, their sole checkout step still leaves `../single-file-core` absent. pnpm silently creates a dangling link, and Rollup then fails with `Could not resolve entry module "single-file-core/single-file.js"`. Check out the required `prime` core revision at the sibling path specified by [AGENTS.md:98](AGENTS.md#L98) before installing or building.

- [P2] Include the core snapshot in the AMO source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The publishing workflow uploads this zip to AMO, but the archive contains neither the linked core sources nor an immutable revision from which to retrieve them. Building an extracted archive creates a dangling dependency link and fails at Rollup's first entry, so reviewers cannot reproduce the submitted extension. Include the exact core snapshot and matching build instructions.
The local build and tests pass when the sibling core checkout already exists. Clean CI, publishing, and AMO source builds are broken because the package-manager workflows and required core sources were not migrated with the build configuration.

Full review comments:

- [P1] Migrate the GitHub workflows to pnpm — /home/at/code/chrome/SingleFile/build-extension.sh:8-8
  Both GitHub workflows still configure `actions/setup-node` with `cache: npm`, while this patch deletes the npm lockfile; CI also continues to run `npm ci`. Consequently pull-request checks and publishing fail before reaching the new build command. Provision/cache pnpm and update the installation commands in both workflows.

- [P1] Check out the linked core in automated builds — /home/at/code/chrome/SingleFile/package.json:13-13
  After the workflows are migrated to pnpm, their sole checkout step still leaves `../single-file-core` absent. pnpm silently creates a dangling link, and Rollup then fails with `Could not resolve entry module "single-file-core/single-file.js"`. Check out the required `prime` core revision at the sibling path specified by [AGENTS.md:98](AGENTS.md#L98) before installing or building.

- [P2] Include the core snapshot in the AMO source archive — /home/at/code/chrome/SingleFile/build-extension.sh:13-13
  The publishing workflow uploads this zip to AMO, but the archive contains neither the linked core sources nor an immutable revision from which to retrieve them. Building an extracted archive creates a dangling dependency link and fails at Rollup's first entry, so reviewers cannot reproduce the submitted extension. Include the exact core snapshot and matching build instructions.
