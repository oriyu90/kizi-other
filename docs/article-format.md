# kizi AI article format v2

この文書は、AIがkiziの記事をMarkdownで作成し、投稿アプリが検証・HTML変換・振り分け・公開するための共通契約です。AIにはこの文書全体を渡し、完成したMarkdownを1ファイルだけ出力させてください。

## 1. ファイルと記事ID

- 1記事につき `content/articles/<記事ID>.md` を1ファイルだけ作る。
- 記事IDは `YYYY.M.D.N`。`N` はその公開日の何本目かを表す1始まりの整数。
- 例: 2026年8月21日の1本目は `content/articles/2026.8.21.1.md`。
- ファイル名、front matterの `id`、公開HTML名、カタログIDを完全に一致させる。
- Markdownを唯一の編集元とし、生成済みHTMLを手で直さない。
- kizi Publisherへ貼る段階ではファイル名と記事IDをAIに決めさせない。Publisherが横断採番し、保存時に完全なfront matterを生成する。

## 2. AIへの出力指示

AIは説明、前置き、コードフェンスを付けず、次の形式のMarkdown本文だけを出力します。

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

### 必要な小見出し

詳しい説明を書く。

## 結論

記事全体の答えと、現時点で残る不確実性を簡潔にまとめる。

## 出典

- [資料名](https://example.com/source) — 発行元、公開日または参照日
```

Publisher入力用front matterへAIが書くのは`title`、`subtitle`、`description`、`tags`だけです。ジャンルはPublisher画面で選択します。`schemaVersion`、`id`、`issue`、公開日、`order`、`author`、`language`、`categories`、`readingMinutes`、`heroPool`、`status`はPublisherが決定し、次節の完全な保存形式へ正規化します。執筆AIへ渡す独立した完全指示は、private Publisher repositoryの`docs/AI_ARTICLE_WRITING_RULES.txt`を正とします。

## 3. Publisherが保存する正本の必須メタデータ

| 項目 | 型・条件 | 用途 |
| --- | --- | --- |
| `schemaVersion` | 整数 `2` | 変換仕様の判定 |
| `id` | `YYYY.M.D.N` | ファイル名・URL・保存機能の共通キー |
| `issue` | 1以上の整数 | 画面上の Issue 番号 |
| `title` | 1行、原則60字以内 | H1、一覧、OGP |
| `subtitle` | 1行、原則80字以内 | 記事冒頭の副題 |
| `description` | 1行、全角70〜120字程度 | トップの短い説明、SEO、SNS |
| `publishedAt` | `YYYY-MM-DD` | 公開日 |
| `updatedAt` | `YYYY-MM-DD` | 最終更新日。初版は公開日と同じ |
| `order` | 1以上の整数 | 同日の掲載順。ID末尾と一致 |
| `author` | 1行 | 著者名 |
| `language` | `ja` | 原稿の基準言語 |
| `categories` | 1〜5個の配列 | 先頭を主ジャンルとして表示と画像選択に使う |
| `tags` | 1〜8個の日本語配列 | 記事の具体的な主題 |
| `readingMinutes` | 1以上の整数 | 読了時間表示 |
| `heroPool` | 許可ジャンル1つ | 共通トップ画像プール |
| `status` | `draft` または `published` | 公開制御 |

許可するジャンルIDは次の5つだけです。

- `culture`: 文化
- `economy`: 経済
- `engineering`: 工学
- `politics`: 政治
- `science`: 理学

`heroPool` は `categories` の先頭と一致させます。工学版への振り分けは、先頭だけでなく `categories` のどこかに `engineering` があるかで判定します。

## 4. 本文構造

- タイトル、副題、説明はfront matterに置き、本文に `#` のH1を重複させない。
- 本文は必ず `## 要点` から始め、3〜5項目の箇条書きにする。
- 本論は内容を表す `##` 見出しで分け、必要な場合だけ `###`、`####` を順番に使う。
- 最後の本論見出しを `## 結論`、末尾を `## 出典` とする。
- 段落、順序なし／順序付きリスト、引用、表、強調、リンク、インラインコード、コードブロックを使用できる。図・画像・アニメーションは6.1節の `kizi-figure` 記法で載せられる。
- 表は列を増やしすぎず、スマートフォンでも意味が伝わる見出しにする。
- 本文中のリンク文字列は「こちら」ではなく、リンク先の内容が分かる名称にする。

## 5. 編集・検証ルール

- 要点、タイトル、副題、説明は本文と矛盾させない。
- ニュース記事として、確認済みの事実、当事者の主張、分析・推測を明確に区別する。
- 数値には単位と対象期間を付ける。異なる統計を比較するときは定義差を書く。
- 未来予測や因果関係を断定しない。根拠が弱い場合は不確実性を明記する。
- 実在しない出典、URL、引用、数値を作らない。確認できない情報は本文から除くか、未確認と明記する。
- 直接引用は必要最小限にし、主に要約で記述する。
- 出典一覧には資料名、URL、発行元、公開日または参照日を付ける。
- 日本語原稿が正本。投稿アプリは同じ記事IDのHTML内へ英語、ポルトガル語、ドイツ語、簡体字中国語、アラビア語の翻訳を生成できるが、別の手編集記事ファイルは作らない。
- Markdownのfront matterは日本語の`title`、`subtitle`、`description`だけを正本として維持する。翻訳メタデータをAI入力Markdownへ埋め込まず、Publisherが本文翻訳と同じ処理で生成物へ付与する。

## 6. 禁止するMarkdown

- `![代替テキスト](画像URL)` のMarkdown画像記法（画像は6.1節の `kizi-figure` の `image` タイプで指定する）
- raw HTML、`iframe`、`script`、外部埋め込み
- Mermaidなど、実行時JavaScriptを必要とする独自記法（`kizi-figure` は検証済みの宣言的仕様だけを許可する）
- 外部URLの画像・ホットリンク
- H1の重複、見出しレベルの飛び越し、空の見出し
- front matter外の管理用メモ、AIの作業説明、読者向けでないプロンプト

トップ画像は従来どおりジャンル別の共通プールから選びます。本文の図・画像・アニメーションは次節の記法だけを使います。
## 6.1 図・画像・アニメーション（kizi-figure）

2026-12-30のルール変更で、本文に図・画像・アニメーションを載せられるようになりました。ただし任意のraw HTML・`script`・外部埋め込みは引き続き禁止です。図は宣言的なJSON仕様を `kizi-figure` フェンスで書きます。仕様は `scripts/figure.mjs` が検証し、静的HTMLへ変換します。動きは共通ランタイム（`website/assets/reader.js`）と共通CSS（`website/assets/styles.css`）だけが担い、記事ごとのJavaScriptは持ち込めません。

````markdown
```kizi-figure
{"type":"bars","id":"addition-accuracy","title":"足し算33〜48桁の平均精度","caption":"teacher-forced精度。出典は本文の出典一覧。","unit":"%","highlight":5,"items":[{"label":"Transformer","value":65.8},{"label":"Falcon-3A.3","value":87.2}]}
```
````

許可する図タイプは次の6つです。新しいタイプが要るときは、仕様・検証・描画・ランタイム・CSS・本文書を同じ変更で追加します。

| type | 用途 | 主なフィールド |
| --- | --- | --- |
| `image` | 静的画像（概要図・写真・スクリーンショット） | `src`（アセット名）、`alt`（必須）、`width`、`height` |
| `bars` | 棒グラフ | `items[{label,value,display?}]`、`unit`、`max`、`highlight` |
| `slider-bars` | スライダーで点を切り替える棒グラフ（棒がアニメーションする） | `points`、`series[{label,values}]`、`scale`（`log`/`linear`）、`unit`、`pointLabel`、`initial` |
| `pair-toggle` | 状態を切り替える対比図（枠がアニメーションで移動する） | `slots[{label,sub?}]`、`states[{label,pair:[開始,終了],note?}]` |
| `shelf-diagram` | 2パネルの模式図（項目が順に現れる） | `left{label,items,note?}`、`right{label,formula,readout?,note?}` |
| `layers` | 層の積み重ね図 | `total`、`every`、`fullLabel`、`linearLabel` |

共通ルール:

- 全図に `id`（記事内で一意な小文字slug）、`title`、`caption` が必須です。ラベル類はプレーンテキストのみで、HTMLは書けません。
- 図の数値・主張は本文と出典で裏付けます。図だけにしか無い事実を作りません。重要な数値は表や本文にも残し、JavaScript無効・RSS・翻訳でも情報が失われないようにします。
- アニメーションは `prefers-reduced-motion` で止まります。操作部品（スライダー・ボタン）はキーボードで操作でき、タップ領域は44px以上です。
- 1記事の図は最大12点です。

### 画像アセット

- 画像ファイルは `content/articles/<記事ID>.assets/<名前>` に置きます。名前は小文字slug＋拡張子（`webp` / `png` / `jpg` / `jpeg` / `svg`）だけです。
- 1ファイル最大1 MiB、1記事合計最大3 MiBです。外部URLの画像は使えません（ホットリンク禁止）。
- `website/articles/index.json` の記事エントリへ `figures: [{name, hash, ext, size, contentType}]` を宣言します。`hash` はファイルのSHA-256で、`npm run check` が実ファイルと生成HTML内の配信URL `/figure-assets/<hash>.<ext>` を照合します。
- 配信はR2の `assets/<hash>.<ext>` から `GET /figure-assets/<hash>.<ext>` で行い、immutableキャッシュです。SVGは直接開いてもスクリプトが動かないよう `Content-Security-Policy: default-src 'none'; sandbox` を付けます。
- 画像の出典・権利を確認し、キャプションか出典一覧に明記します。`alt` は画像の内容を具体的に書きます。

### 翻訳とPublisherの扱い

- 翻訳templateにも同じ図を入れ、ラベル・タイトル・キャプションを翻訳します。数値と `id`・`type`・`src` は変えません。画像アセットは言語共通で1つだけ配信します。
- Android Publisherの生成（`scripts/android-publisher-runner.mjs`）は画像以外の図タイプを描画できます。画像図はアセットファイルを運べないため現行Android Publisherでは失敗し、「記事更新」フロー（直接反映）で扱います。macOS Publisherも図仕様に未対応のため、図入り原稿はPublisherへ貼らず記事更新フローで公開します。Publisher対応時は仕様検証と翻訳時のJSON保持を実装してから解禁します。


### 6.2 LaTeX数式

本文の数式はLaTeX表記で書けます。生成時にTemml（`scripts/math.mjs`）がMathMLへ変換して静的HTMLに埋め込むため、実行時JavaScript・Webフォント・外部CDNは不要で、JavaScript無効でも表示されます。

- インライン数式: `$S \leftarrow S + \phi(k) v^{\top}$` のように `$...$` で囲みます（同じ行内、$の直内側に空白を入れない）。
- ディスプレイ数式: `$$...$$` を独立したブロックとして書きます。複数行と `\begin{aligned}...\end{aligned}` に対応します。スマホ幅では横スクロールし、はみ出しません。
- 金額のドル記号は `\$` とエスケープします。`$5 and $10` のように数字で始まるものは金額とみなして数式化しません（`$2^3$` のように演算子を含むものは数式になります）。コードスパン・コードブロック内の `$` は変換しません。
- 不正なLaTeXは `npm run check` の検証（`scripts/validate-articles.mjs`）と生成の両方でエラーになり、公開されません。
- `shelf-diagram` の `formula` / `readout` でも `$...$` が使えます。それ以外の図ラベルはプレーンテキストです。
- 翻訳templateでも数式はそのまま（言語共通）入れます。

### 6.3 SNS共有用メタデータ（OGP / Twitter Card）

記事がSNS（X、LINE、Facebook等）で共有されたときのカード表示は、生成HTMLの `<head>` に静的に埋め込みます。クローラーはJavaScriptを実行しないため、言語切替時の動的更新（reader.jsが `og:title` / `og:description` / `og:locale` を表示言語に合わせる）とは別に、日本語の正本メタを必ず静的に入れます。

必須メタ（`scripts/validate-articles.mjs` が完全性を検証し、欠落・不一致は公開前にエラー）:

- `description`（front matterの `description`。全角70〜120字程度で、SNS表示にも使える要約にする）
- canonical（`https://kizi.pages.dev/articles/<ID>`）
- `og:type=article`、`og:site_name=kizi`、`og:locale=ja_JP`、`og:locale:alternate`（en_US / pt_BR / de_DE / zh_CN / ar_AR）
- `og:title`（記事タイトル）、`og:description`（description）、`og:url`（canonicalと同一）
- `og:image`（配信オリジンの絶対URL）、`og:image:type`、`og:image:width`、`og:image:height`、`og:image:alt`
- `article:published_time`、`article:modified_time`、`article:author`、`article:section`（主ジャンル名）、`article:tag`（front matterの `tags`。無い場合はジャンル名）
- `twitter:card=summary_large_image`、`twitter:title`、`twitter:description`、`twitter:image`（og:imageと同一）、`twitter:image:alt`

OG画像の方式:

- 記事専用OG画像は `website/assets/images/og/<記事ID>.jpg`（1200×630 JPEG）に置き、`og:image` は `https://kizi.pages.dev/assets/images/og/<記事ID>.jpg` とします。3リポジトリ（kizi / kizi-kougaku / kizi-other）に同じファイルを置きます。
- 元画像は、記事の代表図（`kizi-figure` の `image`）があればそれを、無ければジャンル共通画像プールのトップ画像を使います。図の場合は全体が切れないよう白背景に収め、写真の場合は中央クロップで1200×630にします。JPEGにするのはLINE等のクローラーがWebPを扱えない場合があるためです。
- 記事専用OG画像を用意していない記事は、ジャンル共通画像（WebP 1672×941）またはサイト共通の `og-default.jpg`（1200×630）を `og:image` にし、`og:image:type` / `width` / `height` を実画像に合わせます。
- `og:image:alt` は画像の内容を一文で書きます（代表図の `alt` を短くしたものでよい）。
- JSON-LD（NewsArticle）の `image` も `og:image` と同じURLにします。

記事末尾の共有リンクはX / LINE / Facebook / メール / リンクコピー（対応端末ではWeb Share）です。共有URLはcanonicalを使います。

## 7. 投稿アプリが生成・更新するもの

投稿アプリはMarkdownを読み、公開時に次を同じ処理で更新します。

1. front matterと本文構造を検証する。
2. Publisher画面で選択された `categories` によって配信先を1つに決める。
3. `website/articles/<ID>.html` を生成する。
4. `website/articles/index.json` を更新する。
5. 記事版のトップページ、RSS、サイトマップと、記事HTML内のcanonical、OGP、JSON-LDを更新する。
6. リンク、翻訳、トップ画像プール、1記事1ファイルを検証する。
7. 対象記事リポジトリの`main`へ1コミットで反映する。
8. GitHub Actionsが変更された記事HTMLと版カタログをR2へ同期し、`kizi.pages.dev`の公開URLを有効化する。

### 多言語メタデータの生成契約

現行Markdown schemaVersion 2は変更しません。macOS Publisher v0.4.0とAndroid Publisher v0.3.0は、本文翻訳に加えて`title`、`subtitle`、`description`を`en`、`pt`、`de`、`zh-CN`、`ar`へ翻訳し、`website/articles/index.json`の各記事へ次の生成フィールドを追加します。

```json
{
  "translations": {
    "en": {
      "title": "Translated title",
      "subtitle": "Translated subtitle",
      "description": "Translated description"
    }
  }
}
```

`translations`を生成する場合は5言語をすべて揃え、各言語に`title`、`subtitle`、`description`だけを入れます。移行中はフィールド欠落を許容し、kiziは記事メタデータだけ日本語へフォールバックします。サイト共通UIは常に選択言語で表示し、日本語へフォールバックさせません。両Publisherはpreviewとcommit前検証で5言語の完全性、および同じ記事HTML内の本文翻訳との言語一致を確認します。

配信先は次の通りです。

- `categories` に `engineering` を含む: 正本は`oriyu90/kizi-kougaku`
- `categories` に `engineering` を含まない: 正本は`oriyu90/kizi-other`
- どちらも読者向け公開URLは`https://kizi.pages.dev/articles/<ID>`

## 8. 公開前チェック

- ファイル名、`id`、日付、`order` は一致しているか。
- `categories` と `heroPool` は許可値か。
- 要点は本文の答えを3〜5項目で要約しているか。
- 結論と出典があるか。
- 図は `kizi-figure` 記法か。画像アセットの宣言（hash・size）と実ファイル、生成HTMLの配信URLが一致するか。`alt` とキャプションがあるか。raw HTML、架空の出典がないか。
- 工学／非工学の両方へ重複していないか。
- `npm run check` が成功するか。

## 9. 表示標準（文字サイズ・スマホUI）

- 記事本文の標準文字サイズ（閲覧設定100%の基準）は、スマホ幅で約15px、デスクトップ1280px幅で約15.6pxとする。実装は `website/assets/reader.js` の `articleBase = Math.min(16, Math.max(15, 14.6 + innerWidth * .0008))`。CSSのフォールバックは `--article-scale: 15px`。読者の閲覧設定（本文の文字サイズ倍率）はこの標準に対する相対倍率として維持する。
- 記事タイトル・副題・表・図の文字も本文標準に合わせて調整済み。見出しは本文に対する相対サイズ（em）で追随する。
- 図アニメーションは動的にする: `slider-bars` は離散段階ではなく連続スライダーで、値と数値表示が補間されて滑らかに追随する。`pair-toggle` の枠は500ms、`bars` の棒は300msのイージング（cubic-bezier(.4,0,.2,1)）で動く。登場アニメーション（棒の伸長、棚・層の出現、画像フェード）は図が画面に入ってから再生し、読み込み直後に画面外で終わらせない。`prefers-reduced-motion` では停止する。
- スマホUIでは表・アニメーション（`kizi-figure` のスライダー／トグル等）・写真（画像図）を完全対応とする。具体的には、横はみ出しなし（320px幅まで）、表とコードブロックは横スクロール＋先頭列固定（表）、操作部品は48px以上のタップ領域、画像はタップで原寸を別タブ表示、`viewport-fit=cover` と safe-area 対応、を標準とする。
- 図ランタイムの不変条件（2026-12-30 事故の教訓）: 言語切替で本文HTMLを差し替えるとき、図ランタイムが加工したDOM（初期化マーク・目盛り・登場待ちクラス付き）を再挿入してはいけない。再挿入されたノードにはイベントリスナーが無く、初期化済みマークがあると再初期化もされず、スライダーの数値が動かず画像が透明のままになる。原文HTMLはランタイム実行前に確保し、初回日本語表示では本文を差し替えず、初期化済み判定は属性ではなく実ノード（WeakSet）で行う。登場アニメーションの非表示状態には必ず安全弁（時間経過で表示）を付ける。スライダーの数値表示はドラッグに即時追随させ、補間アニメーションで遅らせない。
- CSS/JSを変更したら `styles.css?v=` / `reader.js?v=` の版数を全HTMLと生成テンプレートで上げ、スマホに旧版が残らないようにする。
- 図ランタイムの再発防止（2026-12-30 再指摘）: 実ブラウザでは数値が変化しても、ユーザーの端末（旧キャッシュ／Service Worker／アプリ内WebView等）では変化しない事象が再発した。対策として、スライダー数値更新は初期化の成否に依存しない document レベルのイベント委譲（input/change/pointer/touch、capture）でも常に行い、図ごとの初期化失敗が他の図や委譲を止めないよう try/catch で隔離する。Service Worker は JS/CSS をネットワーク優先とし、登録時に updateViaCache:"none" と registration.update() で自己更新し、プリキャッシュは個別保存（allSettled）にして1件の失敗でSW更新が止まらないようにする。版数は styles.css?v=17 / reader.js?v=18 / app.js?v=10。図見出しは color:var(--ink)・14px・800 でコントラストを確保する。
- 図の配置・PC表示（2026-12-30）: 図（`kizi-figure` 全タイプ）・表・コードブロック・数式は本文カラム幅いっぱいに置き、左右余白を揃える（中央寄せ）。スマホで画面端まで広げる場合は負マージンと `max-width:100%` を競合させない（競合すると幅が本文幅のまま左へ寄る）。PC（1181px以上）では目次を本文カラム外側の左ガターへ置き、本文カラム（720〜860px）と記事ヘッダーを画面中央に揃える。1180px以下は本文最大800pxで中央寄せし目次は出さない。CSS版数は styles.css?v=19。
