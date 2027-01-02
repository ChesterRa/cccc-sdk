# CCCC SDK — CCCC 公式クライアント SDK

0.4.98 は CCCC 0.4.98 向けです。ユーザーの対応を待つタスクには、手順を伝えたメッセージの ID 一覧を Python では `user_instructions`、TypeScript では `userInstructions` に指定できます。Rust では `context_sync` に渡すタスク操作に `user_instructions` を指定します。

0.4.97 は CCCC 0.4.97 向けです。`group_start` が成功しても、起動できなかったメンバーが `failed_actors` に含まれる場合があります。受信者が元のメッセージを読めない場合、返信から `quote_text` が省略されることがあります。

0.4.82 は CCCC 0.4.82 向けです。Python の `task_update` と TypeScript の `taskUpdate` は、指定した `status` を反映するようになりました。他の項目だけを編集するときは `status` を省略してください。`tracked_send` がタスクを作成したときは、従来の `context_result.context.tasks` に代わり、`context_result.task` を参照してください。

0.4.74 は CCCC 0.4.74 向けです。既存の `call` でタスクとその親をまとめて取得したり、同じマシン上の別のグループに自分が送ったメッセージに続けて送信したりできます。`tracked_send` の初回送信で返された宛先の警告は、同じ送信を再試行しても再掲されません。配信結果は別途確認してください。

0.4.72 は CCCC 0.4.72 向けです。ACP の質問に `choices` がある場合は元の順序で表示します。ユーザーが選択したら、`call("headless_control", ...)` に `action="interaction"` と 0 から始まる `response.choice_index` を渡します。必要な項目は各言語のパッケージガイドをご覧ください。メンバー ID の大文字と小文字は区別されます。メンバーへの指示内の見出しには `###` を使います。

0.4.71 は CCCC 0.4.71 向けです。Grok Build のメンバーはデフォルトでターミナルを使います。バックグラウンドで動かすには、Python の `actor_add` に `runtime_mode="acp"`、TypeScript の `actorAdd` に `runtimeMode: 'acp'`、Rust の `actor_add` リクエストに `"runtime_mode": "acp"` を指定します。メンバーの退出後、返信時に `invalid_recipient` が返った場合は、現在のメンバーの ID を指定してください。

0.4.69 は daemon IPC の規約を CCCC 0.4.69 に合わせます。daemon ホストのスナップショットは汎用 IPC の `host_status` 呼び出しで読み取れます。DeepSeek と Web Model のメンバーは CCCC のターン記録から作業状態を報告し、サインイン待ちの一時停止を報告するランタイムも増えました。

0.4.68 は daemon IPC とコンテキスト操作の仕様を CCCC 0.4.68 に合わせます。Antigravity ACP メンバーにサインインが必要な場合、daemon は `antigravity_login_required` を返すことがあります。

0.4.67 は daemon IPC の規約を CCCC 0.4.67 に合わせます。添付ファイル付きの回答、ペアリング済みデバイス上のセッションへの切り替え、復旧状態の取得には汎用 IPC 呼び出しを使います。

0.4.66 は規約を CCCC 0.4.66 に合わせます。`context_sync` の戻り値に `task_revisions` があれば、次にタスクを更新するときのリビジョンの事前条件として使えます。

0.4.65 は規約を CCCC 0.4.65 に合わせます。ネイティブ Codex セッションの `native_session_ended` 通知は、汎用 IPC の `send` の戻り値から取得できます。

0.4.64 は規約を CCCC 0.4.64 に合わせます。TypeScript では `ActorInfo` の任意フィールドで端末プログラムの状態を取得できます。添付ファイル付きのイベントの読み取りや IM 設定の読み書きには汎用 IPC 呼び出しを使います。

0.4.63 は規約を CCCC 0.4.63 に合わせます。停止中のグループでのフォアマンの変更と、メッセージに絞った台帳検索には汎用 IPC 呼び出しを使います。TypeScript ではランタイムの廃止状態と起動待ちのフィールドを型で扱えます。

0.4.62 では Python、TypeScript、Rust にアバターの設定・リセット用ヘルパーを追加しました。3 つの SDK はいずれも未回答リクエストの終了結果を保持します。タスクで絞り込む履歴検索には汎用 IPC 呼び出しを使います。

0.4.61 は規約のミラーを CCCC 0.4.61 に合わせます。Hermes ヘルパーは現行の引数のみを送り（MCP はセッションごとに注入）、`shutdown` は PID/リクエスト ID の確認に対応し、`shutdown_preserving_agents` は `shutdown` にフォールバックしません。新しい操作は汎用呼び出しを使います。[0.4.61 移行ガイド（英語）](spec/SDK_0461_MIGRATION.md) · 0.4.57 では規約のミラーを能力の段階的な操作と個人用返信テンプレートに合わせます。外部呼び出しの実際の結果と構造化されたエラー詳細はそのまま返します。状態の書き戻しを省略しても、呼び出しを再送する理由にはなりません。返信テンプレートと ID によるスキル本文の読み取りには汎用呼び出しを使い、自動更新や再試行は追加しません。[0.4.57 移行ガイド（英語）](spec/SDK_0457_MIGRATION.md) · [0.4.56 移行ガイド（英語）](spec/SDK_0456_MIGRATION.md) · [0.4.55 移行ガイド（英語）](spec/SDK_0455_MIGRATION.md) · [以前の移行ガイド（英語）](spec/SDK_0451_MIGRATION.md) · [対応範囲（英語）](spec/ADAPTATION_PLAN.md)。

[English](README.md) | [中文](README.zh-CN.md) | **日本語**

0.4.57 から 0.4.61 までの daemon の変更点は、[0.4.59 の変更点（英語）](spec/SDK_0459_MIGRATION.md)と [0.4.60 の変更点（英語）](spec/SDK_0460_MIGRATION.md)をご覧ください。

> ステータス：**CCCC Daemon IPC v1 向けの contract-first SDK**。`main` のソース
> パッケージは現在の CCCC daemon 契約を対象とします。公開は別の release
> 手順です。範囲は `CHANGELOG.md` と `spec/ADAPTATION_PLAN.md` を参照してください。

CCCC SDK は CCCC プラットフォーム向けの **クライアント SDK** です。

## CCCC 本体との関係

- CCCC 本体リポジトリ: https://github.com/ChesterRa/cccc
- `cccc`（本体）は単一のネイティブ Rust daemon/web/CLI を提供し、`CCCC_HOME` の実行状態を管理します。
- `cccc-sdk`（このリポジトリ）は Python、TypeScript、Rust から **Daemon IPC v1** を呼ぶクライアントです。
- SDK 言語は daemon 実装に依存せず、3 言語とも同じネイティブ daemon に接続します。
- SDK 単体では動作せず、実行中の CCCC daemon が必要です。

SDK と CCCC Web が同じ `CCCC_HOME` を参照していれば、書き込みは即時に共有されます
（メッセージ、Inbox 読み取り、context 操作、automation 更新など）。

## このリポジトリに含まれるもの

- `python/` — Python パッケージ（PyPI 名: `cccc-sdk`、import: `cccc_sdk`）
- `ts/` — TypeScript パッケージ（`cccc-sdk`）
- `rust/` — Rust crate（`cccc-sdk`、crate 名 `cccc_sdk`）
- `spec/` — SDK 開発用の契約ドキュメントミラー

主な用途：
- リアルタイム更新が必要な Web/IDE プラグイン（`events_stream`）
- Working Group を監視して自動応答する bot/service
- group / actors / shared context / capability ポリシー / Group Space をプログラムから管理する社内ツール
- `tracked_send`、Context Ops v3 task/agent state、capability discovery を使う workflow 連携

言語別の詳細:
- Python SDK: `python/README.md`
- TypeScript SDK: `ts/README.md`
- Rust SDK: `rust/README.md`

---

## クイックスタート（Python）

1) CCCC を起動（daemon + web）：

```bash
cccc
```

2) SDK をインストール（安定版）：

```bash
pip install -U cccc-sdk

# RC チャネル（任意、通常は TestPyPI を先行）
pip install -U --pre --index-url https://pypi.org/simple \
  --extra-index-url https://test.pypi.org/simple \
  cccc-sdk
```

3) 互換性チェック（推奨）：

```bash
python - <<'PY'
from cccc_sdk import CCCCClient

c = CCCCClient()
c.assert_compatible(
    require_ipc_v=1,
    require_ops=["groups", "send", "reply", "inbox_read", "context_get", "context_sync"],
)
print("OK: daemon is compatible")
PY
```

4) Demo（このリポジトリ内で実行）：

```bash
# メッセージ送信
python python/examples/send.py --group g_xxx --text "hello" --mode send

# リアルタイムイベント購読
python python/examples/stream.py --group g_xxx

# 有用だが緊急でない情報を受信者の Inbox に入れる
python python/examples/send.py --group g_xxx --text "FYI" --mode mail
```

## クイックスタート（Rust）

```toml
[dependencies]
cccc-sdk = "0.4.98"
```

Rust クライアントは `CCCC_HOME` の Unix Socket/TCP daemon を自動検出し、
汎用 `call` と group、chat、inbox、context の主要メソッドを提供します。
詳細は `rust/README.md` を参照してください。

---

## バージョニングと互換性

SDK リリースは daemon のバージョン文字列ではなく contract に追従します：
- Python・TypeScript/npm・Rust SDK は対応する CCCC 本体と同じバージョンを使います。この版は **0.4.98** 向けです。`spec/core.json` は契約検証に使う本体のリリース版を記録しています。
- 実行時互換性は `assert_compatible(...)` で必要な capability/op を指定して確認します。

互換性は “契約/能力” で保証し、バージョン文字列の厳密一致には依存しません：
- IPC バージョン（`ipc_v`）
- capability discovery（`capabilities`）
- op probing（`unknown_op` を検出）

参考：`python/examples/compat_check.py`

## Specs（contracts）

現在の CCCC daemon 系列では、契約文書の “唯一の真源” は CCCC 本体リポジトリ側に置きます（daemon 実装と同期させるため）。
このリポジトリでは `spec/` にミラーを置き、以下で同期できます：

```bash
./scripts/sync_specs_from_cccc.sh ../cccc
```

---

## セキュリティ注意

CCCC daemon IPC は **認証なし**です。ローカル限定で使うか、信頼できる VPN/トンネル経由で公開してください。
