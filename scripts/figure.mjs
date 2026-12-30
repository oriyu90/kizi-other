// kizi figure components: declarative, validated figure specs for articles.
//
// Articles embed figures as a fenced code block in Markdown:
//
//   ```kizi-figure
//   {"type":"bars","id":"...","title":"...","caption":"...", ...}
//   ```
//
// Arbitrary HTML/script is never accepted. Each type has a fixed schema,
// is rendered to static HTML here (usable without JavaScript), and is
// enhanced by the shared runtime in website/assets/reader.js.
// Image figures reference a file in content/articles/<article-id>.assets/
// and are delivered from R2 under /figure-assets/<sha256>.<ext>.

import { renderMath } from "./math.mjs";

export const FIGURE_TYPES = new Set([
  "image",
  "bars",
  "slider-bars",
  "pair-toggle",
  "shelf-diagram",
  "layers"
]);

export const FIGURE_ASSET_EXTENSIONS = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  svg: "image/svg+xml"
};
export const FIGURE_ASSET_MAX_BYTES = 1024 * 1024;
export const FIGURE_ASSETS_TOTAL_MAX_BYTES = 3 * 1024 * 1024;
export const FIGURES_PER_ARTICLE_MAX = 12;

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ASSET_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*\.(webp|png|jpg|jpeg|svg)$/;

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isText(value, max = 300) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[<>]/.test(value);
}
function isNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

// Returns a list of error strings (empty when valid).
export function validateFigureSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) return ["figure spec must be a JSON object"];
  if (!FIGURE_TYPES.has(spec.type)) errors.push(`unknown figure type: ${spec.type}`);
  if (!ID_PATTERN.test(spec.id || "")) errors.push("figure id must be lowercase slug");
  if (!isText(spec.title, 160)) errors.push("figure title is required (plain text)");
  if (!isText(spec.caption, 400)) errors.push("figure caption is required (plain text)");

  if (spec.type === "image") {
    if (!ASSET_NAME_PATTERN.test(spec.src || "")) errors.push("image src must be an asset file name (webp/png/jpg/jpeg/svg)");
    if (!isText(spec.alt, 300)) errors.push("image alt text is required");
    if (spec.width !== undefined && (!Number.isInteger(spec.width) || spec.width < 1 || spec.width > 4000)) errors.push("image width invalid");
    if (spec.height !== undefined && (!Number.isInteger(spec.height) || spec.height < 1 || spec.height > 4000)) errors.push("image height invalid");
  }
  if (spec.type === "bars") {
    if (!Array.isArray(spec.items) || spec.items.length < 2 || spec.items.length > 12) errors.push("bars items must be 2-12 entries");
    else for (const item of spec.items) {
      if (!isText(item?.label, 80) || !isNumber(item?.value) || item.value < 0) errors.push("bars item needs label and non-negative value");
      if (item?.display !== undefined && !isText(item.display, 40)) errors.push("bars display must be plain text");
    }
    if (spec.unit !== undefined && !isText(spec.unit, 40)) errors.push("bars unit must be plain text");
    if (spec.max !== undefined && (!isNumber(spec.max) || spec.max <= 0)) errors.push("bars max must be positive");
    if (spec.highlight !== undefined && (!Number.isInteger(spec.highlight) || spec.highlight < 0)) errors.push("bars highlight invalid");
  }
  if (spec.type === "slider-bars") {
    if (!Array.isArray(spec.points) || spec.points.length < 2 || spec.points.length > 16 || !spec.points.every(isNumber)) errors.push("slider-bars points must be 2-16 numbers");
    if (!Array.isArray(spec.series) || spec.series.length < 1 || spec.series.length > 5) errors.push("slider-bars series must be 1-5 entries");
    else for (const series of spec.series) {
      if (!isText(series?.label, 80)) errors.push("slider-bars series label required");
      if (!Array.isArray(series?.values) || series.values.length !== (spec.points || []).length || !series.values.every((v) => isNumber(v) && v > 0)) errors.push("slider-bars series values must match points and be positive");
    }
    if (spec.scale !== undefined && !["log", "linear"].includes(spec.scale)) errors.push("slider-bars scale must be log or linear");
    if (spec.unit !== undefined && !isText(spec.unit, 40)) errors.push("slider-bars unit must be plain text");
    if (spec.pointLabel !== undefined && !isText(spec.pointLabel, 80)) errors.push("slider-bars pointLabel must be plain text");
    if (spec.initial !== undefined && (!Number.isInteger(spec.initial) || spec.initial < 0 || spec.initial >= (spec.points || []).length)) errors.push("slider-bars initial out of range");
  }
  if (spec.type === "pair-toggle") {
    if (!Array.isArray(spec.slots) || spec.slots.length < 2 || spec.slots.length > 6) errors.push("pair-toggle slots must be 2-6 entries");
    else for (const slot of spec.slots) {
      if (!isText(slot?.label, 40)) errors.push("pair-toggle slot label required");
      if (slot?.sub !== undefined && !isText(slot.sub, 80)) errors.push("pair-toggle slot sub must be plain text");
    }
    if (!Array.isArray(spec.states) || spec.states.length < 2 || spec.states.length > 4) errors.push("pair-toggle states must be 2-4 entries");
    else for (const state of spec.states) {
      if (!isText(state?.label, 80)) errors.push("pair-toggle state label required");
      if (!Array.isArray(state?.pair) || state.pair.length !== 2 || !state.pair.every((i) => Number.isInteger(i) && i >= 0 && i < (spec.slots || []).length) || state.pair[0] > state.pair[1]) errors.push("pair-toggle pair must be two slot indexes in ascending order");
      if (state?.note !== undefined && !isText(state.note, 300)) errors.push("pair-toggle note must be plain text");
    }
  }
  if (spec.type === "shelf-diagram") {
    for (const side of ["left", "right"]) {
      const panel = spec[side];
      if (!panel || !isText(panel.label, 80)) errors.push(`shelf-diagram ${side}.label required`);
      if (panel?.note !== undefined && !isText(panel.note, 200)) errors.push(`shelf-diagram ${side}.note must be plain text`);
    }
    if (!Array.isArray(spec.left?.items) || spec.left.items.length < 1 || spec.left.items.length > 8 || !spec.left.items.every((item) => isText(item, 40))) errors.push("shelf-diagram left.items must be 1-8 plain texts");
    if (!isText(spec.right?.formula, 120)) errors.push("shelf-diagram right.formula required");
    if (spec.right?.readout !== undefined && !isText(spec.right.readout, 120)) errors.push("shelf-diagram right.readout must be plain text");
  }
  if (spec.type === "layers") {
    if (!Number.isInteger(spec.total) || spec.total < 2 || spec.total > 64) errors.push("layers total must be 2-64");
    if (!Number.isInteger(spec.every) || spec.every < 2 || spec.every > (spec.total || 0)) errors.push("layers every invalid");
    if (!isText(spec.fullLabel, 80) || !isText(spec.linearLabel, 80)) errors.push("layers labels required");
  }
  return errors;
}

// Extract kizi-figure fences from a Markdown body.
// Returns { figures: [spec...], errors: [...] } and the body with fences
// replaced by placeholders when `placeholder` is provided.
export function extractFigures(body) {
  const figures = [];
  const errors = [];
  const pattern = /^```kizi-figure[ \t]*\n([\s\S]*?)^```[ \t]*$/gm;
  let match;
  while ((match = pattern.exec(body)) !== null) {
    try {
      const spec = JSON.parse(match[1]);
      figures.push(spec);
      for (const error of validateFigureSpec(spec)) errors.push(`figure ${spec?.id || "?"}: ${error}`);
    } catch {
      errors.push("kizi-figure block is not valid JSON");
    }
  }
  const ids = figures.map((figure) => figure.id);
  if (new Set(ids).size !== ids.length) errors.push("figure ids must be unique per article");
  if (figures.length > FIGURES_PER_ARTICLE_MAX) errors.push(`too many figures (max ${FIGURES_PER_ARTICLE_MAX})`);
  return { figures, errors };
}

function formatNumber(value) {
  return Number.isInteger(value) ? value.toLocaleString("en-US") : String(value);
}

function barPercent(value, max, scale) {
  if (scale === "log") {
    const min = Math.log10(Math.max(1, max / 100000));
    const pct = ((Math.log10(Math.max(value, 1)) - min) / (Math.log10(max) - min)) * 100;
    return Math.max(2, Math.min(100, pct));
  }
  return Math.max(2, Math.min(100, (value / max) * 100));
}

function figureShell(spec, inner) {
  return `<figure class="kizi-figure kizi-figure-${escapeHtml(spec.type)}" data-kizi-figure="${escapeHtml(spec.type)}" data-figure-id="${escapeHtml(spec.id)}"><figcaption class="kizi-figure-title">${escapeHtml(spec.title)}</figcaption>${inner}<figcaption class="kizi-figure-caption">${escapeHtml(spec.caption)}</figcaption></figure>`;
}

function specScript(spec) {
  const json = JSON.stringify(spec).replaceAll("<", "\\u003c");
  return `<script type="application/json" class="kizi-figure-spec">${json}</script>`;
}


// Shelf formula text may contain $...$ LaTeX, rendered to MathML at build time.
function renderFormulaText(text) {
  return String(text).split(/(\$[^$]+\$)/g).map((part) => {
    if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
      return `<span class="kizi-math" role="math" aria-label="${escapeHtml(part.slice(1, -1))}">${renderMath(part.slice(1, -1), false)}</span>`;
    }
    return escapeHtml(part);
  }).join("");
}

// Render one figure to static HTML. `assetUrl(name)` resolves image assets.
export function renderFigure(spec, assetUrl) {
  const errors = validateFigureSpec(spec);
  if (errors.length) throw new Error(`invalid figure ${spec?.id}: ${errors.join("; ")}`);

  if (spec.type === "image") {
    const url = assetUrl ? assetUrl(spec.src) : null;
    if (!url) throw new Error(`figure ${spec.id}: asset not resolved: ${spec.src}`);
    const size = spec.width && spec.height ? ` width="${spec.width}" height="${spec.height}"` : "";
    return figureShell(spec, `<img class="kizi-figure-image" src="${escapeHtml(url)}" alt="${escapeHtml(spec.alt)}"${size} loading="lazy" decoding="async">`);
  }

  if (spec.type === "bars") {
    const max = spec.max || Math.max(...spec.items.map((item) => item.value));
    const rows = spec.items.map((item, index) => {
      const display = item.display || `${formatNumber(item.value)}${spec.unit ? ` ${spec.unit}` : ""}`;
      const cls = spec.highlight === index ? " kizi-bar-row-highlight" : "";
      return `<div class="kizi-bar-row${cls}"><span class="kizi-bar-label">${escapeHtml(item.label)}</span><span class="kizi-bar-track"><span class="kizi-bar-fill" style="width:${barPercent(item.value, max, "linear").toFixed(1)}%"></span></span><span class="kizi-bar-value">${escapeHtml(display)}</span></div>`;
    }).join("");
    return figureShell(spec, `<div class="kizi-bars" role="img" aria-label="${escapeHtml(spec.title)}">${rows}</div>`);
  }

  if (spec.type === "slider-bars") {
    const initial = spec.initial ?? Math.floor(spec.points.length / 2);
    const scale = spec.scale || "log";
    const max = Math.max(...spec.series.flatMap((series) => series.values));
    const rows = spec.series.map((series, index) => {
      const value = series.values[initial];
      return `<div class="kizi-bar-row" data-series="${index}"><span class="kizi-bar-label">${escapeHtml(series.label)}</span><span class="kizi-bar-track"><span class="kizi-bar-fill" style="width:${barPercent(value, max, scale).toFixed(1)}%"></span></span><span class="kizi-bar-value">${formatNumber(value)}${spec.unit ? ` ${escapeHtml(spec.unit)}` : ""}</span></div>`;
    }).join("");
    const pointText = `${spec.pointLabel ? `${escapeHtml(spec.pointLabel)}: ` : ""}${formatNumber(spec.points[initial])}`;
    const inner = `<div class="kizi-slider-bars"><div class="kizi-slider-head"><output class="kizi-slider-output">${pointText}</output></div><input class="kizi-slider" type="range" min="0" max="${spec.points.length - 1}" step="any" value="${initial}" aria-label="${escapeHtml(spec.pointLabel || spec.title)}"><div class="kizi-slider-ticks" aria-hidden="true">${spec.points.map((point) => `<span>${escapeHtml(point >= 1024 ? `${formatNumber(point / 1024)}k` : formatNumber(point))}</span>`).join("")}</div><div class="kizi-bars">${rows}</div></div>${specScript(spec)}`;
    return figureShell(spec, inner);
  }

  if (spec.type === "pair-toggle") {
    const first = spec.states[0];
    const buttons = spec.states.map((state, index) =>
      `<button type="button" class="kizi-toggle-button" data-state="${index}" aria-pressed="${index === 0 ? "true" : "false"}">${escapeHtml(state.label)}</button>`).join("");
    const slots = spec.slots.map((slot, index) => {
      const inPair = index >= first.pair[0] && index <= first.pair[1];
      return `<div class="kizi-slot${inPair ? " kizi-slot-in-pair" : ""}" data-slot="${index}"><span class="kizi-slot-label">${escapeHtml(slot.label)}</span>${slot.sub ? `<span class="kizi-slot-sub">${escapeHtml(slot.sub)}</span>` : ""}</div>`;
    }).join("");
    const inner = `<div class="kizi-pair-toggle"><div class="kizi-toggle-buttons" role="group" aria-label="${escapeHtml(spec.title)}">${buttons}</div><div class="kizi-slots"><span class="kizi-pair-frame" aria-hidden="true"></span>${slots}</div>${first.note ? `<p class="kizi-figure-note">${escapeHtml(first.note)}</p>` : ""}</div>${specScript(spec)}`;
    return figureShell(spec, inner);
  }

  if (spec.type === "shelf-diagram") {
    const items = spec.left.items.map((item, index) =>
      `<span class="kizi-shelf-item" style="--kizi-item-index:${index}">${escapeHtml(item)}</span>`).join("");
    const inner = `<div class="kizi-shelf"><div class="kizi-shelf-panel"><p class="kizi-shelf-label">${escapeHtml(spec.left.label)}</p><div class="kizi-shelf-items">${items}<span class="kizi-shelf-more" aria-hidden="true">…</span></div>${spec.left.note ? `<p class="kizi-figure-note">${escapeHtml(spec.left.note)}</p>` : ""}</div><div class="kizi-shelf-panel"><p class="kizi-shelf-label">${escapeHtml(spec.right.label)}</p><p class="kizi-shelf-formula">${renderFormulaText(spec.right.formula)}</p>${spec.right.readout ? `<p class="kizi-shelf-formula kizi-shelf-readout">${renderFormulaText(spec.right.readout)}</p>` : ""}${spec.right.note ? `<p class="kizi-figure-note">${escapeHtml(spec.right.note)}</p>` : ""}</div></div>`;
    return figureShell(spec, inner);
  }

  if (spec.type === "layers") {
    const rows = [];
    for (let layer = spec.total; layer >= 1; layer -= 1) {
      const full = layer % spec.every === 0;
      rows.push(`<div class="kizi-layer${full ? " kizi-layer-full" : ""}" style="--kizi-item-index:${spec.total - layer}"><span class="kizi-layer-name">L${layer}</span><span class="kizi-layer-kind">${escapeHtml(full ? spec.fullLabel : spec.linearLabel)}</span></div>`);
    }
    return figureShell(spec, `<div class="kizi-layers" role="img" aria-label="${escapeHtml(spec.title)}">${rows.join("")}</div>`);
  }

  throw new Error(`unhandled figure type: ${spec.type}`);
}
