# kizi 記事形式（正本）

最終改訂: 2026-12-31

この文書は、kiziの記事を「記事更新」フロー（ファイルを受け取り、記事として整えて公開する作業）で作成・更新・公開するための共通契約である。`kizi`、`kizi-kougaku`、`kizi-other` の3リポジトリで同一内容を維持する。

文書の優先順位:

1. ユーザーの最新の明示指示
2. 各リポジトリ `AGENTS.md`（作業者向けの強制ルール）
3. この文書（記事形式の正本）
4. `docs/system-design-and-operations.md`（配信・同期・保守の契約）

Publisher（macOS / Android投稿アプリ）は昔の残骸であり、互換を制約にしない（2026-12-30 ユーザー決定）。Publisherに関する記述は履歴として各文書末尾等に残すが、新規記事・UI・形式の判断では従わない。Publisher自体の削除はしない。

## 1. サイトとリポジトリ

- `https://kizi.pages.dev/` は、文化・経済・工学・政治・理学のニュースを背景と根拠まで読み解く独立系ニュースサイト。紹介サイト統合（yukiorita / studio-rizi）の対象外で独立運用する。
- 読者向け記事URLは `https://kizi.pages.dev/articles/<記事ID>` に統一する。canonical・OGP・JSON-LD・共有URLもこのオリジンを使う。`kizi-kougaku.pages.dev` / `kizi-other.pages.dev` は互換転送用であり正規URLではない。

| リポジトリ | 役割 |
|---|---|
| `oriyu90/kizi` | 統合配信サイト本体。2記事リポジトリからCloudflare R2 `kizi-articles` へ同期された記事を配信する |
| `oriyu90/kizi-kougaku` | 工学版。`categories` に `engineering` を含む記事の正本 |
| `oriyu90/kizi-other` | 非工学版。`categories` に `engineering` を含まない記事の正本 |

- 1記事を両版で配信しない。振り分けは主ジャンルだけでなく `categories` 全体を見る。
- 作業前に `AGENTS.md`、この文書、`docs/system-design-and-operations.md` を読む。実装・検証スクリプト・文書が食い違う場合は、推測で公開せず、同じ変更で整合させる。

## 2. ファイルと記事ID

- 1記事1ファイル: `content/articles/<記事ID>.md`。記事IDは公開日＋当日連番の `YYYY.M.D.N`（例 `2026.12.30.1`）。`N` はその公開日の何本目かを表す1始まりの整数で、front matterの `order` と一致させる。
- 記事IDとIssue番号は2記事リポジトリ横断で採番する。採番前に両リポジトリの既存記事を確認する。
- ファイル名、front matterの `id`、生成HTML名（`website/articles/<記事ID>.html`）、カタログIDを完全に一致させる。
- Markdownが唯一の編集元である。生成HTML・index・トップ・RSS・サイトマップは生成物であり、生成後に本文を直接編集しない。直す場合はMarkdown（と必要な宣言）を直して再生成する。

## 3. front matter

### 3.1 保存形式（正本、必須）

記事リポジトリへ保存するMarkdownは、次の完全なfront matterを持つ。`scripts/validate-articles.mjs` が必須項目を検証する。

| 項目 | 型・条件 | 用途 |
|---|---|---|
| `schemaVersion` | 整数 `2` | 形式バージョン。未知の値は黙って処理しない |
| `id` | `YYYY.M.D.N` | ファイル名・URL・保存機能の共通キー |
| `issue` | 1以上の整数 | 画面上の Issue 番号（横断採番） |
| `title` | 1行、原則60字以内 | H1、一覧、OGP |
| `subtitle` | 1行、原則80字以内 | 記事冒頭の副題 |
| `description` | 1行、全角70〜120字程度 | トップの短い説明、SEO、SNS共有 |
| `publishedAt` | `YYYY-MM-DD` | 公開日 |
| `updatedAt` | `YYYY-MM-DD` | 最終更新日。初版は公開日と同じ |
| `order` | 1以上の整数 | 同日の掲載順。ID末尾と一致 |
| `author` | 1行 | 著者名 |
| `language` | `ja` | 原稿の基準言語 |
| `categories` | 1〜5個の配列 | 先頭を主ジャンルとして表示と画像選択に使う |
| `tags` | 1〜8個の日本語配列 | 記事の具体的な主題。SNSの `article:tag` にも使う |
| `readingMinutes` | 1以上の整数 | 読了時間表示 |
| `heroPool` | 許可ジャンル1つ | 共通トップ画像プール。`categories` の先頭と一致させる |
| `status` | `draft` または `published` | 公開制御 |

許可ジャンルは次の5つだけである。

- `culture`: 文化
- `economy`: 経済
- `engineering`: 工学
- `politics`: 政治
- `science`: 理学

### 3.2 原稿入力（AI・編集者が最初に書く部分）

新規原稿を作る段階で書き手が決めるのは `title`、`subtitle`、`description`、`tags` と本文、およびジャンル判定である。`id`、`issue`、公開日、`order`、`author`、`language`、`readingMinutes`、`heroPool`、`status` は公開処理（記事更新フロー）側が既存記事と突き合わせて決め、3.1の保存形式へ正規化する。採番や配信先を原稿側で勝手に決めない。

## 4. 本文構造

- タイトル・副題・説明はfront matterに置き、本文に `#` のH1を重複させない。
- 本文は必ず `## 要点` から始め、3〜5項目の箇条書きにする。
- 本論は内容を表す `##` 見出しで分け、必要な場合だけ `###`、`####` を順番に使う（見出しレベルを飛び越えない、空の見出しを作らない）。
- 最後の本論見出しを `## 結論`、末尾を `## 出典` とする。
- 使用できる記法: 段落、順序なし／順序付きリスト、引用、表、強調、リンク、インラインコード、コードブロック、7節の `kizi-figure` とSceneブロック（GPT MD形式）、8節のLaTeX数式。
- 表は列を増やしすぎず、スマホでも意味が伝わる見出しにする。重要な数値は図だけに置かず表・本文にも残す。
- リンク文字列は「こちら」ではなく、リンク先の内容が分かる名称にする。

原稿の骨格:

```markdown
---
title: "記事タイトル"
subtitle: "記事の視点を示す短い副題"
description: "記事の対象と主要な事実、読者が得られる理解を本文と矛盾しない形で簡潔にまとめた、トップページ、検索結果、SEO、SNS表示にも使える全角70〜120字程度の日本語要約です。"
tags:
  - "資源開発"
  - "地質"
---

## 要点

- 最重要の結論を1文で示す。
- 根拠となる事実を示す。
- 未確定事項や限界を示す。

## 最初の論点を表す見出し

本文を書く。主張と事実、確認済み事項と推測を混同しない。

## 結論

記事全体の答えと、現時点で残る不確実性を簡潔にまとめる。

## 出典

- [資料名](https://example.com/source) — 発行元、公開日または参照日
```

## 5. 編集・検証ルール

- 要点・タイトル・副題・説明は本文と矛盾させない。
- 確認済みの事実、当事者の主張、分析・推測を明確に区別する。未来予測や因果関係を断定せず、根拠が弱い場合は不確実性を明記する。
- 数値には単位と対象期間を付ける。異なる統計を比較するときは定義差を書く。
- 実在しない出典・URL・引用・数値を作らない。確認できない情報は本文から除くか、未確認と明記する。壊れた入力ファイルを推測で記事化しない。
- 直接引用は必要最小限にし、主に要約で記述する。
- 出典一覧には資料名、URL、発行元、公開日または参照日を付ける。
- 日本語原稿が正本である。翻訳は10節に従い、別の手編集記事ファイルは作らない。

## 6. 禁止事項

- Markdown画像記法 `![代替テキスト](画像URL)`（画像は7節の `kizi-figure` の `image` タイプで指定する）
- raw HTML、`iframe`、`script`、外部埋め込み、外部URLの画像・ホットリンク
- Mermaidなど実行時JavaScriptを必要とする独自記法（`kizi-figure` とSceneブロックの検証済み宣言的仕様だけを許可する）
- 記事ごとのJavaScript・CSSの持ち込み
- H1の重複、見出しレベルの飛び越し、空の見出し
- front matter外の管理用メモ、AIの作業説明、読者向けでないプロンプト
- 認証情報・APIトークン・未公開の取材情報をリポジトリやブラウザへ保存すること

## 7. 図・画像・アニメーション（kizi-figure）

2026-12-30のルール変更で、本文に図・画像・アニメーションを載せられる。ただし任意のraw HTML・`script`・外部埋め込みは引き続き禁止である。図は宣言的なJSON仕様を `kizi-figure` フェンスで書く。仕様は `scripts/figure.mjs` が検証し静的HTMLへ変換する。動きは共通ランタイム（`website/assets/reader.js`）と共通CSS（`website/assets/styles.css`）だけが担う。

````markdown
```kizi-figure
{"type":"bars","id":"addition-accuracy","title":"足し算33〜48桁の平均精度","caption":"teacher-forced精度。出典は本文の出典一覧。","unit":"%","highlight":5,"items":[{"label":"Transformer","value":65.8},{"label":"Falcon-3A.3","value":87.2}]}
```
````

許可する図タイプは次の6つである。新しいタイプが要るときは、仕様・検証・描画・ランタイム・CSS・この文書を同じ変更で追加する。

| type | 用途 | 主なフィールド |
|---|---|---|
| `image` | 静的画像（概要図・写真・スクリーンショット） | `src`（アセット名）、`alt`（必須）、`width`、`height` |
| `bars` | 棒グラフ | `items[{label,value,display?}]`、`unit`、`max`、`highlight` |
| `slider-bars` | スライダーで連続的に値を変える棒グラフ（棒と数値が動的に追随する） | `points`、`series[{label,values}]`、`scale`（`log`/`linear`）、`unit`、`pointLabel`、`initial` |
| `pair-toggle` | 状態を切り替える対比図（枠がアニメーションで移動する） | `slots[{label,sub?}]`、`states[{label,pair:[開始,終了],note?}]` |
| `shelf-diagram` | 2パネルの模式図（項目が順に現れる） | `left{label,items,note?}`、`right{label,formula,readout?,note?}` |
| `layers` | 層の積み重ね図 | `total`、`every`、`fullLabel`、`linearLabel` |

共通ルール:

- 全図に `id`（記事内で一意な小文字slug）、`title`、`caption` が必須。ラベル類はプレーンテキストのみでHTMLは書けない（`shelf-diagram` の `formula` / `readout` だけ8節の `$...$` 可）。
- 1記事の図は最大12点。
- 図の数値・主張は本文と出典で裏付ける。図だけにしか無い事実を作らない。重要な数値は表・本文にも残し、JavaScript無効・RSS・翻訳でも情報が失われないようにする。
- アニメーションは動的にする。`slider-bars` は離散段階ではなく連続スライダーで、ドラッグ中に棒と数値表示が即時追随する。`pair-toggle` の枠は500ms、`bars` の棒は300msのイージング（cubic-bezier(.4,0,.2,1)）で動く。登場アニメーションは図が画面に入ってから再生し、読み込み直後に画面外で終わらせない。`prefers-reduced-motion` では停止する。
- 操作部品（スライダー・ボタン）はキーボードで操作でき、タップ領域は48px以上とする。

### 7.1 画像アセット

- 画像ファイルは `content/articles/<記事ID>.assets/<名前>` に置く。名前は小文字slug＋拡張子（`webp` / `png` / `jpg` / `jpeg` / `svg`）だけである。
- 1ファイル最大1 MiB、1記事合計最大3 MiB。外部URLの画像は使えない（ホットリンク禁止）。
- `website/articles/index.json` の記事エントリへ `figures: [{name, hash, ext, size, contentType}]` を宣言する。`hash` はファイルのSHA-256で、`npm run check` が実ファイルと生成HTML内の配信URL `/figure-assets/<hash>.<ext>` を照合する。
- 配信はR2の `assets/<hash>.<ext>` から `GET /figure-assets/<hash>.<ext>` で行い、immutableキャッシュとする。SVGは直接開いてもスクリプトが動かないよう `Content-Security-Policy: default-src 'none'; sandbox` を付ける。
- 画像の出典・権利を確認し、キャプションか出典一覧に明記する。`alt` は画像の内容を具体的に書く。
- トップ画像はジャンル別の共通画像プールから選ぶ（本文画像とは別）。

### 7.2 Sceneブロック（GPT MD形式）

2026-12-31のユーザー指示「kiziなんだけどさ、こういうのに対応させてね（https://gpt-md.vercel.app/）」を受け、GPT MDのScene拡張記法に対応した。同日の追加指示「いや！きみもsceneを使って記事のアニメーション作ってねってことだよ」「あれをこれからのツールにしてほしい」により、Sceneは入力形式への対応にとどまらず、今後の記事制作でハリボテ自身が記事のアニメーション・操作可能な図を作る標準ツールと位置づける。運用指針: 数値の変化・比較・仕組みの動き・パラメータ操作で理解が深まる箇所では積極的にsceneで作り、静止図・表で足りる場合は無理に動かさない。重要な数値は本文・表にも残し、翻訳5言語にも同じsceneでテキストだけ翻訳し、日本語ロケール・実タッチで数値が実際に連続変化すること、スマホ/PC幅で横はみ出しがないことを検証する。制作指針の詳細は記事制作skill `research-article-builder` 7.2節。GPT MDは標準Markdownに、図形・座標空間・レイアウト・操作可能な要素を記述する独自拡張Sceneを加えた文書アプリで、拡張はChatGPTの文書表現に着想を得た独立実装でありOpenAI公式の記法ではない（同サイトのDocumentationによる）。kiziではSceneを、kizi-figureと同じ宣言的コンポーネントとして受け付ける。任意のraw HTML・`script`・CSS・外部参照は解禁しない。

本文に `scene` フェンスで書く。文法はGPT MD Sceneリファレンスに従う。1行に1コマンド、属性は `key="value"`（値はJSON文字列として解析）、子は2スペース字下げ、テキストは `| "文字列"`。空行は無視し、タブ字下げは禁止。フェンスはバッククォート3個以上で開き、同数以上で閉じる。

````markdown
```scene
box class="card"
  strong
    | "半径を変えてみる"
canvas viewBox="0 0 240 100"
  circle cx="120" cy="50" data-bind-r="{{radius}}" fill="#2563eb"
label
  | "半径"
  input type="range" data-var="radius" min="5" max="48" value="30"
p
  | "半径: "
  strong data-text="{{radius}}"
```
````

対応範囲（`scripts/scene.mjs` が検証し静的HTMLへ変換、動きは共通ランタイムと共通CSSだけが担う）:

- 文書・レイアウト要素: `section` / `article` / `box`（div）/ `inline`（span）/ `p` / `h1`〜`h6`（`h1` は記事H1と重複させないため `h2` として描画）/ `strong` 等の強調 / `code` / `pre` / `blockquote` / リスト / 表 / `hr` / `br` / `label` / `input` / `output` / `button` / `select` / `option` / `textarea` / `details` / `summary` / `figure` / `figcaption`。
- 図形要素: `canvas`（SVG座標空間、`viewBox` 必須）/ `group` / `rect` / `circle` / `ellipse` / `line` / `polyline` / `polygon` / `path` / `text` / `tspan` / `defs` / `linear-gradient` / `radial-gradient` / `stop` / `pattern` / `clip-path` / `mask` / `title` / `desc`。SVG属性は公開仕様の許可リスト内だけを使い、`fill` 等の色は色名・16進・rgb/hsl・`url(#id)`（同一scene内のローカル参照のみ）、`transform` は translate/rotate/scale/skew/matrix の数値指定だけを許可する。SVGの `id` はscene内で一意とし、描画時にsceneごとに接頭辞を付けて翻訳templateや他sceneと衝突させない。
- レイアウトクラスは定義済みだけ: `card` / `panel` / `row` / `stack` / `grid` / `grid-2` / `grid-3` / `tile` / `muted` / `badge` / `spacer`。任意CSS・`style` 属性は禁止。スマホ幅ではグリッドが段階的に1列化し、320px幅まで横はみ出ししない。
- 状態・操作: `data-var`（input/select/textareaで変数宣言。range・numberは数値、checkboxは真偽、text・select・textareaは文字列）、`data-text`（`{{変数名}}` を含むテキストで内容全体を置換）、`data-bind-*`（許可されたSVG属性へ変数を代入、式評価なし）、`data-show`（変数名または `!変数名` で条件表示）、`data-reset`（buttonで全状態を初期値へ）、共有状態（同名・同型の入力は同じ状態を共有し、初出の入力が初期値を決める。記事本文全体で共有する）、`data-plot="lissajous"`（groupに付け、`data-frequency` / `data-phase` / `data-density` の変数で制御する専用曲線）。
- 入力種別は `range` / `number` / `checkbox` / `text` のみ。操作部品はキーボードで操作でき、タップ領域は48px以上とする。

安全・互換の制限（GPT MDとの差分。いずれも公開前チェックでエラーになり公開されない）:

- 未知のコマンド・許可リスト外の属性・クラス、イベントハンドラ（`onclick` 等）、`href` / `src` / `style`、外部URL参照、重複属性、重複id、不正な字下げ・引用文字列はエラー。GPT MDが警告で継続するものも、kiziでは安全側に倒して止める。
- 1記事のsceneは最大12点、1sceneは64KiB・500ノード・字下げ12段まで。同名変数の型衝突はsceneをまたいでもエラー。
- 旧形式の `html` / `svg` / `markup` フェンス、`data-markdown` 属性には対応しない（任意HTML解禁になるため）。
- 初期値は静的HTMLに描画されるため、JavaScript無効でも初期状態が読める。重要な数値はsceneだけに置かず表・本文にも残す。
- 翻訳templateにも同じsceneを入れ、テキスト・ラベルだけ翻訳する（変数名・数値・構造は変えない）。

## 8. LaTeX数式

本文の数式はLaTeX表記で書ける。生成時にTemml（`scripts/math.mjs`）がMathMLへ変換して静的HTMLに埋め込むため、実行時JavaScript・Webフォント・外部CDNは不要で、JavaScript無効でも表示される。

- インライン数式: `$S \leftarrow S + \phi(k) v^{\top}$` のように `$...$` で囲む（同じ行内、`$` の直内側に空白を入れない）。
- ディスプレイ数式: `$$...$$` を独立したブロックとして書く。複数行と `\begin{aligned}...\end{aligned}` に対応する。スマホ幅では横スクロールし、はみ出さない。
- 金額のドル記号は `\$` とエスケープする。`$5 and $10` のように数字で始まるものは金額とみなして数式化しない（`$2^3$` のように演算子を含むものは数式になる）。コードスパン・コードブロック内の `$` は変換しない。
- 不正なLaTeXは `npm run check` の検証と生成の両方でエラーになり、公開されない。
- 翻訳templateでも数式はそのまま（言語共通）入れる。

## 9. SNS共有用メタデータ（OGP / Twitter Card）

記事がSNS（X、LINE、Facebook等）で共有されたときのカード表示は、生成HTMLの `<head>` に静的に埋め込む。クローラーはJavaScriptを実行しないため、言語切替時の動的更新（reader.jsが `og:title` / `og:description` / `og:locale` を表示言語に合わせる）とは別に、日本語の正本メタを必ず静的に入れる。

必須メタ（`scripts/validate-articles.mjs` が完全性を検証し、欠落・不一致は公開前にエラー）:

- `description`（front matterの `description`）
- canonical（`https://kizi.pages.dev/articles/<ID>`）
- `og:type=article`、`og:site_name=kizi`、`og:locale=ja_JP`、`og:locale:alternate`（en_US / pt_BR / de_DE / zh_CN / ar_AR）
- `og:title`（記事タイトル）、`og:description`（description）、`og:url`（canonicalと同一）
- `og:image`（配信オリジンの絶対URL）、`og:image:type`、`og:image:width`、`og:image:height`、`og:image:alt`
- `article:published_time`、`article:modified_time`、`article:author`、`article:section`（主ジャンル名）、`article:tag`（front matterの `tags`。無い場合はジャンル名）
- `twitter:card=summary_large_image`、`twitter:title`、`twitter:description`、`twitter:image`（og:imageと同一）、`twitter:image:alt`
- JSON-LD（NewsArticle）の `image` も `og:image` と同じURLにする

OG画像の方式:

- 記事専用OG画像は `website/assets/images/og/<記事ID>.jpg`（1200×630 JPEG）に置き、`og:image` は `https://kizi.pages.dev/assets/images/og/<記事ID>.jpg` とする。3リポジトリに同じファイルを置く。
- 元画像は、記事の代表図（`kizi-figure` の `image`）があればそれを、無ければジャンル共通画像プールのトップ画像を使う。図の場合は全体が切れないよう白背景に収め、写真の場合は中央クロップで1200×630にする。JPEGにするのはLINE等のクローラーがWebPを扱えない場合があるためである。
- 記事専用OG画像を用意していない記事は、ジャンル共通画像（WebP 1672×941）またはサイト共通の `og-default.jpg`（1200×630）を `og:image` にし、`og:image:type` / `width` / `height` を実画像に合わせる。
- `og:image:alt` は画像の内容を一文で書く（代表図の `alt` を短くしたものでよい）。

記事末尾の共有リンクはX / LINE / Facebook / メール / リンクコピー（対応端末ではWeb Share）とし、共有URLはcanonicalを使う。お気に入り／あとで読む等の非記事ページにもOGP（website）を入れる。

## 10. 翻訳

- 基準言語は日本語（`language: ja`）。翻訳は英語（en）、ポルトガル語（pt）、ドイツ語（de）、簡体字中国語（zh-CN）、アラビア語（ar）の5言語で、同じ記事HTML内のtemplateとして持つ。別の手編集記事ファイルは作らない。
- 翻訳templateにも同じ図・数式・sceneを入れ、ラベル・タイトル・キャプション・scene内テキストだけを翻訳する。図の数値と `id`・`type`・`src`、sceneの変数名・数値・構造は変えない。画像アセットは言語共通で1つだけ配信する。
- `website/articles/index.json` の `translations` には、各言語の `title`、`subtitle`、`description` を入れる。生成する場合は5言語をすべて揃える。フィールド欠落時は記事メタデータだけ日本語へフォールバックし、サイト共通UIは選択言語で表示する。
- Markdownのfront matterは日本語の `title`、`subtitle`、`description` だけを正本として維持し、翻訳メタデータを原稿Markdownへ埋め込まない。

## 11. 表示標準（文字サイズ・レイアウト・スマホ／PC）

- 記事本文の標準文字サイズ（閲覧設定100%の基準）は、スマホ幅で約15px、デスクトップ1280px幅で約15.6pxとする。実装は `website/assets/reader.js` の `articleBase = Math.min(16, Math.max(15, 14.6 + innerWidth * .0008))`、CSSフォールバックは `--article-scale: 15px`。読者の閲覧設定（本文の文字サイズ倍率）はこの標準に対する相対倍率として維持する。記事タイトル・副題・表・図の文字も本文標準に合わせて調整し、見出しは本文に対する相対サイズ（em）で追随する。
- 図（`kizi-figure` 全タイプ）・scene・表・コードブロック・数式は本文カラム幅いっぱいに置き、左右余白を揃える。画像は中央、図見出し・キャプション・注記は左揃え（RTLは右）で統一する。図見出しは `color:var(--ink)`・14px・800でコントラストを確保する。
- PC（1181px以上）では目次を本文カラム外側の左ガターへ置き、本文カラム（720〜860px）と記事ヘッダーを画面中央に揃える。1180px以下は本文最大800pxで中央寄せし目次は出さない。
- スマホUIでは表・アニメーション・写真を完全対応とする。横はみ出しなし（320px幅まで）、表とコードブロックは横スクロール（表は先頭列固定）、図・表・コードは画面端まで左右対称に広げる（負マージンと `max-width:100%` を競合させない。競合すると幅が本文幅のまま左へ寄る）、操作部品は48px以上のタップ領域、画像はタップで原寸を別タブ表示、`viewport-fit=cover` とsafe-area対応を標準とする。
- CSS/JSを変更したら `styles.css?v=` / `reader.js?v=` / `app.js?v=` の版数を全HTMLと生成テンプレートで上げ、Service Workerのキャッシュ名も更新して、端末に旧版が残らないようにする。

### 11.1 図ランタイムの不変条件（事故の教訓）

- 言語切替で本文HTMLを差し替えるとき、図ランタイムが加工したDOM（初期化マーク・目盛り・登場待ちクラス付き）を再挿入してはいけない。再挿入されたノードにはイベントリスナーが無く、初期化済みマークがあると再初期化もされず、スライダーの数値が動かず画像が透明のままになる。原文HTMLはランタイム実行前に確保し、初回日本語表示では本文を差し替えず、初期化済み判定は属性ではなく実ノード（WeakSet）で行う。
- 登場アニメーションの非表示状態には必ず安全弁（時間経過で表示）を付ける。
- スライダーの数値表示はドラッグに即時追随させ、補間アニメーションで遅らせない。数値更新は初期化の成否に依存しないdocumentレベルのイベント委譲（input/change/pointer/touch、capture）でも常に行い、図ごとの初期化失敗が他の図や委譲を止めないようtry/catchで隔離する。
- Service WorkerはJS/CSSをネットワーク優先とし、登録時に `updateViaCache:"none"` と `registration.update()` で自己更新し、プリキャッシュは個別保存（allSettled）にして1件の失敗でSW更新が止まらないようにする。
- 図の検証は合成イベントだけで済ませず、日本語ロケール＋本番相当条件（catalog取得遅延等）＋実タッチドラッグで行う。push直後は配信伝播に遅延があり得るため、本番確認は版数と配信ファイルの実体まで見る。

## 12. 生成物・公開手順（記事更新フロー）

1. 受け取ったファイルの中身を安全に確認する（実行しない。形式・文字コード・破損の有無を見る）。gzip等のバイナリがテキストとして扱われて置換文字だらけになっている場合は公開せず、再送を依頼する（再送は `.md` / 素の `.html` テキスト、または `.zip` / `.gz` などバイナリとして扱われる形式が安全）。
2. 内容をこの形式へ整える（要点・結論・出典、タイトル・副題・説明・タグ、ジャンル判定、図・数式・OG画像）。
3. `categories` に `engineering` を含むかで `kizi-kougaku` / `kizi-other` のどちらか一方へ振り分ける。記事ID・Issue番号は2リポジトリ横断で採番する。
4. Markdown、`website/articles/index.json`、生成HTML、トップページ、RSS、サイトマップ、OG画像を同じ更新単位で同期し、`npm run check` を通す。統合側（`kizi`）に変更がある場合も同じく `npm run check` を通す。
5. 対象リポジトリの `main` へ1コミットでpushする（複数ファイルを1ファイルずつ直接書き込まない。force push禁止）。記事リポジトリのpushがGitHub Actions `Publish to kizi` のR2同期起点、`kizi` リポジトリのpushが統合UIとPages Functionsの本番デプロイ起点である。
6. push後は GitHub Actions `Publish to kizi` のCheck Run、`https://kizi.pages.dev/api/publish-status`、統合記事URL `https://kizi.pages.dev/articles/<記事ID>` の順に確認し、3つすべて成功するまで公開完了にしない。
7. R2同期はGitHub OIDCで行う。Cloudflare API tokenやR2 access keyを記事リポジトリへ保存しない。

## 13. 公開前チェック

- ファイル名、`id`、日付、`order`、`issue` は一致しているか。`categories` と `heroPool` は許可値か。
- 要点は本文の答えを3〜5項目で要約しているか。結論と出典があるか。
- 図は `kizi-figure` 記法か。sceneは7.2節の許可範囲内か（未知コマンド・外部参照・型衝突が無いか）。画像アセットの宣言（hash・size）と実ファイル、生成HTMLの配信URLが一致するか。`alt` とキャプションがあるか。
- LaTeX数式が正しく変換されるか。金額の `$` を誤変換していないか。
- SNSメタ（9節）が完全か。`og:image` の実ファイルがあるか。
- 翻訳5言語の図・数式・メタが日本語と対応しているか。
- 工学／非工学の両方へ重複していないか。
- `npm run check` が成功するか（3リポジトリとも）。

## 14. 履歴（Publisher）

- macOS Publisher v0.4.0 / Android Publisher v0.3.0 は過去の投稿アプリであり、2026-12-30のユーザー決定により今後の運用では従わない。削除もしない。
- 生成テンプレート（`scripts/android-publisher-runner.mjs`）は現行生成物の整合を保つために残っているが、新規形式の判断基準ではない。形式を変えた場合は生成テンプレートと検証器も同じ変更で揃える。
- Publisherの契約・Release・引き継ぎ情報は `AGENTS.md` のcontinuity節と `docs/system-design-and-operations.md` に履歴として残す。
