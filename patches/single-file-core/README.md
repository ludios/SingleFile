The bundles in `lib/` built from single-file-core are built from v1.6.28 with these patches
applied. To rebuild them, check out the `v1.6.28` tag of single-file-core, apply the patches with
`git am`, make `node_modules/single-file-core` point at that checkout, and run `./build.sh`.
