#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
out="$root/.vercel/output"
rm -rf "$out"
mkdir -p "$out/static" "$out/functions/api/calculate.func/runtime/pob/src" "$out/functions/api/calculate.func/runtime/pob/runtime" "$out/functions/api/calculate.func/runtime/bin"
func="$out/functions/api/calculate.func"
runtime="$func/runtime"
git clone --depth 1 --branch v0.27.0 https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git "$work/pob"
test "$(git -C "$work/pob" rev-parse HEAD)" = fe64d19f40608af7595d4a737441c7651aa33e2f
git init -q "$work/luajit"
git -C "$work/luajit" fetch --depth 1 https://github.com/LuaJIT/LuaJIT.git b82d612fe6d4d9901e63cb9fb9d7ddd201b03180
git -C "$work/luajit" checkout -q FETCH_HEAD
git init -q "$work/utf8"
git -C "$work/utf8" fetch --depth 1 https://github.com/starwing/luautf8.git a845c5b7f89995b7e1f10e34608fd2fa37ea9d87
git -C "$work/utf8" checkout -q FETCH_HEAD
make -C "$work/luajit" -j2
gcc -O2 -shared -fPIC -I"$work/luajit/src" -o "$runtime/bin/lua-utf8.so" "$work/utf8/lutf8lib.c"
cp "$work/luajit/src/luajit" "$runtime/bin/"
cp "$work/pob/manifest.xml" "$work/pob/LICENSE.md" "$runtime/pob/"
cp "$work/luajit/COPYRIGHT" "$runtime/bin/LuaJIT-COPYRIGHT"
cp "$work/utf8/LICENSE" "$runtime/bin/lua-utf8-LICENSE"
cp -a "$work/pob/runtime/lua" "$runtime/pob/runtime/"
(cd "$work/pob/src"; find . -type f ! -iname '*.png' ! -iname '*.jpg' ! -iname '*.webp' ! -iname '*.jpeg' ! -iname '*.dds' ! -iname '*.dds.zst' ! -iname '*.gif' ! -iname '*.psd' ! -path './Export/*' -print0 | tar --null -T - -cf -) | tar -xf - -C "$runtime/pob/src"
cp engine/handler.cjs "$func/index.js"
cp engine/market.lua engine/calculate.lua engine/passives.lua engine/scenario.lua "$func/"
cp index.html market-core.js market-app.js market-capture.js market-clipboard.js market-ui.js market.css passives.js workspace.js workspace.css scenario.js battle.js battle-model.js auto-battle-model.js auto-battle.js battle.css item-art.json imperial-cathedral.webp "$out/static/"
cp "$work/pob/LICENSE.md" "$out/static/pob-license.md"
printf '%s\n' '{"version":3,"routes":[{"handle":"filesystem"}]}' > "$out/config.json"
printf '%s\n' '{"runtime":"nodejs22.x","handler":"index.js","launcherType":"Nodejs","maxDuration":60,"supportsResponseStreaming":false}' > "$func/.vc-config.json"
# Run one native smoke test. Capture stderr and suppress noisy missing-graphic notices
# so startup or adapter errors remain visible in Vercel logs.
echo "Testing PoB2 headless passive allocation..."
if ! (cd "$runtime/pob/src"; CI=1 LUA_PATH='../runtime/lua/?.lua;../runtime/lua/?/init.lua;;' LUA_CPATH="$runtime/bin/?.so;;" "$runtime/bin/luajit" "$root/engine/passives-smoke.lua" "$root/engine/passives.lua" </dev/null) >"$work/smoke.log" 2>&1; then
  grep -v "Image .* not found" "$work/smoke.log" | tail -100 >&2 || true
  exit 1
fi
grep -F 'ExileLab passive smoke test passed' "$work/smoke.log"
grep -F 'ExileLab combined scenario smoke test passed' "$work/smoke.log"
node --test engine/market.test.cjs engine/market-app.test.cjs engine/market-capture.test.cjs engine/market-clipboard.test.cjs
node engine/passives.test.cjs
node engine/battle.test.cjs
node engine/auto-battle.test.cjs

echo "Exporting complete passive tree..."
if ! (cd "$runtime/pob/src"; CI=1 LUA_PATH='../runtime/lua/?.lua;../runtime/lua/?/init.lua;;' LUA_CPATH="$runtime/bin/?.so;;" "$runtime/bin/luajit" "$root/engine/tree-export.lua" "$out/static/tree-data.json" </dev/null) >"$work/tree.log" 2>&1; then
  grep -v "Image .* not found" "$work/tree.log" | tail -100 >&2 || true
  exit 1
fi
grep -F 'ExileLab tree exported:' "$work/tree.log"
EXILE_ENGINE_ROOT="$runtime" node engine/market-native.test.cjs
for api in economy listings; do
  endpoint="$out/functions/api/$api.func"
  mkdir -p "$endpoint"
  cp "engine/$api.cjs" "$endpoint/index.js"
  if [[ "$api" == listings ]]; then cp engine/economy.cjs market-core.js "$endpoint/"; fi
  printf '%s\n' '{"runtime":"nodejs22.x","handler":"index.js","launcherType":"Nodejs","maxDuration":30,"supportsResponseStreaming":false}' > "$endpoint/.vc-config.json"
done
# Browser and dependencies live only in temporary test storage, never in the runtime.
if [[ "${EXILE_MARKET_BROWSER_TEST:-}" == 1 || ( "${VERCEL_ENV:-}" == preview && "${VERCEL_GIT_COMMIT_REF:-}" == feat/mercado-pob2 ) ]]; then
  npm install --no-audit --no-fund --ignore-scripts --prefix "$work/browser" playwright-core@1.49.1 @sparticuz/chromium@131.0.1
  # Include bundled NSS libraries on Amazon Linux build workers.
  node -e 'require("node:fs").createReadStream(process.argv[1]).pipe(require("node:zlib").createBrotliDecompress()).pipe(process.stdout)' "$work/browser/node_modules/@sparticuz/chromium/bin/al2023.tar.br" | tar -xf - -C "$work/browser"
  LD_LIBRARY_PATH="$work/browser/lib:${LD_LIBRARY_PATH:-}" EXILE_ENGINE_ROOT="$runtime" NODE_PATH="$work/browser/node_modules" node engine/market-browser.test.cjs
fi
