// LaTeX math for article bodies (see docs/article-format.md 6.2).
//
// Rendering is build-time only: Temml converts LaTeX to MathML, which is
// embedded as static HTML. No runtime JavaScript, web font, or CDN is
// involved, so formulas stay readable with JS disabled and in RSS readers
// that support MathML. Invalid LaTeX throws and fails validation/build.
//
// Syntax:
//   $...$    inline math (same line, no space just inside the dollars)
//   $$...$$  display math (own block, may span lines)
//   \$       a literal dollar sign (use this for currency amounts)
// An opening "$" immediately followed by a digit is treated as currency
// unless the content contains a backslash, ^, _ or {, so "$5 and $10"
// stays plain text while "$2^3$" is math.
import temml from "temml";

export function renderMath(tex, displayMode) {
  return temml.renderToString(tex, { displayMode: Boolean(displayMode), throwOnError: true });
}

function isCurrencyLike(content) {
  return /^\d/.test(content) && !/[\\^_{}]/.test(content);
}

// Find math spans in a Markdown body, skipping fenced code blocks and
// inline code spans. Returns [{ tex, display, index }].
export function extractMath(body) {
  const spans = [];
  const lines = String(body).split("\n");
  let offset = 0;
  let inFence = false;
  for (const line of lines) {
    if (/^```/.test(line)) { inFence = !inFence; offset += line.length + 1; continue; }
    if (!inFence) scanLine(line, offset, spans);
    offset += line.length + 1;
  }
  return spans;
}

function scanLine(line, offset, spans) {
  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === "`") {
      const end = line.indexOf("`", i + 1);
      i = end === -1 ? line.length : end + 1;
      continue;
    }
    if (ch === "\\" && line[i + 1] === "$") { i += 2; continue; }
    if (ch !== "$") { i += 1; continue; }
    if (line[i + 1] === "$") {
      const end = line.indexOf("$$", i + 2);
      if (end === -1) { i += 2; continue; }
      const tex = line.slice(i + 2, end).trim();
      if (tex) spans.push({ tex, display: true, index: offset + i });
      i = end + 2;
      continue;
    }
    const next = line[i + 1];
    if (!next || next === " " || next === "\t") { i += 1; continue; }
    let end = -1;
    for (let j = i + 1; j < line.length; j += 1) {
      if (line[j] === "\\" && line[j + 1] === "$") { j += 1; continue; }
      if (line[j] === "$") { end = j; break; }
    }
    if (end === -1) { i += 1; continue; }
    const content = line.slice(i + 1, end);
    const after = line[end + 1];
    if (!content || /[ \t]$/.test(content) || (after && /\d/.test(after)) || isCurrencyLike(content)) {
      i = end + 1;
      continue;
    }
    spans.push({ tex: content, display: false, index: offset + i });
    i = end + 1;
  }
}

// Validate every math span in a Markdown body. Returns error strings.
export function validateMath(body) {
  const errors = [];
  // Display math may span multiple lines; check those blocks first.
  const displayPattern = /\$\$([\s\S]+?)\$\$/g;
  let match;
  const withoutDisplay = String(body).replace(displayPattern, (whole, tex) => {
    try { renderMath(tex.trim(), true); }
    catch (error) { errors.push(`数式（$$）が不正です: ${tex.trim().slice(0, 60)} — ${String(error.message || error).split("\n")[0]}`); }
    return whole.replace(/[^\n]/g, " ");
  });
  for (const span of extractMath(withoutDisplay)) {
    try { renderMath(span.tex, span.display); }
    catch (error) { errors.push(`数式が不正です: ${span.tex.slice(0, 60)} — ${String(error.message || error).split("\n")[0]}`); }
  }
  return errors;
}

// markdown-it plugin: $...$ inline, $$...$$ display (block or inline).
export function installMath(markdown) {
  markdown.block.ruler.before("fence", "kizi_math_block", (state, startLine, endLine, silent) => {
    const start = state.bMarks[startLine] + state.tShift[startLine];
    const max = state.eMarks[startLine];
    if (state.src.slice(start, start + 2) !== "$$") return false;
    let nextLine = startLine;
    let found = false;
    let tex = "";
    const firstLine = state.src.slice(start + 2, max);
    if (firstLine.trim().endsWith("$$") && firstLine.trim().length > 2) {
      tex = firstLine.trim().slice(0, -2).trim();
      found = true;
    } else {
      const parts = [firstLine];
      while (nextLine + 1 < endLine) {
        nextLine += 1;
        const lineStart = state.bMarks[nextLine] + state.tShift[nextLine];
        const lineEnd = state.eMarks[nextLine];
        const line = state.src.slice(lineStart, lineEnd);
        if (line.trim().endsWith("$$")) {
          parts.push(line.trim().slice(0, -2));
          found = true;
          break;
        }
        parts.push(line);
      }
      tex = parts.join("\n").trim();
    }
    if (!found || !tex) return false;
    if (!silent) {
      const token = state.push("kizi_math_block", "div", 0);
      token.block = true;
      token.content = tex;
      token.map = [startLine, nextLine + 1];
    }
    state.line = nextLine + 1;
    return true;
  }, { alt: ["paragraph", "reference", "blockquote", "list"] });

  markdown.inline.ruler.before("escape", "kizi_math_inline", (state, silent) => {
    const start = state.pos;
    if (state.src[start] !== "$") return false;
    if (state.src[start + 1] === "$") {
      const end = state.src.indexOf("$$", start + 2);
      if (end === -1 || end === start + 2) return false;
      const tex = state.src.slice(start + 2, end).trim();
      if (!tex || tex.includes("\n\n")) return false;
      if (!silent) {
        const token = state.push("kizi_math_inline", "span", 0);
        token.content = tex;
        token.meta = { display: true };
      }
      state.pos = end + 2;
      return true;
    }
    const next = state.src[start + 1];
    if (!next || next === " " || next === "\t" || next === "\n") return false;
    let end = -1;
    for (let j = start + 1; j < state.posMax; j += 1) {
      const ch = state.src[j];
      if (ch === "\n") break;
      if (ch === "\\" && state.src[j + 1] === "$") { j += 1; continue; }
      if (ch === "$") { end = j; break; }
    }
    if (end === -1) return false;
    const content = state.src.slice(start + 1, end);
    const after = state.src[end + 1];
    if (!content || /[ \t]$/.test(content) || (after && /\d/.test(after)) || isCurrencyLike(content)) return false;
    if (!silent) {
      const token = state.push("kizi_math_inline", "span", 0);
      token.content = content;
      token.meta = { display: false };
    }
    state.pos = end + 1;
    return true;
  });

  markdown.renderer.rules.kizi_math_block = (tokens, idx) =>
    `<div class="kizi-math-display" role="math" aria-label="${escapeAttr(tokens[idx].content)}">${renderMath(tokens[idx].content, true)}</div>\n`;
  markdown.renderer.rules.kizi_math_inline = (tokens, idx) => {
    const display = tokens[idx].meta?.display;
    const html = renderMath(tokens[idx].content, display);
    return display
      ? `<span class="kizi-math-display kizi-math-display-inline" role="math" aria-label="${escapeAttr(tokens[idx].content)}">${html}</span>`
      : `<span class="kizi-math" role="math" aria-label="${escapeAttr(tokens[idx].content)}">${html}</span>`;
  };
  return markdown;
}

function escapeAttr(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
