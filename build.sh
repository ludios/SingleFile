#!/bin/bash

# lib/ is only build output, so a bundle that is no longer built doesn't linger
rm -rf lib
pnpm exec rollup -c rollup.config.js
