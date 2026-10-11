The bundles in `lib/` built from single-file-core are built from v1.6.28 with these patches
applied, in order. `./build.sh` applies them to `node_modules/single-file-core` before running
rollup, so install the dependencies (`npm ci` installs the version in `package-lock.json`) and run it.
