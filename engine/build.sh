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
cp engine/calculate.lua engine/passives.lua "$func/"
cp index.html passives.js "$out/static/"
printf '%s\n' '{"version":3,"routes":[{"handle":"filesystem"}]}' > "$out/config.json"
printf '%s\n' '{"runtime":"nodejs22.x","handler":"index.js","launcherType":"Nodejs","maxDuration":60,"supportsResponseStreaming":false}' > "$func/.vc-config.json"
# Verify headless startup before publishing, with a synthetic empty build (no player data).
(cd "$runtime/pob/src"; CI=1 LUA_PATH='../runtime/lua/?.lua;../runtime/lua/?/init.lua;;' LUA_CPATH="$runtime/bin/?.so;;" "$runtime/bin/luajit" -e 'local df=dofile;function dofile(p)local f=assert(io.open(p));local s=f:read("*a");f:close();if s:sub(1,2)=="#@" then return assert(loadstring((s:gsub("^#@[^\n]*\n",""))))() end;return df(p)end;dofile("HeadlessWrapper.lua");assert(build and loadBuildFromXML);print("PoB2 headless initialized")' </dev/null)
(cd "$runtime/pob/src"; CI=1 LUA_PATH='../runtime/lua/?.lua;../runtime/lua/?/init.lua;;' LUA_CPATH="$runtime/bin/?.so;;" "$runtime/bin/luajit" "$root/engine/passives-smoke.lua" "$root/engine/passives.lua" </dev/null)
