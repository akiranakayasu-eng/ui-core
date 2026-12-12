#!/bin/sh
# 核（crates/・vectors/）にアプリ名・アプリ固有の語を入れない / the core must not mention any app
# docs/ と README は出典・利用例として書いてよい（検査しない）。
cd "$(dirname "$0")/.." || exit 1
BAD='actuator|soft-actuator|lighting|syncplayer|sync-player|syncmapper|paperforge|typeset|miseru|DMX|sACN|GDTF|tentacle|nodebase|seatmap|footage|hasseats'
if grep -rniE "$BAD" crates vectors packages scripts contract --include='*.rs' --include='*.json' --include='*.toml' --include='*.js' --include='*.mjs' --include='*.swift' --include='*.ts'; then
  echo "NG: app-specific words in the core (put them in a plugin/app, see AGENTS.md)"; exit 1
fi
# 核が app 側のパッケージを取り込んでいないこと
if grep -rnE '^\s*(nodebase|syncplayer|paperforge)[A-Za-z_-]*\s*=' crates/*/Cargo.toml; then
  echo "NG: core depends on an app package"; exit 1
fi
echo "OK: core is app-neutral"
