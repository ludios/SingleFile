# Building the extension

Requirements: Node.js 26, pnpm, the `zip` command, and a checkout of single-file-core (branch `prime`) in `../single-file-core`.

Run:

    ./build-extension.sh

The script runs `pnpm install`, which links `../single-file-core`, builds the `lib` folder with rollup, and produces `singlefile-extension-firefox.zip`. To rebuild only the `lib` folder, run `./build.sh`.

## Difference with the published package

The published package differs from this build by three strings. The Woleet API key is injected at packaging time. This source contains the placeholder `WOLEET_API_KEY_PLACEHOLDER` in `src/lib/woleet/woleet.js`. The same placeholder appears in the bundled file `lib/single-file-extension-background.js`. The published package also records the git commits it was built from, of the extension and of single-file-core, in `lib/single-file-extension-background.js` and `lib/single-file-extension-editor.js`; this source is no git checkout, so the two strings are empty in this build. Everything else is byte-identical.
