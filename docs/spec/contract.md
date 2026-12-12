# 契約の型 / Contract types

[日本語](#日本語) | [English](#english)

## 日本語

`contract/schema/*.json` は配置（v2）、パネル定義、プロパティ記述、コンテキストの契約を定義する。`contract/types/index.d.ts` は Schema から生成する。画面の部品は取り込んだ宣言を `import type` で参照する。実行時の読み込みや配置の移行はホストが担当する。

参照するリリースまたはコミットを固定し、その ui-core チェックアウトから実行する。

```sh
node scripts/contract-import.mjs /path/to/host/vendor/ui-core-contract
```

取り込み先に `types/`、`schema/`、`VERSION` がコピーされる。同じパスにある契約ファイルは上書きされる。ホストのリポジトリにこの 3 点を一緒に記録し、更新時は新しいリリースまたはコミットから再度取り込む。ホスト側のソースからは、たとえば次のように参照する。

```ts
import type { Context, Layout, PanelDef, PropertyDescriptor } from './vendor/ui-core-contract/types/index.js';
```

`contract/VERSION` は対応する ui-core の SemVer（現在は `0.3.0`）を記録する。配置 JSON の `version`（現在は `2`）は保存形式の版として管理する。契約の変更は ui-core 側の Schema に加え、宣言を再生成する。互換性を切る保存形式の変更には核の移行処理が必要になる。

```sh
node scripts/contract-gen.mjs
node scripts/contract-check.mjs
```

検証器はこの契約で使用している JSON Schema の記法とローカル `$ref` に対応する。整数、範囲、最小の長さ、パターン、`oneOf` の排他性など、TypeScript の型で表しきれない制約は検証器が試験データに対して確認する。

## English

`contract/schema/*.json` defines the contract for layouts (v2), panel definitions, property descriptors, and context. The schemas generate `contract/types/index.d.ts`. UI components reference the imported declarations through `import type`. The host handles runtime loading and layout migration.

Pin a release or commit and run this command from that ui-core checkout.

```sh
node scripts/contract-import.mjs /path/to/host/vendor/ui-core-contract
```

The command copies `types/`, `schema/`, and `VERSION` to the destination, overwriting contract files at matching paths. Commit all three to the host repository together and rerun the import from the new release or commit when upgrading. A host source file can reference the declarations as follows.

```ts
import type { Context, Layout, PanelDef, PropertyDescriptor } from './vendor/ui-core-contract/types/index.js';
```

`contract/VERSION` records the corresponding ui-core SemVer, currently `0.3.0`. The layout JSON `version`, currently `2`, tracks the saved format. Change the schemas in ui-core and regenerate the declarations when the contract changes. Breaking changes to the saved format require a migration in the core.

```sh
node scripts/contract-gen.mjs
node scripts/contract-check.mjs
```

The validator supports the JSON Schema keywords used by the contract and local `$ref` values. It checks fixture data against constraints that TypeScript types cannot fully express, including integers, bounds, minimum lengths, patterns, and exclusive `oneOf` branches.
