#!/bin/bash
# Model-output: Claude Opus 5.5

set -e

# lib/ is built from single-file-core with the patches in patches/single-file-core applied. A package
# manager may link the package from a shared store, so it is replaced by a copy before it is patched,
# and a marker records which patches the copy has, so that building again does not apply them twice
CORE_DIR=node_modules/single-file-core
PATCHES_ID=$(cat patches/single-file-core/*.patch | cksum)
if [ "$(cat "$CORE_DIR/.single-file-patches" 2>/dev/null)" != "$PATCHES_ID" ]; then
	if [ -L "$CORE_DIR" ]; then
		CORE_SOURCE=$(readlink -f "$CORE_DIR")
		rm "$CORE_DIR"
		cp -R "$CORE_SOURCE" "$CORE_DIR"
	fi
	for PATCH in patches/single-file-core/*.patch; do
		git apply --directory="$CORE_DIR" --exclude="$CORE_DIR/test/*" "$PATCH"
	done
	echo "$PATCHES_ID" > "$CORE_DIR/.single-file-patches"
fi

npx rollup -c rollup.config.js
