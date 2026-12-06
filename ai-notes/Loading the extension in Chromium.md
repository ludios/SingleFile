`manifest.json` is MV2 (upstream ships MV3 for Chrome from a separate SingleFile-MV3 repo). Google Chrome refuses MV2 ("unsupported manifest version"; seen in 155 and 158, no flag left). ungoogled-chromium keeps MV2 via its `patches/core/ungoogled-chromium/extensions-manifestv2.patch`, which is what the user loads this into.

Chromium validates the `suggested_key` of every platform, not only the current one, and rejects any Ctrl+Alt combination (`ui::Command::ParseImpl`, `allow_ctrl_alt = false`). So the Firefox-on-Linux `"linux": "Ctrl+Alt+S"` lives only in the Firefox zip's manifest, added by `build-extension.sh` (14ad1d6b00ee); upstream has it in `manifest.json`.

Load `singlefile-extension-chromium-mv2.zip` (from `build-extension.sh`) into Chromium; `singlefile-extension-source.zip` is the AMO source package and has no `lib/`, so Chromium fails on `lib/chrome-browser-polyfill.js`.

Branded Chrome ignores `--load-extension`. To see a load error headlessly, launch with `--remote-debugging-pipe --enable-unsafe-extension-debugging` (pipe is fds 3/4, NUL-terminated JSON) and send `{"id": 1, "method": "Extensions.loadUnpacked", "params": {"path": DIR}}`; the reply's `error.message` is the dialog's text. puppeteer-core's `enableExtensions` + `pipe: true` does the same.

To test in a browser that still runs MV2: `nix build nixpkgs#ungoogled-chromium --no-link --print-out-paths` (158.0.8127.88 on 2026-12-06), then load as above; `Target.getTargets` should list a `background_page` at `src/core/bg/background.html`.
