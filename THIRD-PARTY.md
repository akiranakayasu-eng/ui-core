# THIRD-PARTY / サードパーティの一覧

[日本語](#日本語) | [English](#english)

## 日本語
ui-core 自体は MIT OR Apache-2.0。Swift 向けの `ui-core-uniffi`（xcframework）を作るときだけ、次の Rust クレートが入る（`crates/ui-core-uniffi/Cargo.lock` の固定版。一覧は CI の `scripts/third-party.mjs` が許可リストと照合する）。ui-core の核（`ui-core`）と wasm（`ui-core-wasm`）は外部クレートに依存しない。ui-web（JavaScript）も外部パッケージに依存しない。

**MPL-2.0 の義務（uniffi 系: `uniffi`・`uniffi_core`・`uniffi_macros`・`uniffi_meta` など）**: xcframework やアプリにこれらを含めて配るとき、(1) MPL-2.0 の対象ファイルのソースコードの在りかを示す。ソースは各クレートの公開リポジトリ https://github.com/mozilla/uniffi-rs の、`Cargo.lock` に書かれた版（0.33.0）のタグで入手できる。(2) MPL-2.0 の全文（https://www.mozilla.org/MPL/2.0/）を同梱するか、そこへのリンクを示す。(3) uniffi のファイルを改変した場合は、その改変部分のソースを同じ MPL-2.0 で公開する（ui-core は改変していない）。ui-core 自身のコードは別ファイルで、MPL の対象にならない（ファイル単位のコピーレフト）。配布物の NOTICE に、この表と上の 3 点を載せる。

## English
ui-core itself is MIT OR Apache-2.0. Only building the Swift package `ui-core-uniffi` (the xcframework) pulls in the Rust crates below (versions pinned in `crates/ui-core-uniffi/Cargo.lock`; CI's `scripts/third-party.mjs` checks them against an allow list). The core (`ui-core`) and the wasm (`ui-core-wasm`) have no external crates, and ui-web (JavaScript) has no external packages.

**MPL-2.0 obligations (the uniffi crates: `uniffi`, `uniffi_core`, `uniffi_macros`, `uniffi_meta`, …)**: when you distribute an xcframework or app that includes them, (1) say where the source of the MPL-covered files can be obtained: https://github.com/mozilla/uniffi-rs at the version in `Cargo.lock` (0.33.0); (2) include the MPL-2.0 text (https://www.mozilla.org/MPL/2.0/) or link to it; (3) if you modify uniffi files, publish those modified files under MPL-2.0 (ui-core does not modify them). ui-core's own code is in separate files and is not covered by the MPL (file-level copyleft). Put this table and these three points in your distribution's NOTICE.

## Crates / クレート
| crate | version | license | repository |
|---|---|---|---|
| anstyle | 1.0.15 | MIT OR Apache-2.0 | https://github.com/rust-cli/anstyle.git |
| anyhow | 1.0.105 | MIT OR Apache-2.0 | https://github.com/dtolnay/anyhow |
| askama | 0.16.1 | MIT OR Apache-2.0 | https://github.com/askama-rs/askama |
| askama_derive | 0.16.1 | MIT OR Apache-2.0 | https://github.com/askama-rs/askama |
| askama_macros | 0.16.1 | MIT OR Apache-2.0 | https://github.com/askama-rs/askama |
| askama_parser | 0.16.1 | MIT OR Apache-2.0 | https://github.com/askama-rs/askama |
| async-trait | 0.1.92 | MIT OR Apache-2.0 | https://github.com/dtolnay/async-trait |
| autocfg | 1.5.1 | Apache-2.0 OR MIT | https://github.com/cuviper/autocfg |
| basic-toml | 0.1.10 | MIT OR Apache-2.0 | https://github.com/dtolnay/basic-toml |
| bitflags | 2.13.2 | MIT OR Apache-2.0 | https://github.com/bitflags/bitflags |
| bytes | 1.12.2 | MIT | https://github.com/tokio-rs/bytes |
| camino | 1.2.6 | MIT OR Apache-2.0 | https://github.com/camino-rs/camino |
| cargo_metadata | 0.23.1 | MIT | https://github.com/oli-obk/cargo_metadata |
| cargo-platform | 0.3.2 | MIT OR Apache-2.0 | https://github.com/rust-lang/cargo |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 | https://github.com/rust-lang/cfg-if |
| clap | 4.6.10 | MIT OR Apache-2.0 | https://github.com/clap-rs/clap |
| clap_builder | 4.6.10 | MIT OR Apache-2.0 | https://github.com/clap-rs/clap |
| clap_derive | 4.6.9 | MIT OR Apache-2.0 | https://github.com/clap-rs/clap |
| clap_lex | 1.1.2 | MIT OR Apache-2.0 | https://github.com/clap-rs/clap |
| codespan-reporting | 0.13.1 | Apache-2.0 | https://github.com/brendanzab/codespan |
| equivalent | 1.0.3 | Apache-2.0 OR MIT | https://github.com/indexmap-rs/equivalent |
| errno | 0.3.15 | MIT OR Apache-2.0 | https://github.com/lambda-fairy/rust-errno |
| fastrand | 2.5.0 | Apache-2.0 OR MIT | https://github.com/smol-rs/fastrand |
| fs-err | 3.3.2 | MIT OR Apache-2.0 | https://github.com/andrewhickman/fs-err |
| getrandom | 0.4.4 | MIT OR Apache-2.0 | https://github.com/rust-random/getrandom |
| glob | 0.3.4 | MIT OR Apache-2.0 | https://github.com/rust-lang/glob |
| goblin | 0.8.2 | MIT | https://github.com/m4b/goblin |
| hashbrown | 0.17.2 | MIT OR Apache-2.0 | https://github.com/rust-lang/hashbrown |
| heck | 0.5.0 | MIT OR Apache-2.0 | https://github.com/withoutboats/heck |
| indexmap | 2.15.0 | Apache-2.0 OR MIT | https://github.com/indexmap-rs/indexmap |
| itoa | 1.0.19 | MIT OR Apache-2.0 | https://github.com/dtolnay/itoa |
| libc | 0.2.191 | MIT OR Apache-2.0 | https://github.com/rust-lang/libc |
| linux-raw-sys | 0.12.1 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | https://github.com/sunfishcode/linux-raw-sys |
| log | 0.4.35 | MIT OR Apache-2.0 | https://github.com/rust-lang/log |
| memchr | 2.8.4 | Unlicense OR MIT | https://github.com/BurntSushi/memchr |
| minimal-lexical | 0.2.1 | MIT/Apache-2.0 | https://github.com/Alexhuszagh/minimal-lexical |
| nom | 7.1.3 | MIT | https://github.com/Geal/nom |
| once_cell | 1.21.4 | MIT OR Apache-2.0 | https://github.com/matklad/once_cell |
| percent-encoding | 2.3.2 | MIT OR Apache-2.0 | https://github.com/servo/rust-url/ |
| plain | 0.2.3 | MIT/Apache-2.0 | https://github.com/randomites/plain |
| proc-macro2 | 1.0.107 | MIT OR Apache-2.0 | https://github.com/dtolnay/proc-macro2 |
| quote | 1.0.47 | MIT OR Apache-2.0 | https://github.com/dtolnay/quote |
| r-efi | 7.2.0 | MIT OR Apache-2.0 OR LGPL-2.1-or-later | https://github.com/r-efi/r-efi |
| rustc-hash | 2.1.4 | Apache-2.0 OR MIT | https://github.com/rust-lang/rustc-hash |
| rustix | 1.1.6 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | https://github.com/bytecodealliance/rustix |
| scroll | 0.12.0 | MIT | https://github.com/m4b/scroll |
| scroll_derive | 0.12.1 | MIT | https://github.com/m4b/scroll |
| semver | 1.0.28 | MIT OR Apache-2.0 | https://github.com/dtolnay/semver |
| serde | 1.0.230 | MIT OR Apache-2.0 | https://github.com/serde-rs/serde |
| serde_core | 1.0.230 | MIT OR Apache-2.0 | https://github.com/serde-rs/serde |
| serde_derive | 1.0.230 | MIT OR Apache-2.0 | https://github.com/serde-rs/serde |
| serde_json | 1.0.157 | MIT OR Apache-2.0 | https://github.com/serde-rs/json |
| serde_spanned | 1.1.3 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |
| siphasher | 1.0.5 | MIT OR Apache-2.0 | https://github.com/jedisct1/rust-siphash |
| smawk | 0.3.3 | MIT | https://github.com/mgeisler/smawk |
| static_assertions | 1.1.0 | MIT OR Apache-2.0 | https://github.com/nvzqz/static-assertions-rs |
| strsim | 0.11.1 | MIT | https://github.com/rapidfuzz/strsim-rs |
| syn | 2.0.119 | MIT OR Apache-2.0 | https://github.com/dtolnay/syn |
| syn | 3.0.10 | MIT OR Apache-2.0 | https://github.com/dtolnay/syn |
| target-lexicon | 0.13.6 | Apache-2.0 WITH LLVM-exception | https://github.com/bytecodealliance/target-lexicon |
| tempfile | 3.27.0 | MIT OR Apache-2.0 | https://github.com/Stebalien/tempfile |
| termcolor | 1.4.1 | Unlicense OR MIT | https://github.com/BurntSushi/termcolor |
| textwrap | 0.16.4 | MIT | https://github.com/mgeisler/textwrap |
| thiserror | 2.0.21 | MIT OR Apache-2.0 | https://github.com/dtolnay/thiserror |
| thiserror-impl | 2.0.21 | MIT OR Apache-2.0 | https://github.com/dtolnay/thiserror |
| toml | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |
| toml_datetime | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |
| toml_parser | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |
| toml_writer | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | https://github.com/toml-rs/toml |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | https://github.com/dtolnay/unicode-ident |
| unicode-width | 0.2.3 | MIT OR Apache-2.0 | https://github.com/unicode-rs/unicode-width |
| uniffi | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_bindgen | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_core | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_internal_macros | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_macros | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_meta | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_parse_rs | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_pipeline | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| uniffi_udl | 0.33.0 | MPL-2.0 | https://github.com/mozilla/uniffi-rs |
| weedle2 | 5.0.0 | MIT | https://github.com/mozilla/uniffi-rs |
| winapi-util | 0.1.11 | Unlicense OR MIT | https://github.com/BurntSushi/winapi-util |
| windows-link | 0.2.1 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 | https://github.com/microsoft/windows-rs |
| winnow | 1.0.5 | MIT | https://github.com/winnow-rs/winnow |
| zmij | 1.0.23 | MIT | https://github.com/dtolnay/zmij |
