<!-- clank-right
languages = []
checks    = []

[extra]
environment = "npm is a stub on this machine; use pnpm, npx, or bun."
code_conventions = "This repository is a fork of upstream SingleFile, and changes should stay upstreamable: where the rules above differ from the surrounding upstream code (camelCase names, sparse comments, the style in `eslint.config.mjs`), follow the upstream code."
checks = "The page-capture engine is the separate `single-file-core` package, and the bundles in `lib/` are built from it and from `src/`, and committed. After changing `src/` or `patches/single-file-core/`, rebuild them as described in `patches/single-file-core/README.md` and commit them with the change. Then run:\n\n\tnode --test\n\tpnpm exec eslint src"
-->
