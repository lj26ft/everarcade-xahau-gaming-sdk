#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
clang --target=wasm32 -O2 -nostdlib -fno-builtin \
  -Wl,--no-entry -Wl,--export=hook -Wl,--allow-undefined -Wl,--strip-all \
  -Wl,--initial-memory=131072 -o game.raw.wasm game.c
node clean-wasm.mjs game.raw.wasm game.wasm
sha256sum game.wasm
