#!/bin/bash

if ! command -v zip &> /dev/null; then
    echo "zip is required, please install it"
    exit 1
fi

pnpm install --frozen-lockfile || exit 1

./build.sh || exit 1

rm -f singlefile-extension-source.zip
zip -r singlefile-extension-source.zip README-BUILD.md manifest.json package.json pnpm-lock.yaml _locales src rollup.config.js eslint.config.mjs build-extension.sh build.sh

rm -f singlefile-extension-chromium-mv2.zip singlefile-extension-firefox.zip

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

# Manifest V2: Google Chrome no longer loads it, but ungoogled-chromium does
(cd .staging && zip -r ../singlefile-extension-chromium-mv2.zip manifest.json lib _locales src)

# Ctrl+Shift+Y opens the downloads in Firefox on Linux. Chrome refuses to load
# a manifest suggesting a Ctrl+Alt shortcut, even for another platform, so the
# replacement shortcut is added to the Firefox manifest only
node -e '
const fs = require("fs");
const manifest = JSON.parse(fs.readFileSync(".staging/manifest.json", "utf8"));
manifest.commands["save-selected-tabs"].suggested_key.linux = "Ctrl+Alt+S";
fs.writeFileSync(".staging/manifest.json", JSON.stringify(manifest, null, "\t"));
' || exit 1

# forceWebAuthFlow is no longer patched here: gdrive.js now detects at runtime
# whether identity.launchWebAuthFlow is usable (it is not on Firefox for Android,
# which supports neither that method nor the windows API it relies on).
(cd .staging && zip -r ../singlefile-extension-firefox.zip manifest.json lib _locales src)

rm -rf .staging
