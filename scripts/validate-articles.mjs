import { access, readdir, readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { extractFigures, FIGURE_ASSET_EXTENSIONS as FIGURE_ASSET_CONTENT_TYPES, FIGURE_ASSET_MAX_BYTES, FIGURE_ASSETS_TOTAL_MAX_BYTES } from "./figure.mjs";
import { validateMath } from "./math.mjs";
import { extractScenes } from "./scene.mjs";
import path from "node:path";

const root = process.cwd();
const articlesDirectory = path.join(root, "website/articles");
const contentDirectory = path.join(root, "content/articles");
const manifest = JSON.parse(await readFile(path.join(articlesDirectory, "index.json"), "utf8"));
const site = JSON.parse(await readFile(path.join(root, "site.config.json"), "utf8"));
const idPattern = /^(\d{4})\.(\d{1,2})\.(\d{1,2})\.([1-9]\d*)$/;
const allowedCategories = new Set(["culture", "economy", "engineering", "politics", "science"]);
const requiredTranslations = ["en", "pt", "de", "zh-CN", "ar"];
const errors = [];

function parseFrontMatter(markdown, articleId) {
  if (!markdown.startsWith("---\n")) {
    errors.push(`${articleId}: Markdown先頭にfront matterが必要です`);
    return { metadata: {}, body: markdown };
  }
  const end = markdown.indexOf("\n---\n", 4);
  if (end === -1) {
    errors.push(`${articleId}: front matterが閉じられていません`);
    return { metadata: {}, body: markdown };
  }

  const metadata = {};
  let currentArray = null;
  for (const line of markdown.slice(4, end).split("\n")) {
    const item = /^\s{2}-\s+(.+)$/.exec(line);
    if (item && currentArray) {
      metadata[currentArray].push(item[1].replace(/^['"]|['"]$/g, ""));
      continue;
    }
    const field = /^([A-Za-z][A-Za-z0-9]*):(?:\s*(.*))?$/.exec(line);
    if (!field) continue;
    const [, key, raw = ""] = field;
    if (!raw) {
      metadata[key] = [];
      currentArray = key;
      continue;
    }
    currentArray = null;
    const value = raw.replace(/^['"]|['"]$/g, "");
    metadata[key] = /^\d+$/.test(value) ? Number(value) : value;
  }
  return { metadata, body: markdown.slice(end + 5).trimStart() };
}

const entries = await readdir(articlesDirectory, { withFileTypes: true });
const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".html"));
const directories = entries.filter((entry) => entry.isDirectory());
if (directories.length) errors.push(`記事ディレクトリは禁止です: ${directories.map((entry) => entry.name).join(", ")}`);
const contentEntries = await readdir(contentDirectory, { withFileTypes: true });
const markdownFiles = contentEntries.filter((entry) => entry.isFile() && entry.name.endsWith(".md"));
const contentDirectories = contentEntries.filter((entry) => entry.isDirectory());
// Figure assets live in content/articles/<article-id>.assets/ only.
for (const directory of contentDirectories) {
  if (!/^\d{4}\.\d{1,2}\.\d{1,2}\.[1-9]\d*\.assets$/.test(directory.name)) {
    errors.push(`Markdownの記事ディレクトリは禁止です: ${directory.name}`);
  }
}

const seen = new Set();
for (const article of manifest.articles) {
  const match = idPattern.exec(article.id);
  if (!match) {
    errors.push(`記事IDの形式が不正です: ${article.id}`);
    continue;
  }
  const [, year, month, day, order] = match;
  const expectedDate = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  if (article.date !== expectedDate) errors.push(`${article.id}: dateは${expectedDate}である必要があります`);
  if (Number(order) !== article.order) errors.push(`${article.id}: orderは${order}である必要があります`);
  const date = new Date(`${expectedDate}T00:00:00Z`);
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() + 1 !== Number(month) || date.getUTCDate() !== Number(day)) errors.push(`${article.id}: 実在しない日付です`);
  const articleCategories = [article.category, ...(article.secondaryCategories || [])];
  if (!allowedCategories.has(article.category)) errors.push(`${article.id}: 未定義ジャンル ${article.category}`);
  for (const category of article.secondaryCategories || []) if (!allowedCategories.has(category)) errors.push(`${article.id}: 未定義ジャンル ${category}`);
  for (const category of site.articleRouting.requireCategories || []) {
    if (!articleCategories.includes(category)) errors.push(`${article.id}: ${site.edition}版に必要なジャンル ${category} がありません`);
  }
  for (const category of site.articleRouting.excludeCategories || []) {
    if (articleCategories.includes(category)) errors.push(`${article.id}: ${site.edition}版で禁止されたジャンル ${category} を含みます`);
  }
  if (seen.has(article.id)) errors.push(`記事IDが重複しています: ${article.id}`);
  seen.add(article.id);

  if (article.translations !== undefined) {
    const languages = article.translations && typeof article.translations === "object" && !Array.isArray(article.translations)
      ? Object.keys(article.translations)
      : [];
    if (languages.length !== requiredTranslations.length || languages.some((language) => !requiredTranslations.includes(language))) {
      errors.push(`${article.id}: index.jsonの翻訳は ${requiredTranslations.join(", ")} をすべて含めてください`);
    }
    for (const language of requiredTranslations) {
      const translation = article.translations?.[language];
      const fields = translation && typeof translation === "object" && !Array.isArray(translation) ? Object.keys(translation) : [];
      if (fields.length !== 3 || !["title", "subtitle", "description"].every((field) => typeof translation?.[field] === "string" && translation[field].trim())) {
        errors.push(`${article.id}: index.jsonの${language}翻訳にはtitle、subtitle、descriptionが必要です`);
      }
    }
  }

  const articlePath = path.join(articlesDirectory, `${article.id}.html`);
  let articleHtml = "";
  try {
    const html = await readFile(articlePath, "utf8");
    articleHtml = html;
    if (!html.includes(`data-article-slug="${article.id}"`)) errors.push(`${article.id}: HTML内の記事IDが一致しません`);
    if (!html.includes(`${site.deliveryOrigin}/articles/${article.id}`)) errors.push(`${article.id}: canonical URLが統合配信先と一致しません`);
    if (!html.includes("data-favorite-toggle")) errors.push(`${article.id}: お気に入りボタンがありません`);
    if (!html.includes("data-read-later-toggle")) errors.push(`${article.id}: あとで読むボタンがありません`);
    for (const language of requiredTranslations) {
      const marker = `data-article-translation="${language}"`;
      if (html.split(marker).length !== 2) errors.push(`${article.id}: ${language}翻訳は同じHTML内に1つ必要です`);
    }
  } catch {
    errors.push(`${article.id}: 記事ファイルがありません`);
  }

  try {
    const markdown = await readFile(path.join(contentDirectory, `${article.id}.md`), "utf8");
    const { metadata, body } = parseFrontMatter(markdown, article.id);
    const requiredMetadata = ["schemaVersion", "id", "issue", "title", "subtitle", "description", "publishedAt", "updatedAt", "order", "author", "language", "categories", "tags", "readingMinutes", "heroPool", "status"];
    for (const field of requiredMetadata) if (metadata[field] === undefined || metadata[field] === "") errors.push(`${article.id}: Markdownの ${field} が必要です`);
    if (metadata.schemaVersion !== 2) errors.push(`${article.id}: schemaVersionは2である必要があります`);
    if (metadata.id !== article.id) errors.push(`${article.id}: MarkdownのIDが一致しません`);
    if (metadata.publishedAt !== article.date) errors.push(`${article.id}: Markdownの公開日が一致しません`);
    if (metadata.order !== article.order) errors.push(`${article.id}: Markdownのorderが一致しません`);
    if (JSON.stringify(metadata.categories) !== JSON.stringify(articleCategories)) errors.push(`${article.id}: Markdownとindex.jsonのジャンルが一致しません`);
    if (metadata.heroPool !== metadata.categories?.[0]) errors.push(`${article.id}: heroPoolはcategoriesの先頭と一致させてください`);
    if (metadata.status !== "published") errors.push(`${article.id}: カタログ掲載記事のstatusはpublishedである必要があります`);
    if (!body.startsWith("## 要点\n")) errors.push(`${article.id}: 本文は「## 要点」から始めてください`);
    if (!/^## 結論$/m.test(body)) errors.push(`${article.id}: 「## 結論」が必要です`);
    if (!/^## 出典$/m.test(body)) errors.push(`${article.id}: 「## 出典」が必要です`);
    if (/^#\s+/m.test(body)) errors.push(`${article.id}: 本文にH1は使用できません`);
    if (/!\[[^\]]*\]\([^)]+\)/.test(body)) errors.push(`${article.id}: 本文画像はMarkdown画像記法ではなくkizi-figureで指定してください`);
    if (/```mermaid/i.test(body) || /<(?:script|iframe|img)\b/i.test(body)) errors.push(`${article.id}: ブラウザ依存の埋め込みは使用できません`);
    // Declarative figure components (see docs/article-format.md).
    const { figures, errors: figureErrors } = extractFigures(body);
    for (const error of figureErrors) errors.push(`${article.id}: ${error}`);
    for (const error of validateMath(body)) errors.push(`${article.id}: ${error}`);
    // GPT MD style declarative scene blocks (see docs/article-format.md).
    const { scenes, errors: sceneErrors } = extractScenes(body);
    for (const error of sceneErrors) errors.push(`${article.id}: ${error}`);
    if (scenes.length && !articleHtml.includes("data-kizi-scene")) {
      errors.push(`${article.id}: 生成HTMLにsceneがありません`);
    }
    const declaredAssets = new Map((article.figures || []).map((figure) => [figure.name, figure]));
    const imageFigures = figures.filter((figure) => figure.type === "image");
    let assetTotal = 0;
    for (const figure of imageFigures) {
      const declared = declaredAssets.get(figure.src);
      if (!declared) { errors.push(`${article.id}: 図アセット ${figure.src} がindex.jsonのfiguresに宣言されていません`); continue; }
      const ext = figure.src.split(".").pop();
      if (declared.ext !== ext || declared.contentType !== FIGURE_ASSET_CONTENT_TYPES[ext]) errors.push(`${article.id}: 図アセット ${figure.src} の形式宣言が不正です`);
      try {
        const assetPath = path.join(contentDirectory, `${article.id}.assets`, figure.src);
        const bytes = await readFile(assetPath);
        const info = await stat(assetPath);
        assetTotal += info.size;
        if (info.size > FIGURE_ASSET_MAX_BYTES) errors.push(`${article.id}: 図アセット ${figure.src} が1MiBを超えています`);
        if (declared.size !== info.size) errors.push(`${article.id}: 図アセット ${figure.src} のsize宣言が実ファイルと一致しません`);
        const hash = createHash("sha256").update(bytes).digest("hex");
        if (declared.hash !== hash) errors.push(`${article.id}: 図アセット ${figure.src} のhash宣言が実ファイルと一致しません`);
        if (!articleHtml.includes(`/figure-assets/${hash}.${ext}`)) errors.push(`${article.id}: 生成HTMLに図アセット ${figure.src} の配信URLがありません`);
      } catch {
        errors.push(`${article.id}: 図アセットがありません: content/articles/${article.id}.assets/${figure.src}`);
      }
    }
    if (assetTotal > FIGURE_ASSETS_TOTAL_MAX_BYTES) errors.push(`${article.id}: 図アセット合計が3MiBを超えています`);
    for (const name of declaredAssets.keys()) {
      if (!imageFigures.some((figure) => figure.src === name)) errors.push(`${article.id}: index.jsonのfigures ${name} に対応する図が本文にありません`);
    }

    // SNS共有用メタ(OGP / Twitter Card)の完全性。docs/article-format.md 6.3節。
    const metaContent = (pattern) => pattern.exec(articleHtml)?.[1] ?? null;
    const requiredSnsMeta = [
      [/property="og:type" content="([^"]*)"/, "article"],
      [/property="og:site_name" content="([^"]*)"/, "kizi"],
      [/property="og:locale" content="([^"]*)"/, "ja_JP"],
      [/property="og:title" content="([^"]+)"/, null],
      [/property="og:description" content="([^"]+)"/, null],
      [/property="og:url" content="([^"]*)"/, `${site.deliveryOrigin}/articles/${article.id}`],
      [/property="og:image" content="([^"]+)"/, null],
      [/property="og:image:type" content="image\/(jpeg|png|webp)"/, null],
      [/property="og:image:width" content="(\d+)"/, null],
      [/property="og:image:height" content="(\d+)"/, null],
      [/property="og:image:alt" content="([^"]+)"/, null],
      [/property="article:published_time" content="([^"]+)"/, null],
      [/property="article:modified_time" content="([^"]+)"/, null],
      [/property="article:section" content="([^"]+)"/, null],
      [/name="twitter:card" content="([^"]*)"/, "summary_large_image"],
      [/name="twitter:title" content="([^"]+)"/, null],
      [/name="twitter:description" content="([^"]+)"/, null],
      [/name="twitter:image" content="([^"]+)"/, null],
      [/name="twitter:image:alt" content="([^"]+)"/, null],
      [/name="description" content="([^"]+)"/, null],
    ];
    for (const [pattern, expected] of requiredSnsMeta) {
      const value = metaContent(pattern);
      if (!value) errors.push(`${article.id}: SNS共有用メタ ${pattern.source} がありません`);
      else if (expected && value !== expected) errors.push(`${article.id}: SNS共有用メタ ${pattern.source} は ${expected} である必要があります`);
    }
    const ogImage = metaContent(/property="og:image" content="([^"]+)"/);
    if (ogImage) {
      if (!ogImage.startsWith(`${site.deliveryOrigin}/`)) {
        errors.push(`${article.id}: og:imageは配信オリジンの絶対URLにしてください`);
      } else {
        const localPath = path.join(root, "website", ogImage.slice(site.deliveryOrigin.length + 1));
        try { await access(localPath); }
        catch { errors.push(`${article.id}: og:imageの実ファイルがありません: ${ogImage}`); }
      }
      const twitterImage = metaContent(/name="twitter:image" content="([^"]+)"/);
      if (twitterImage && twitterImage !== ogImage) errors.push(`${article.id}: twitter:imageはog:imageと一致させてください`);
    }
    for (const figure of figures) {
      if (!articleHtml.includes(`data-kizi-figure="${figure.type}"`) || !articleHtml.includes(`data-figure-id="${figure.id}"`)) {
        errors.push(`${article.id}: 生成HTMLに図 ${figure.id} (${figure.type}) がありません`);
      }
    }
  } catch {
    errors.push(`${article.id}: Markdown原稿がありません`);
  }
}

for (const file of files) {
  const id = file.name.slice(0, -5);
  if (!seen.has(id)) errors.push(`index.jsonにない記事ファイルです: ${file.name}`);
}

for (const file of markdownFiles) {
  const id = file.name.slice(0, -3);
  if (!seen.has(id)) errors.push(`index.jsonにないMarkdown原稿です: ${file.name}`);
}

for (const category of allowedCategories) {
  const pool = manifest.imagePools[category];
  if (!Array.isArray(pool) || pool.length !== 4) {
    errors.push(`${category}: 画像は4枚ちょうど必要です`);
    continue;
  }
  for (const image of pool) {
    try { await access(path.join(root, "website/assets/images", image)); }
    catch { errors.push(`${category}: 画像がありません: ${image}`); }
  }
}

if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exit(1);
}
console.log(`Validated ${manifest.articles.length} article source/HTML pair and 5 × 4 image assets for ${site.edition}.`);
