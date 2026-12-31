# kizi システム設計・リポジトリ・保守契約 v2

最終更新: 2026-12-30（Publisherは残骸として従わない旨と記事形式の正本を明記）

この文書は、kiziのサイト、記事リポジトリ、Cloudflare配信層、macOS・Android投稿アプリを同じ仕様で保つための共通契約です。`kizi`、`kizi-kougaku`、`kizi-other`の3リポジトリで同一内容を維持します。AI原稿の形式は`docs/article-format.md`、作業者向けの短い強制ルールは`AGENTS.md`を正とします。

> **2026-12-30 ユーザー決定（優先）**: Publisher（macOS / Android投稿アプリ）は昔の残骸であり、今後のkizi運用ではPublisher互換を制約にしない。本書のPublisher節（10・10A・21等）は履歴として残す。記事形式の正本は `docs/article-format.md`、公開は「記事更新」フロー（直接反映・`npm run check`・push後のActions／publish-status／記事URL確認）を正とする。

## 1. v2で変わること

読者向けサイトを`https://kizi.pages.dev`へ再統合します。記事の正本を2つのGitHubリポジトリへ分けるルールは維持し、Cloudflare R2を配信専用ストアとして追加します。

| 項目 | v1 | v2 |
| --- | --- | --- |
| 読者向けサイト | 工学版と非工学版の2オリジン | `kizi.pages.dev`の1オリジン |
| 記事の正本 | 2記事リポジトリ | 変更なし |
| 記事HTMLの実配信 | 各Pagesの静的ファイル | R2からkizi Pages Functionsが返す |
| canonical | 各記事版オリジン | `https://kizi.pages.dev/articles/<ID>` |
| ブラウザ内保存 | 2オリジンに分散 | kiziの1オリジンへ統合 |
| 公開完了判定 | 記事版Pagesと記事版URL | GitHub Action、R2 status、kizi記事URL |

Markdown形式、記事ID、Issue採番、ジャンル、翻訳、画像プール、1記事1ファイルの契約は変えません。通常の記事投稿画面にも新しいCloudflare認証入力を追加しません。

## 2. 全体構成

```text
AI / 編集者
    ↓ Markdown
kizi Publisher
    ├─ 2記事リポジトリを同期
    ├─ ID / Issueを横断採番
    ├─ Markdown・HTML・index・RSS・sitemapを生成
    ├─ npm run check
    └─ 対象記事リポジトリのmainへ1 commitでpush
             ↓
GitHub Actions: Publish to kizi
    ├─ npm run check
    ├─ GitHub OIDC tokenを取得
    ├─ 変更されたHTMLと不足する図アセットだけをkizi同期APIへ送る
    └─ 版カタログを最後に確定
             ↓
Cloudflare R2: kizi-articles
    ├─ articles/<SHA-256>.html
    ├─ assets/<SHA-256>.<ext>（図アセット）
    ├─ catalogs/engineering.json
    ├─ catalogs/other.json
    └─ status/<edition>/<commit>.json
             ↓ R2 binding: ARTICLES
kizi Pages Functions
    ├─ /articles/<ID>
    ├─ /figure-assets/<SHA-256>.<ext>
    ├─ /api/catalog
    ├─ /api/publish-status
    ├─ /feed.xml
    └─ /sitemap.xml
             ↓
https://kizi.pages.dev
```

読者リクエスト時にGitHubへ接続しません。通常閲覧はCloudflare Pages、Pages Functions、R2だけで完結します。GitHub障害は新規公開を遅らせますが、R2に確定済みの既存記事は読み続けられます。

## 3. リポジトリと責務

| リポジトリ | edition | 責務 |
| --- | --- | --- |
| `oriyu90/kizi` | `delivery` | 統合UI、Pages Functions、R2読取・同期API、配信テスト、共通文書 |
| `oriyu90/kizi-kougaku` | `engineering` | `categories`に`engineering`を含むMarkdown正本と生成物 |
| `oriyu90/kizi-other` | `other` | `categories`に`engineering`を含まないMarkdown正本と生成物 |
| `oriyu90/kizi-publisher-macos` | 該当なし | 投稿、生成、検証、Git更新、公開完了確認を行うprivateアプリ |
| `oriyu90/kizi-publisher-android` | 該当なし | phone、tablet、DeXで投稿、remote検証、Git更新、公開完了確認を行うprivateアプリ |

読者向け記事URLは版にかかわらず`https://kizi.pages.dev/articles/<ID>`です。`kizi-kougaku.pages.dev`と`kizi-other.pages.dev`は正規URLではなく、移行後はkiziへの互換転送だけを行います。

雄武町の金銀鉱床の記事`2026.8.19.1`は`engineering`を含み、正本は`kizi-kougaku`だけに置きます。公開URLは`https://kizi.pages.dev/articles/2026.8.19.1`です。

## 4. 正本と生成物

記事本文の唯一の編集元は`content/articles/<ID>.md`です。

```text
content/articles/<ID>.md               編集する正本
website/articles/<ID>.html             生成物（Markdownから生成）
website/articles/index.json            版カタログの入力
website/index.html                      記事版の検証・互換用生成物
website/feed.xml                        記事版の検証・互換用生成物
website/sitemap.xml                     記事版の検証・互換用生成物
scripts/sync-delivery.mjs               R2差分同期クライアント
.github/workflows/publish-to-kizi.yml  自動同期起点
```

`kizi`リポジトリにはMarkdown正本と記事HTMLを保存しません。R2も編集元ではなく、GitHubの確定コミットから再生成できる配信キャッシュです。

## 5. `site.config.json`契約

v2では`schemaVersion`を`2`にします。Publisherは未知のschemaVersionを黙って処理しません。

### 配信リポジトリ

```json
{
  "schemaVersion": 2,
  "edition": "delivery",
  "name": "kizi",
  "origin": "https://kizi.pages.dev",
  "publishesArticles": true,
  "articleSources": [
    {"edition": "engineering", "repository": "oriyu90/kizi-kougaku"},
    {"edition": "other", "repository": "oriyu90/kizi-other"}
  ],
  "delivery": {
    "store": "cloudflare-r2",
    "bucket": "kizi-articles",
    "binding": "ARTICLES",
    "syncAudience": "https://kizi.pages.dev/api/sync"
  }
}
```

### 記事リポジトリ

```json
{
  "schemaVersion": 2,
  "edition": "engineering",
  "name": "kizi 工学 source",
  "origin": "https://kizi-kougaku.pages.dev",
  "deliveryOrigin": "https://kizi.pages.dev",
  "repository": "oriyu90/kizi-kougaku",
  "articleRouting": {
    "requireCategories": ["engineering"],
    "excludeCategories": []
  }
}
```

非工学版は`edition: other`、`repository: oriyu90/kizi-other`、`excludeCategories: ["engineering"]`です。記事HTMLのcanonical、OGP URL、JSON-LD URLは`origin`ではなく`deliveryOrigin`を使います。

## 6. 記事ID、Issue、ジャンル

- 記事IDは`YYYY.M.D.N`で、Asia/Tokyoの公開日と当日内連番を表します。
- IDとIssueは2記事リポジトリの和集合で一意にします。
- ファイル名、front matter、カタログID、HTMLの`data-article-slug`を一致させます。
- `categories`のどこかに`engineering`があれば工学版、それ以外は非工学版です。
- `categories[0]`は主ジャンル、`heroPool`は主ジャンルと一致させます。
- 一度公開したIDを別記事へ再利用しません。

## 7. R2オブジェクト契約

バケット名は`kizi-articles`、Pages Functions binding名は`ARTICLES`です。

```text
articles/<artifactHash>.html
catalogs/engineering.json
catalogs/other.json
status/<edition>/<40桁commit>.json
staging/<edition>/<commit>/session.json
staging/<edition>/<commit>/receipts/<batch>.json
```

`artifactHash`は記事HTMLのUTF-8バイト列に対する小文字64桁のSHA-256です。記事オブジェクトはcontent-addressedで不変とし、同じ内容を再アップロードしません。

確定版カタログは`schemaVersion: 2`で、少なくとも次を持ちます。

```json
{
  "schemaVersion": 2,
  "edition": "engineering",
  "source": {
    "repository": "oriyu90/kizi-kougaku",
    "commit": "40桁SHA"
  },
  "publishedAt": "ISO 8601",
  "categories": [],
  "imagePools": {},
  "articles": [
    {
      "id": "2026.8.19.1",
      "edition": "engineering",
      "url": "/articles/2026.8.19.1",
      "artifactHash": "64桁SHA-256",
      "storageKey": "articles/<artifactHash>.html"
    }
  ]
}
```

記事追加・更新時は新しい記事オブジェクトを先に保存し、全バッチ成功後に`catalogs/<edition>.json`を最後に置き換えます。途中失敗時は旧カタログが残るため、未完成版は読者から参照されません。削除時はカタログから先に外し、到達不能オブジェクトは後日のGCまで残します。

## 8. GitHub ActionsとOIDC同期

記事リポジトリのworkflow名は`Publish to kizi`、job名は`delivery`に固定します。

必要な権限は次だけです。

```yaml
permissions:
  contents: read
  id-token: write
```

Cloudflare API token、R2 access key、共有HMAC secretをGitHubへ保存しません。Actionはaudience `https://kizi.pages.dev/api/sync` のGitHub OIDC tokenを取得します。kizi側は署名、issuer、audience、有効期限、`repository_owner`、`repository`、`ref == refs/heads/main`、`sha`を検証します。

同期は次の3段階です。

1. `POST /api/sync/begin`: 版、commit、全カタログ、各HTMLのSHA-256を送る。現在の確定カタログと比較し、変更・追加されたIDと、R2に無い図アセットのhash（`uploadAssetHashes`）を返す。カタログの記事エントリは任意で `figures: [{name, hash, ext, size, contentType}]` を宣言できる（1ファイル1 MiB、合計3 MiB、webp/png/jpg/jpeg/svgのみ）。
2. `POST /api/sync/articles`: 指定されたIDのHTMLを最大12件ずつ送る。図アセットは `assets: [{hash, ext, dataBase64}]` で送り、サーバーが宣言との一致・サイズ・SHA-256を検証して `assets/<hash>.<ext>` へ保存する。
3. `POST /api/sync/finalize`: 全receipt、宣言された図アセットのR2存在、他版とのID非重複を確認し、版カタログとstatusを確定する。

再試行は冪等です。同じcommitと同じbatchを再送しても同じcontent-addressed keyとreceiptへ上書きされます。`begin`後に失敗した場合、読者向けカタログは変わりません。

Actionは同期前に`git ls-remote origin refs/heads/main`を実行し、`GITHUB_SHA`が現在のmainでなければ停止します。kizi側も確定カタログのGitHub `runId`より古いworkflow runを拒否し、古いActionの再実行で新しいカタログを巻き戻さないようにします。

## 9. Pages Functions公開API

| API | 用途 | キャッシュ |
| --- | --- | --- |
| `GET /figure-assets/<SHA-256>.<ext>` | R2の図アセットをimmutableで返す。SVGはsandbox CSP付き |
| `GET /articles/<ID>` | 2カタログからIDを解決しR2記事HTMLを返す | 短いbrowser cacheとstale許容 |
| `GET /api/catalog` | 2版を重複確認して日付・order降順に統合 | 60秒 |
| `GET /api/publish-status?edition=&commit=` | Publisherの公開完了確認 | `no-store` |
| `GET /api/health` | R2 bindingと各カタログのcommit確認 | `no-store` |
| `GET /api/r2-usage` | 当月のR2無料枠使用量と課金目安 | 300秒 |
| `GET /feed.xml` | 統合RSS | 300秒 |
| `GET /sitemap.xml` | 統合sitemap | 300秒 |

存在しない記事は404、カタログにはあるがR2本文が欠ける異常は503で返します。`.html`付き旧URLは拡張子なしURLへ301転送します。記事応答にはcontent type、ETag、nosniff、CSPを付けます。

`/api/r2-usage`はCloudflare Analytics GraphQLの`r2OperationsAdaptiveGroups`と`r2StorageAdaptiveGroups`を使い、UTC月初から現在までのaccount全bucketを集計します。無料枠がaccount全体に適用されるため、`kizi-articles`だけに絞って残量を過大表示しません。R2 Standardの無料枠はストレージ10 GB-month、Class A 100万件、Class B 1,000万件として表示します。ストレージはbucketごとの日別peak byteを30日で按分し、操作はCloudflareのaction typeをClass A/B/無料操作へ分類します。未知の操作種別があれば料金推定を出しません。

この値はStandard storageの推定であり、Analyticsの集計遅延、Infrequent Accessのretrieval・最低保存期間、Data Catalog等の追加料金、請求単位の丸めを完全には再現しません。請求書の確定値ではなく、正確な課金判断はCloudflare dashboardを正とします。APIが利用する`CLOUDFLARE_ACCOUNT_ID`とread-onlyの`CLOUDFLARE_ANALYTICS_TOKEN`はkizi Pages Secretだけに置き、Publisher、GitHub、browserへ渡しません。未設定時は503と公式無料枠を返し、Publisherは「実測値なし」と表示します。

## 10. Publisher v0.4.0の実装契約

R2統合配信、safeStorage、journal、detached worktree、横断競合・削除確認・クラッシュ復旧、ローカルMemoを維持し、v0.4.0では入力Markdown schemaを変えずに本文と記事metadataの5言語翻訳を追加しました。

1. 起動時と公開前に`kizi`、`kizi-kougaku`、`kizi-other`の`site.config.json`を読み、schemaVersion 2とリポジトリ組を確認する。
2. 2記事版の最新`main`を横断してIDとIssueを採番し、preview時とcommit直前にdirectoryを含む3リポジトリのremote SHA snapshotが一致することを確認する。
3. 記事HTMLのcanonical、OGP、JSON-LD、保存URLを`deliveryOrigin`で生成する。
4. 対象記事リポジトリで`npm run check`を通し、commit作成直後とpush直後にjournalへSHAを保存してから、1commitで`main`へpushする。
5. GitHub Check Run `Publish to kizi / delivery`が対象commitで成功するまで待つ。
6. `GET https://kizi.pages.dev/api/publish-status?edition=<edition>&commit=<sha>`が200かつ同じcommitを返すことを確認する。
7. `GET https://kizi.pages.dev/articles/<ID>`が200、canonicalがkizi、記事IDが一致することを確認する。
8. ここまで成功した時だけ、新規追加はjournalを`published`、完全削除は`completed`にする。
9. 起動同期と「配信・R2」画面で`/api/health`と`/api/r2-usage`を取得し、配信commitと無料枠の残量を表示する。
10. 「操作履歴」と「設定」の間のMemoで、AI執筆ルールをローカルの`memo.txt`へ自動保存する。
11. OpenAI互換APIから各言語の`title`、`subtitle`、`description`、`body`だけを持つ厳密なJSONを取得し、5言語と4fieldが完全でなければcommit前に停止する。

Publisher自身はR2へアップロードせず、Cloudflare資格情報を保存しません。GitHub Actionが遅延・失敗した場合は`push済み・配信同期待ち`として記録し、同じcommitのCheck Runとstatusを再確認します。新しい記事commitを重ねて回避しません。

Memoの保存先は`~/Library/Application Support/kizi Publisher/memo.txt`、形式はUTF-8 plain text、上限は1 MiBです。700ms後、focus解除時、通常終了前に自動保存し、明示保存とCommand+Sにも対応します。mode `0600`の一時ファイルからatomic renameし、読み込み時はsymlinkと通常ファイル以外を拒否します。同じElectron `userData`を使うためアプリ更新・アプリ再起動・Mac再起動後も復元します。GitHub、記事リポジトリ、AI APIへは送信せず、暗号化もしないためcredentialや未公開取材情報は保存対象外です。強制終了・電源断の直前700ms以内の未保存入力は保証せず、直前の保存済みファイルを維持します。

執筆AIへ渡すPublisher入力専用契約は、private Publisher repositoryの`docs/AI_ARTICLE_WRITING_RULES.txt`を正とします。AI入力front matterは`title`、`subtitle`、`description`、`tags`だけです。記事リポジトリへ保存される完全なfront matterの残りはPublisherが生成するため、AIへ採番や配信先の決定をさせません。

Publisher履歴へ次を追加します。

```json
{
  "delivery": {
    "workflow": "Publish to kizi",
    "edition": "engineering",
    "sourceCommit": "40桁SHA",
    "syncState": "pending | succeeded | failed",
    "statusUrl": "https://kizi.pages.dev/api/publish-status?...",
    "publicUrl": "https://kizi.pages.dev/articles/<ID>",
    "verifiedAt": "ISO 8601またはnull"
  }
}
```

完全削除では対象記事リポジトリから正本と生成物を1commitで削除し、Action成功後にkizi URLが404であることを確認します。collectionは記事IDの部分一致では判定せず、catalogの`id`/`url`、RSSの`link`/`guid`、sitemapの`loc`から完全一致参照が消えたことを検証します。既存記事編集、公開終了、版移転、revert専用UIはv0.4.0では未実装であり、実装前提にしません。

commit作成後にpushできなかった場合はjournalのcommit SHAと`refs/kizi-publisher/recovery/<sha12>`を残します。再確認時に対象SHAがremote `main`と一致しなければR2確認へ進まず、recovery refを案内します。journalはfield、ISO日時、SHA、HTTPS URLを検証し、3 MiB/件・24 MiB/一覧を上限として壊れたrecordを隔離します。


## 10A. Android Publisher v0.3.0の実装契約

Android版の正本はprivate repository `oriyu90/kizi-publisher-android`です。Android 8.0（API 26）以降のphone、tablet、freeform window、Samsung DeX相当を対象とし、current window widthに応じてcompact（600 dp未満）、medium（600–839 dp）、expanded（840–1199 dp）、large（1200–1599 dp）、extra-large（1600 dp以上）をruntimeで再配置します。

現行配布版は`v0.3.0`（commit `5f7b829c86c9c062458cc006765393ca767a7b6b`、Release `https://github.com/oriyu90/kizi-publisher-android/releases/tag/v0.3.0`）です。APK SHA-256は`d6942bd26846b5126ba0c020c7e4f7ec583259cda2295b4b3f68fa162a613630`、AAB SHA-256は`973576e0d06d624edf7930a63aae6c5e66c58ef6b8c1f87c4789644b63dc6178`、署名証明書SHA-256は`29bc33a0240eb1f17dd5fb4748c1034a0b8663405a9c341ba192c520624a660f`です。個人端末向け自己署名で、compact phone、tablet、DeX相当のresizable windowはAPI 36.1 emulatorで回帰確認済みです。物理DeX端末、Android 8〜15実機、foldableは未確認です。

Android端末へNode.js、npm、Git cloneを同梱しません。公開時はGitHub Git Database APIで対象版のmainを親とするprivate candidate commitと`kizi-publisher-android/<operation UUID>`を作ります。candidate ref作成時の`push`を起点に`Android Publisher Candidate / validate` workflowを実行し、`workflow_dispatch`はv0.2.0以前の`CANDIDATE_CREATED` journal再開互換にのみ使います。v0.3.0のcreate payload schema 2は`en`、`pt`、`de`、`zh-CN`、`ar`の各言語に`title`、`subtitle`、`description`、`body`だけを持ちます。workflowは5言語と4fieldの完全性、operation payloadのSHA-256、routing、front matter、翻訳、credential pattern、変更allowlistを検証し、Markdown、HTML、翻訳cache、多言語メタデータ付きindex、トップページ、RSS、sitemapを生成して`npm run check`を通します。schema 1はv0.1.1後方互換用に受理しますが、多言語カタログメタデータは生成しません。成功時はmainを変更せず、親が元のmain SHAだけである単一commitを`kizi-publisher-validated/<operation UUID>`へ置きます。アプリはdirectoryを含む3リポジトリのmain SHAがpreview snapshotと一致することを再確認し、validated commitの親を照合してからGitHub refs APIの`force: false`で対象mainをfast-forwardします。

GitHub認証の標準はOAuth Device Flowで、client secretをAPKへ入れません。個人所有端末向けの特例として、利用者が設定画面でPersonal access tokenを取り込む経路を認めます。この特例はcredentialのAPK埋め込みを認めるものではありません。OAuth access/refresh token、PAT、AI keyはAndroid Keystore内の別AES-256-GCM鍵で暗号化し、ソース、BuildConfig、APK asset、Git、Room、operation payload、ログ、Memo、backupへ保存しません。貼り付け値は取り込み直後にUIから消去します。v0.3.0はtoken取込時に`/user`、有効workflowとCheck APIの読取、`kizi-kougaku`と`kizi-other`両方への検証用ref作成・即時削除を行い、実際の公開権限を事前確認します。classic PATは`repo`、fine-grained PATは両記事repositoryに対するContents read/write、Actions read-only、Checks read-onlyが必要で、push起点の通常公開はActions writeを要求しません。認証後の同期・配信概要取得失敗は有効なcredentialを削除せず、401などの認証失敗と区別します。

v0.2.0で権限を与えたtokenも拒否された主因は、HTTP response readerが上限以内の通常の短いresponseに対しても固定長読取を行い、正常なEOFを`EOFException`として扱っていたことです。v0.3.0は上限付きincremental readへ変更し、上限内のEOFを成功、1 byte超過を拒否します。GitHubのraw response bodyやcredentialをエラー、ログ、journalへ出さず、HTTP statusごとにcredential-freeな案内へ変換します。

PREVIEWED原稿はapp-private atomic payloadとRoom journalへ保存し、操作履歴から記録済み公開日・ID・Issue・本文の完全一致を検証して復元できます。candidate ref、candidate commit、workflow run、source commit、snapshot、公開確認状態もRoom journalへ段階ごとに保存します。クラッシュ後はcandidate ref段階なら既存workflow runを先に照合して再開し、main反映後なら同じsource commitの`Publish to kizi / delivery`、`/api/publish-status`、統合記事URLまたは完全削除後のexact-match collection不在を再確認します。新しいcommitを重ねて成功扱いにせず、force pushを使いません。

Android版Memoはapp internal storage、UTF-8、1 MiB上限、`AtomicFile`、symlink拒否です。700 ms debounce、focus解除、background移行、明示保存、Ctrl+Sに対応し、GitHub、記事リポジトリ、AI APIへ送信しません。Hallmark interaction stateはdefault、hover、focus、active、disabled、loading、error、successを分離し、visible controlは48×48 dp以上、focus ringは3 dpとします。

### 10A.1 ローカル削除後の復元と保守

Android Publisherの開発cloneには正本データを置きません。source、設計資料、test、workflow、version履歴はprivate GitHub repositoryの`main`とReleaseを正とし、APK/AABはGitHub Releaseを配布正本とします。ローカルcloneを失った場合は残骸を推測で再利用せず、GitHub CLIが`oriyu90`としてprivate repositoryを読めることを確認してから復元します。

```sh
gh auth status
gh repo clone oriyu90/kizi-publisher-android
cd kizi-publisher-android
git switch main
git pull --ff-only
git status --short
gh release view v0.3.0 --repo oriyu90/kizi-publisher-android
```

`git status --short`は作業開始時に空でなければなりません。記事契約とremote runnerの統合試験には、同じ親directoryに最新`main`の`kizi-kougaku`と`kizi-other`を置きます。別配置では`KIZI_REPOSITORY_PARENT`を2リポジトリの親directoryへ設定します。Android側の変更前にAndroid repoの`AGENTS.md`、`README.md`、`docs/ARCHITECTURE.md`、`docs/THREAT_MODEL.md`、`docs/QUALITY_REPORT.md`、この共通設計、記事形式契約、macOS Publisherの現行仕様を照合します。

fresh cloneのbuild前提はJDK 21、Android SDK Platform 36、Build Tools 36、adb/emulator、Node.js/npm、GitHub CLIです。Gradle wrapperと`package-lock.json`を正とし、任意のglobal Gradleや未固定dependencyへ置き換えません。初期化と必須gateは次です。

```sh
npm ci --ignore-scripts
./gradlew quality bundleRelease
./gradlew installDebug connectedDebugAndroidTest
npm run check:secrets
npm run test:runner
```

release署名正本はclone外の`~/Library/Application Support/kizi Publisher Android/signing/kizi-publisher-android-release.jks`と`password.txt`です。Gradleは両方が存在するときだけpersonal release署名を使います。このdirectoryは既存インストールへの更新互換性を決める唯一の秘密資産なので、Git、GitHub Release、チャット、ログ、通常のクラウド同期へ置かず、安全なオフライン別媒体にも保全します。cloneは削除可能ですが、署名directoryを削除してはいけません。OAuth client IDを使うbuildだけ未追跡`secrets.properties`の`githubOAuthClientId`または`KIZI_GITHUB_OAUTH_CLIENT_ID`を設定します。client secret、PAT、OAuth token、AI keyはbuild復元に不要で、source、設定ファイル、APKへ入れません。

保守releaseではversionCodeとversionNameを単調増加させ、全gate後にminified APK/AABを生成します。APKはAndroid SDKの`apksigner verify --verbose --print-certs`でv2/v3署名と証明書SHA-256を確認し、AABも署名済みであることを確認します。直前版が入った端末へ`adb install -r app/build/outputs/apk/release/app-release.apk`で上書きし、version、cold launch、journal/Memoの継続を確認します。APK/AABのbyte sizeとSHA-256を`docs/QUALITY_REPORT.md`へ記録し、source commitをprivate `main`へpushして同commitの`Quality` Action成功後に、そのcommitをtargetとするprivate Releaseへ両artifactを添付します。GitHub Release assetのsize/digest、tag、target commitを再照合してから、この共通文書の現行版、commit、Release URL、hashを3リポジトリで同時更新します。

source cloneの削除前には、未push・未追跡ファイルがないこと、local HEADとremote `main`が一致すること、必要なtagとRelease assetが存在すること、Quality Actionが成功していることを確認します。source cloneの削除はインストール済みアプリのdataへ影響しません。一方、アプリのuninstall、clear data、端末初期化はKeystore鍵、設定、Memo、Room journal、atomic operation payloadを失います。credentialは移行せず再認証する設計です。端末dataを消す前は公開操作がterminalであることを確認し、必要なMemoだけcredentialと未公開取材情報を除いて手動退避します。非terminal操作がある状態でアプリdataを消さず、やむを得ない場合はGitHub上のapplication-owned candidate/validated refとworkflow runを手動監査します。

## 11. 公開状態と完了条件

```text
draft
  → validated
  → previewed
  → source_pushed
  → delivery_syncing
  → delivery_catalog_committed
  → public_verified
  → published
```

`git push`成功、Action開始、R2への記事putのいずれも単独では公開完了ではありません。対象commitのstatusと本番HTTP確認が必要です。

## 12. 整合性、競合、再試行

- push直前に2記事版のremote SHAを再確認し、変化していれば採番・生成をやり直します。
- force pushは禁止です。
- 同じIDを両版へ含むカタログは`finalize`で拒否します。
- Action再実行は同じcommitを使います。
- R2 catalogは版ごとの原子的な切替単位です。2版を同時更新する操作では一時的に片方だけ新しくなるため、版移転は旧版削除の確定後に新版追加を行います。
- statusのcommitがpushしたcommitと異なる場合は成功扱いにしません。

## 13. SEO、SNS、旧URL

- canonical、`og:url`、NewsArticle JSON-LD、BreadcrumbList、共有URLはkiziオリジンへ統一します。
- OGP画像は`https://kizi.pages.dev/assets/images/...`を使います。
- 統合RSSとsitemapはR2の確定カタログから生成します。
- 記事版Pagesの`/articles/*`は対応するkizi URLへ301転送します。
- 記事版トップはkiziの`/?edition=engineering#latest`または`/?edition=other#latest`へ転送できます。
- 旧記事版で登録済みのService Workerを残さないため、`/service-worker.js`だけは同一オリジンのretire scriptへrewriteし、旧cache削除とunregisterを行います。
- 転送開始前にkizi側の対象記事が200であることを確認します。

## 14. ブラウザ内データとPWA

閲覧設定、お気に入り、あとで読むはkiziオリジンのIndexedDB `kizi-reader`で管理します。DB version 2、settings schema 2、store名とkeyPathはv1から変えません。これにより新規保存は1オリジンへ統合されます。

旧2オリジンのIndexedDBは同一生成元ポリシーによりkiziから直接読めません。自動移行は行わず、必要になった場合は旧サイト上の明示的なexportとkizi側importを別仕様で追加します。

Service WorkerはUI shellだけを事前キャッシュします。記事一覧と記事本文はネットワーク優先で、成功応答を実行時キャッシュできます。特定記事を`CORE_ASSETS`へ固定しません。R2やFunctions障害時に、既読記事のブラウザキャッシュがあれば利用できます。

### UIと記事メタデータの多言語契約

kiziの共通UI、動的記事一覧、hero、メニュー、設定、お気に入り、あとで読む、パンくず、アクセシビリティ名、404は、IndexedDBで選択された言語を唯一の表示言語とします。動的な記事タイトル・副題・説明はR2カタログの任意`translations.<language>`を使い、フィールドがない既存記事だけ日本語メタデータへフォールバックします。共通UI文字列を日本語へフォールバックしてはいけません。

macOS Publisher v0.4.0とAndroid Publisher v0.3.0は、本文と`title`、`subtitle`、`description`を5言語へ翻訳して`website/articles/index.json`へ生成します。Markdown schemaVersion 2、AI入力front matter、採番、routingは変更しません。記事リポジトリのvalidatorとkizi deliveryは、`translations`が存在する場合に5言語と3フィールドが完全であることを検証します。移行完了まではフィールド自体を任意とし、欠落した既存記事だけ日本語metadataへフォールバックします。

## 15. 対応ブラウザとアクセシビリティ

- 標準HTML、CSS、JavaScript、IndexedDBを優先します。
- IndexedDB失敗時はlocalStorage、ResizeObserver不在時はscroll/resizeへフォールバックします。
- JavaScript無効時でもトップに埋め込まれた最新記事と記事HTML本文を読める構造を保ちます。
- Safari、Chrome、Edge、Firefoxの現行メジャー、320 CSS pxから8K、LTR/RTL、200%ズームを回帰対象にします。
- 横長かつ低いviewportでは8件のメニュー項目がすべてviewport内へ収まるよう基本フォントと縦余白を縮小し、収まらないズーム・極端な高さではメニュー自体を縦スクロール可能にします。844×390 CSS pxを横長回帰基準に含め、項目周囲のテーマ連動fogで背景との判読性を保ちます。
- キーボード、focus ring、44 CSS px以上の操作領域、prefers-reduced-motionを維持します。

## 16. Cloudflare初期構築

初回だけ次を行います。

1. R2 bucket `kizi-articles`を作成する。
2. kizi Pages projectへR2 binding `ARTICLES`を設定する。
3. `wrangler.jsonc`をPages設定の正本としてデプロイする。
4. kizi Pages Functionsを本番反映する。
5. 工学版の既存記事をActionで同期する。
6. `/api/health`、`/api/catalog`、既存記事、RSS、sitemapを確認する。
7. 最後に旧記事版URLの転送を有効化する。

日常の記事公開ではWranglerやCloudflareログインを要求しません。必要なのはPublisherが使うGitHub認証だけです。

## 17. 検証

### kizi配信リポジトリ

```sh
npm run check
wrangler pages dev website
```

確認対象:

- Functionsとbrowser JavaScriptの構文
- catalog正規化、版ルーティング、SHA-256、統合順序
- R2未設定、空カタログ、存在しない記事、欠落オブジェクトのHTTP状態
- RSS、sitemap、CSP、ETag、HEAD、`.html`転送
- ライト／ダーク、6言語、PWA、IndexedDB、Safariを含む代表ブラウザ

### 記事リポジトリ

```sh
npm run check
node --check scripts/sync-delivery.mjs
```

検証器はMarkdownとHTMLの1対1、記事ID、版ルール、翻訳、5ジャンル×4画像、図仕様（`kizi-figure`）・Sceneブロック（GPT MD形式）・図アセット宣言・実ファイルhash・生成HTML内配信URLの一致に加え、canonicalが`deliveryOrigin`であることを確認します。

## 18. 障害対応

### Action失敗

1. 対象commitの`npm run check`結果を確認する。
2. OIDC permission、audience、repository、ref、shaを確認する。
3. begin、articles、finalizeのどこで失敗したかAction logで特定する。
4. 原因修正後、同じcommitのworkflowを再実行する。記事commitを作り直さない。

### R2同期途中の失敗

確定カタログは旧版のままなので、読者影響は原則ありません。stagingと未参照content-addressed objectは後で削除できます。先に手動でcatalogだけ切り替えてはいけません。

### 誤公開

Git履歴を書き換えず`git revert <commit>`を新しいcommitとしてpushします。Actionがrevert後のカタログを確定し、本番URLを確認するまで完了にしません。

### kizi Functions障害

直前の正常な`kizi`commitをrevertしてPagesへ再デプロイします。R2記事とカタログは消さないため、Function復旧後に同じ公開状態へ戻せます。

## 19. R2保守とGC

content-addressed記事は更新・削除後も残るため、定期GCを行います。

1. `catalogs/engineering.json`と`catalogs/other.json`が参照する`storageKey`集合を作る。
2. 直近30日以内のobjectとstagingは保護する。
3. どちらにも該当しない`articles/*`だけを削除候補として一覧化する。
4. dry-runを保存し、別実行で明示的に削除する。

GCは通常のPublisher公開処理へ混ぜません。catalogとstatusを削除対象に含めません。

## 20. 定期保守

### 記事公開ごと

- 2版のIDとIssue重複、routing、`npm run check`を確認する。
- Action、publish-status、kizi本番記事を確認する。
- canonical、共有URL、RSS、sitemapを確認する。

### 月次

- `/api/health`と2カタログのcommitをGitHub mainと照合する。
- R2容量、Class A/B操作数、Functionsエラー率を確認する。
- 外部リンク、画像、manifest、Service Workerを確認する。
- 失敗したstaging sessionを一覧化する。

### 四半期または大変更時

- Safari、Chrome、Edge、Firefox、モバイル、RTL、キーボード、ズームで回帰確認する。
- GitHub OIDC issuer/JWKS仕様とActions権限を確認する。
- R2 GCをdry-runする。
- git revertから本番復旧まで訓練する。
- article、site config、catalog、IndexedDB、journalの各schemaVersionを確認する。

## 21. Publisher引き継ぎ

Publisherの正本はprivate repository `oriyu90/kizi-publisher-macos`の`main`です。現行版はv0.4.0、commit `9fea968349d90eb23bafaec7c93fe753bd84daeb`、Releaseは`https://github.com/oriyu90/kizi-publisher-macos/releases/tag/v0.4.0`です。変更前に同repoの`README.md`、`docs/ARCHITECTURE.md`、`docs/QUALITY_REPORT.md`、最新Releaseを確認します。

macOS Publisherの既存要件である、専用clone、detached worktree、file lock、atomic journal、remote SHA確認、Git recovery ref、safeStorage、secret非出力、force push禁止を維持します。v2対応では本章10のdelivery状態と確認URLを追加し、既存journalを読み込める後方互換migrationを実装します。

Publisherの契約、Release、journal schemaを変更した場合、`AGENTS.md`のcontinuity節とこの文書を3リポジトリで同じ更新単位に同期します。

Android Publisherの正本はprivate repository `oriyu90/kizi-publisher-android`の`main`です。変更前に同repoの`README.md`、`docs/ARCHITECTURE.md`、`docs/THREAT_MODEL.md`、`docs/QUALITY_REPORT.md`、最新Releaseを確認します。candidate workflowまたはjournal schemaを変える場合は、Android repoと2記事リポジトリの互換性を同じ変更で検証します。

### 21.1 正本と履歴資料

Publisherを含む5リポジトリのローカルcloneは使い捨てです。正本と現行配布物は次のGitHub上の情報です。

| 対象 | 正本 | 現行Release |
| --- | --- | --- |
| 統合配信 | `oriyu90/kizi`の`main` | Pages本番は同`main`からdeploy |
| 工学記事 | `oriyu90/kizi-kougaku`の`main` | 同`main`からR2同期 |
| 非工学記事 | `oriyu90/kizi-other`の`main` | 同`main`からR2同期 |
| macOS Publisher | private `oriyu90/kizi-publisher-macos`の`main` | `v0.4.0`、commit `9fea968349d90eb23bafaec7c93fe753bd84daeb` |
| Android Publisher | private `oriyu90/kizi-publisher-android`の`main` | `v0.3.0`、commit `5f7b829c86c9c062458cc006765393ca767a7b6b` |

`kizi/docs/mac-publisher-app-design.md`は実装前のv1案を失わないための履歴資料で、現行仕様の正本ではありません。既存記事編集、公開終了、版移転、revert専用UIなど、現行Releaseに存在しない案を実装済みと解釈してはいけません。

### 21.2 新しいMacへの復元

GitHub CLIで`oriyu90`として認証した後、空の親directoryへ5リポジトリをcloneします。既存のローカルdirectoryをコピーして正本にしません。

```sh
gh auth status
gh repo clone oriyu90/kizi
gh repo clone oriyu90/kizi-kougaku
gh repo clone oriyu90/kizi-other
gh repo clone oriyu90/kizi-publisher-macos
gh repo clone oriyu90/kizi-publisher-android
```

各repoで`origin`が期待するGitHub repositoryと完全一致し、`main`が`origin/main`と一致し、worktreeがcleanであることを確認します。共通文書3ファイルは3リポジトリ間でbyte一致させます。

```sh
git remote get-url origin
git fetch --prune origin
git status --short
git rev-list --left-right --count main...origin/main
shasum -a 256 AGENTS.md docs/article-format.md docs/system-design-and-operations.md
```

通常開発は各repoの最新`main`から始めます。過去Releaseを再現するときだけ対象commitをdetached checkoutします。

- 共通3リポジトリ: 依存関係を復元後、それぞれ`npm run check`。
- macOS Publisher: Node.js/npmを用い、`npm ci`、`npm run quality`、`npm run dist:mac`。v0.4.0の再現は対象commitを使い、arm64/x64 DMGの署名、mount、起動、SHA-256をRelease記録と照合する。
- Android Publisher: JDK 21、Android SDK/Build Tools 36、Node.jsを用い、`npm ci --ignore-scripts`、`./gradlew quality bundleRelease`、`./gradlew installDebug connectedDebugAndroidTest`、`npm run check:secrets`、`npm run test:runner`。v0.3.0の再現は対象commitと同じ外部署名鍵を使い、APK/AABと署名証明書のSHA-256をRelease記録と照合する。署名済みAPKはランダム化された署名byteにより別buildでhashが変わり得るため、照合対象はReleaseへ実際に添付したassetとする。

Developer ID証明書とApple notarizationはv0.4.0に含まれません。Android v0.3.0は自己署名で、Google Play App Signingを使用していません。Release asset自体はGitHub Releaseから復元し、ローカルの`dist`、`release`、`build`を配布正本にしません。

### 21.3 Git外で別途保全するもの

次はGit cloneを削除してもよいかどうかと分けて判断します。

| データ | 場所 | 取扱い |
| --- | --- | --- |
| Android更新署名鍵 | `~/Library/Application Support/kizi Publisher Android/signing/kizi-publisher-android-release.jks` と `password.txt` | 既存APKの更新互換性に必須。mode 0600を維持し、repositoryや一般クラウド同期ではなく暗号化した別媒体へ二重保管する |
| macOS Publisher runtime | `~/Library/Application Support/kizi Publisher/` | 設定、暗号化AI key、Memo、journalを含む。未完了操作のremote状態を確定し、必要なMemoを安全に退避するまで削除しない。中の専用cloneは再生成可能 |
| Android Publisher runtime | Android app internal storage / Keystore | Room journal、preview payload、Memo、暗号化tokenを含む。未完了操作の再開・確認やMemoが必要なら、アプリdataや端末を消去しない |
| GitHub / Cloudflare設定 | GitHub Actions、repository settings、Cloudflare Pages/R2 | workflowとbinding名はGitに残すが、secret値はGitへ残さない。消失時は権限を最小化した新しいsecretを管理画面で再設定する |

PAT、OAuth token、AI key、Cloudflare token、署名password、未公開取材情報を、保守文書、Issue、Release note、退避branch、ログへコピーしてはいけません。macOS MemoとAndroid Memoも暗号化されないため、credentialや未公開取材情報のバックアップ先に使いません。

再生成可能で保全不要なのは`node_modules`、`.wrangler`、macOS Publisherの`dist`、`release`、`test-results`、Androidの`.gradle`、`build`、`app/build`、`local.properties`です。

### 21.4 ローカルdirectory削除前チェック

1. 5リポジトリで`git status --short --untracked-files=all`を確認し、残す差分をすべてcommitする。
2. `git log --oneline @{upstream}..HEAD`と`git branch -vv`で未push commitを確認する。未統合作業は`codex/`branchへpushし、branch名とcommit SHAをこの文書へ記録する。
3. `gh release view`でmacOS v0.4.0とAndroid v0.3.0のasset、target commit、digestがGitHub上に存在することを確認する。
4. macOS/Android Publisherの操作履歴に未完了・push未確認の操作がないことを確認する。ある場合は同じcommitを再確認し、完了または明示的な復旧手順を記録する。
5. Android更新署名鍵を別媒体から復元できることを検証する。必要なMemoはcredentialを含まないことを確認して別途保全する。
6. 3共通文書のhash一致と各repoの品質gateを確認する。
7. 最後にremote branchをWebまたは`gh api`で確認してからcloneだけを削除する。Application SupportやAndroid app dataはcloneとは別物として扱い、一括削除しない。

未統合作業の退避branchは完成版や本番deployを意味しません。再開時は記録されたcommitから新しい作業branchを作り、最新`main`へrebaseまたはcherry-pickし、競合解消と全品質gateを終えてから通常のreview・release手順へ進みます。

### 21.5 2026-08-24保全監査記録

この監査では、共通保守文書を3リポジトリへ反映し、同時に存在した多言語記事メタデータ・横長UIの変更も品質gate合格後にremoteへ保全済みであることを確認しました。

| repository | 保守文書commit | 多言語対応を含む監査時`main` |
| --- | --- | --- |
| `kizi` | `84dd9e4b7eac13772623d84d4e54226c7bd726b7` | `1a0ba954acb36a9b257e0cc33e6aa2384f75b8da` |
| `kizi-kougaku` | `c3e9a2f97f60258ea0a7e4b0707416db443650d2` | `7b7e9944d4f1457df106850091ca4a18faa30016` |
| `kizi-other` | `cb6a657ecaa44efb0d016beb9ac8db1e348618b3` | `6d3f8e1a8c8f7e6ac16fe1f362c809a97ebabae0` |

安全ref `codex/local-snapshot-2026-08-24-multilingual-metadata` も3リポジトリへpush済みです。各refのtreeは表に記録した「多言語対応を含む監査時`main`」commitと同一であり、再開時は原則として最新`main`を使います。このrefは復旧用であり、別の未統合機能があることを示しません。

3リポジトリの`npm run check`、`git diff --check`、共通3文書のSHA-256一致に合格しました。macOS v0.3.0とAndroid v0.1.1のGitHub Release asset、target commit、GitHub記録のdigestも存在確認済みです。Android更新署名鍵2ファイルは所定のApplication Support配下にmode 0600で存在確認しましたが、暗号化した別媒体への二重保管は自動実施していないため、端末自体を廃棄・初期化する前に所有者が確認します。

### 21.6 2026-08-24 Android v0.2.0更新記録

Android Publisher v0.2.0でcandidate payload schema 2、本文と3項目の多言語メタデータ生成、5言語と4fieldの二重検証を導入しました。工学・非工学runnerはそれぞれcommit `a150bb70759cd039b2548a788bc5d1343807cc4b`と`ab3713ab23c6bd222aed287eca95781506c18080`でmainへ反映済みで、同commitの`Publish to kizi`は成功しています。Android private `Quality`、schema 2の両版生成、schema 1後方互換、完全削除、署名、v0.1.1からの更新install、phone/DeX UI、メモリ回帰を確認済みです。

### 21.7 2026-08-24 macOS v0.4.0更新記録

macOS Publisher v0.4.0で本文と`title`、`subtitle`、`description`の5言語翻訳、厳密な4field JSON検証、schema 2翻訳cache、版catalogの多言語metadata生成を導入しました。source正本はcommit `9fea968349d90eb23bafaec7c93fe753bd84daeb`、Releaseは`https://github.com/oriyu90/kizi-publisher-macos/releases/tag/v0.4.0`です。arm64 DMGのSHA-256は`0d9924708d8a64fc1f773d0c391c1f6948f93b58a0fda8303d903483b80b17d5`、x64は`614bd97efc593e5cad327e1ffd535aaabad38e1aa73b7a4739e04332e28bd4d6`です。

統合サイトはcommit `b920226`で言語選択に応じてcatalogから記事タイトル、副題、description、OG/Twitter metadata、保存名を反映し、フィールドのない既存記事は日本語へフォールバックします。工学記事の既存HTMLはcommit `81aebfa`でreader v13へ更新済みです。macOSの36単体試験、両版統合試験、Electron UI・メモリ試験、arm64/x64 DMGのmount・署名・起動検証に合格し、実記事の追加・削除は行っていません。

### 21.8 2026-08-30 Android v0.3.0更新記録

Android Publisher v0.3.0は、権限許可済みtokenでも正常な短いGitHub API responseをEOFエラーにしていたbounded HTTP readerを修正しました。さらに、candidate refのpushをworkflow起点に変更して通常公開からActions write要件を除き、token取込時に両記事repositoryへの一時ref作成・削除、workflow読取、Check読取を事前確認します。Android source正本はcommit `5f7b829c86c9c062458cc006765393ca767a7b6b`、Releaseは`https://github.com/oriyu90/kizi-publisher-android/releases/tag/v0.3.0`です。

candidate workflow更新は工学版commit `49815cfa097f63ac7a68b56cc636ab51ebd53549`、非工学版commit `c62a3ebe6e8572ea69dc87e6fbfdc272c247e284`でmainへ反映し、両版の`npm run check`と通常`Publish to kizi`に合格しました。非本番の一時candidate refでpush起点workflowが開始することを確認し、記事・mainを変更せずrefを削除しました。Androidは23 JVM test、3 connected UI test、lint/R8、schema 2両版・schema 1・完全削除runner、secret scan、v0.2.0からの更新install、phone/DeX UI、18回のwindow再配置後のmemory/object監査、同source commitのprivate Quality Actionに合格しました。

配布APKは1,944,935 bytes、SHA-256 `d6942bd26846b5126ba0c020c7e4f7ec583259cda2295b4b3f68fa162a613630`、AABは4,451,148 bytes、SHA-256 `973576e0d06d624edf7930a63aae6c5e66c58ef6b8c1f87c4789644b63dc6178`です。署名証明書SHA-256はv0.2.0と同じ`29bc33a0240eb1f17dd5fb4748c1034a0b8663405a9c341ba192c520624a660f`で、上書き更新互換を確認済みです。物理DeX端末、Android 8〜15実機、foldableは引き続き未確認です。

## 22. Definition of Done

この仕様変更全体は次をすべて満たした時だけ完了です。

- `kizi`の`main`から統合UIとPages Functionsがデプロイされている。
- R2 bucketと`ARTICLES` bindingが本番で有効である。
- 2記事リポジトリにschemaVersion 2、同期script、workflow、kizi canonicalが入っている。
- 2記事リポジトリにAndroid Publisher candidate workflowと同一versionのrunnerが入り、candidateからvalidated refまでmain非変更で検証できる。
- 既存記事`2026.8.19.1`が工学カタログにあり、kizi URLで200を返す。
- 旧記事URLがkiziへ転送される。
- `/api/catalog`、RSS、sitemapが2版の和集合を返す。
- `npm run check`が3リポジトリで成功する。
- Publisher次版がAction、status、public URLを確認する仕様を実装または追跡できる。
- 認証情報がGit、生成HTML、ログ、journalへ入っていない。
- 共通文書が3リポジトリで一致している。
