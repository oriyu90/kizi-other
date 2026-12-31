// kizi scene components: GPT MD (https://gpt-md.vercel.app/) style
// declarative rich-document blocks for articles.
//
// Articles embed a scene as a fenced code block in Markdown:
//
//   ```scene
//   box class="card"
//     strong
//       | "A spatial document"
//   ```
//
// The grammar follows the GPT MD Scene reference (one command per line,
// key="value" attributes parsed as JSON strings, two spaces per nesting
// level, `| "text"` text lines). Arbitrary HTML/script/CSS and external
// references are never accepted: commands, attributes, classes and values
// are allow-listed and validated here, rendered to static HTML (usable
// without JavaScript), and enhanced by the shared runtime in
// website/assets/reader.js. State (data-var / data-text / data-bind-* /
// data-show / data-reset / data-plot="lissajous") is declarative only;
// no expression evaluation.

import { createHash } from "node:crypto";
import { escapeHtml } from "./figure.mjs";

export const SCENES_PER_ARTICLE_MAX = 12;
export const SCENE_SOURCE_MAX_BYTES = 64 * 1024;
const SCENE_NODES_MAX = 500;
const SCENE_DEPTH_MAX = 12;

const VAR_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const ID_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const NUMBER_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?%?$/;
const PLAIN_NUMBER_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

// Command name -> rendered element name. box/inline/canvas/group and the
// hyphenated SVG names are GPT MD aliases.
const COMMANDS = {
  section: "section", article: "article",
  box: "div", div: "div", inline: "span", span: "span",
  p: "p", h1: "h2", h2: "h2", h3: "h3", h4: "h4", h5: "h5", h6: "h6",
  strong: "strong", b: "b", em: "em", i: "i", u: "u", s: "s", small: "small",
  code: "code", pre: "pre",
  blockquote: "blockquote", ul: "ul", ol: "ol", li: "li",
  table: "table", thead: "thead", tbody: "tbody", tr: "tr", th: "th", td: "td",
  hr: "hr", br: "br",
  label: "label", input: "input", output: "output",
  button: "button", select: "select", option: "option", textarea: "textarea",
  details: "details", summary: "summary",
  figure: "figure", figcaption: "figcaption",
  canvas: "svg", svg: "svg", group: "g", g: "g",
  rect: "rect", circle: "circle", ellipse: "ellipse",
  line: "line", polyline: "polyline", polygon: "polygon",
  path: "path", text: "text", tspan: "tspan",
  defs: "defs",
  "linear-gradient": "linearGradient", linearGradient: "linearGradient",
  "radial-gradient": "radialGradient", radialGradient: "radialGradient",
  stop: "stop", pattern: "pattern",
  "clip-path": "clipPath", clipPath: "clipPath", mask: "mask",
  title: "title", desc: "desc"
};
const SVG_COMMANDS = new Set([
  "canvas", "svg", "group", "g", "rect", "circle", "ellipse", "line",
  "polyline", "polygon", "path", "text", "tspan", "defs",
  "linear-gradient", "linearGradient", "radial-gradient", "radialGradient",
  "stop", "pattern", "clip-path", "clipPath", "mask", "title", "desc"
]);
const VOID_COMMANDS = new Set(["input", "hr", "br"]);
const LAYOUT_CLASSES = new Set([
  "card", "panel", "row", "stack", "grid", "grid-2", "grid-3", "tile",
  "muted", "badge", "spacer"
]);
const COMMON_ATTRS = new Set(["class", "id", "title", "role", "aria-label", "aria-hidden"]);
const SVG_ATTRS = new Set([
  "viewBox", "preserveAspectRatio", "x", "y", "x1", "y1", "x2", "y2",
  "cx", "cy", "r", "rx", "ry", "width", "height", "d", "points",
  "transform", "fill", "fill-opacity", "fill-rule", "stroke",
  "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-dashoffset",
  "stroke-linecap", "stroke-linejoin", "opacity", "font-size",
  "font-family", "font-weight", "letter-spacing", "text-anchor",
  "dominant-baseline", "gradientUnits", "gradientTransform", "offset",
  "stop-color", "stop-opacity", "patternUnits", "patternTransform",
  "patternContentUnits", "clipPathUnits", "clip-path", "mask",
  "maskUnits", "maskContentUnits", "fx", "fy", "fr"
]);
const BINDABLE_ATTRS = new Set([
  "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry",
  "width", "height", "opacity", "fill-opacity", "stroke-opacity",
  "stroke-width", "font-size", "offset", "stop-opacity"
]);
const INPUT_ATTRS = new Set(["type", "min", "max", "step", "value", "checked", "placeholder"]);
const INPUT_TYPES = new Set(["range", "number", "checkbox", "text"]);
const STATE_ATTRS = new Set([
  "data-var", "data-text", "data-show", "data-reset",
  "data-plot", "data-frequency", "data-phase", "data-density"
]);

function isPlainText(value, max = 500) {
  return typeof value === "string" && value.length <= max && !/[<>]/.test(value);
}
function isColor(value) {
  return value === "none" || value === "currentColor" || value === "transparent"
    || /^#[0-9a-fA-F]{3,8}$/.test(value)
    || /^[a-zA-Z]{3,24}$/.test(value)
    || /^(rgb|rgba|hsl|hsla)\([\d\s.,%+-]+\)$/.test(value)
    || /^url\(#[A-Za-z][A-Za-z0-9_-]{0,63}\)$/.test(value);
}
function isTransform(value) {
  return /^(\s*(translate|rotate|scale|skewX|skewY|matrix)\([\d\s.,+-]+\)\s*)+$/.test(value);
}
function templateVars(template) {
  const vars = [];
  const pattern = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;
  let match;
  while ((match = pattern.exec(template)) !== null) vars.push(match[1]);
  return vars;
}

// Parse one scene fence body into a node tree. Returns { root, errors }.
// Node: { command, attrs: Map, children: [node | { text }] , line }
export function parseScene(source) {
  const errors = [];
  const root = { command: null, attrs: new Map(), children: [], line: 0 };
  if (Buffer.byteLength(source, "utf8") > SCENE_SOURCE_MAX_BYTES) {
    return { root, errors: [`scene source exceeds ${SCENE_SOURCE_MAX_BYTES} bytes`] };
  }
  const stack = [{ node: root, depth: -1 }];
  let nodeCount = 0;
  const lines = source.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const lineNo = index + 1;
    if (!raw.trim()) continue;
    if (/^\t/.test(raw) || /^ +\t/.test(raw)) {
      errors.push(`scene line ${lineNo}: tab indentation is not allowed`);
      continue;
    }
    const indent = /^ */.exec(raw)[0].length;
    if (indent % 2 !== 0) {
      errors.push(`scene line ${lineNo}: indentation must be a multiple of 2 spaces`);
      continue;
    }
    const depth = indent / 2;
    if (depth > SCENE_DEPTH_MAX) {
      errors.push(`scene line ${lineNo}: nesting too deep (max ${SCENE_DEPTH_MAX})`);
      continue;
    }
    const content = raw.slice(indent);
    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
    const parent = stack[stack.length - 1];
    if (depth > parent.depth + 1) {
      errors.push(`scene line ${lineNo}: indentation jumps more than one level`);
      continue;
    }
    if (parent.node.command && VOID_COMMANDS.has(parent.node.command)) {
      errors.push(`scene line ${lineNo}: ${parent.node.command} cannot have children`);
      continue;
    }
    nodeCount += 1;
    if (nodeCount > SCENE_NODES_MAX) {
      errors.push(`scene has too many nodes (max ${SCENE_NODES_MAX})`);
      break;
    }
    if (content.startsWith("|")) {
      const textPart = content.slice(1).trim();
      try {
        const text = JSON.parse(textPart);
        if (typeof text !== "string") throw new Error("not a string");
        if (text.length > 2000) errors.push(`scene line ${lineNo}: text too long`);
        else parent.node.children.push({ text });
      } catch {
        errors.push(`scene line ${lineNo}: text must be | followed by a JSON string`);
      }
      continue;
    }
    const commandMatch = /^([A-Za-z][A-Za-z0-9-]*)([\s\S]*)$/.exec(content);
    if (!commandMatch) {
      errors.push(`scene line ${lineNo}: cannot parse command`);
      continue;
    }
    const [, command, rest] = commandMatch;
    if (!COMMANDS[command]) {
      errors.push(`scene line ${lineNo}: unknown scene command: ${command}`);
      continue;
    }
    const attrs = new Map();
    let restTrimmed = rest.trim();
    while (restTrimmed) {
      const attrMatch = /^([A-Za-z][A-Za-z0-9-]*)=("(?:[^"\\]|\\.)*")\s*/.exec(restTrimmed);
      if (!attrMatch) {
        errors.push(`scene line ${lineNo}: attributes must be key="value" (JSON string)`);
        break;
      }
      const [, key, rawValue] = attrMatch;
      if (attrs.has(key)) errors.push(`scene line ${lineNo}: duplicate attribute: ${key}`);
      try {
        const value = JSON.parse(rawValue);
        if (typeof value !== "string") throw new Error("not a string");
        attrs.set(key, value);
      } catch {
        errors.push(`scene line ${lineNo}: attribute ${key} value is not a valid JSON string`);
      }
      restTrimmed = restTrimmed.slice(attrMatch[0].length);
    }
    const node = { command, attrs, children: [], line: lineNo };
    parent.node.children.push(node);
    stack.push({ node, depth });
  }
  if (!root.children.length && !errors.length) errors.push("scene is empty");
  return { root, errors };
}

function validateNode(node, context, errors) {
  const { command, attrs } = node;
  const at = `scene line ${node.line} (${command})`;
  const inSvg = context.inSvg || command === "canvas" || command === "svg";
  if (SVG_COMMANDS.has(command) && !inSvg) {
    errors.push(`${at}: SVG command must be inside canvas`);
  }
  if (inSvg && !SVG_COMMANDS.has(command)) {
    errors.push(`${at}: only SVG commands are allowed inside canvas`);
  }
  for (const [key, value] of attrs) {
    if (key.startsWith("data-bind-")) {
      const target = key.slice("data-bind-".length);
      if (!BINDABLE_ATTRS.has(target)) errors.push(`${at}: data-bind-${target} is not a bindable attribute`);
      else if (!/^\{\{\s*[A-Za-z_][A-Za-z0-9_]*\s*\}\}$/.test(value)) errors.push(`${at}: ${key} must be "{{variable}}"`);
      continue;
    }
    const allowed = COMMON_ATTRS.has(key) || STATE_ATTRS.has(key)
      || (SVG_COMMANDS.has(command) && SVG_ATTRS.has(key))
      || (command === "input" && INPUT_ATTRS.has(key))
      || (command === "option" && ["value", "selected"].includes(key))
      || (command === "details" && key === "open")
      || (command === "textarea" && ["placeholder", "rows"].includes(key))
      || ((command === "td" || command === "th") && ["colspan", "rowspan"].includes(key));
    if (!allowed) {
      errors.push(`${at}: attribute not allowed: ${key}`);
      continue;
    }
    if (key === "class") {
      for (const name of value.split(/\s+/).filter(Boolean)) {
        if (!LAYOUT_CLASSES.has(name)) errors.push(`${at}: layout class not allowed: ${name}`);
      }
    }
    if (key === "id") {
      if (!ID_PATTERN.test(value)) errors.push(`${at}: id must be a slug`);
      else if (context.ids.has(value)) errors.push(`${at}: duplicate id: ${value}`);
      else context.ids.add(value);
    }
    if (key === "title" || key === "aria-label" || key === "placeholder") {
      if (!isPlainText(value, 200)) errors.push(`${at}: ${key} must be plain text`);
    }
    if (key === "role" && !/^[a-z-]{2,32}$/.test(value)) errors.push(`${at}: role invalid`);
    if (key === "aria-hidden" && !["true", "false"].includes(value)) errors.push(`${at}: aria-hidden must be true/false`);
    if (SVG_ATTRS.has(key)) {
      if (["fill", "stroke", "stop-color"].includes(key) && !isColor(value)) errors.push(`${at}: ${key} color not allowed: ${value}`);
      if (key === "transform" || key === "gradientTransform" || key === "patternTransform") {
        if (!isTransform(value)) errors.push(`${at}: ${key} transform not allowed`);
      }
      if (key === "d" && !/^[MmLlHhVvCcSsQqTtAaZz0-9\s.,+-]+$/.test(value)) errors.push(`${at}: path d contains disallowed characters`);
      if (key === "points" && !/^[\d\s.,+-]+$/.test(value)) errors.push(`${at}: points must be numbers`);
      if (key === "viewBox") {
        const parts = value.trim().split(/[\s,]+/).map(Number);
        if (parts.length !== 4 || !parts.every(Number.isFinite) || parts[2] <= 0 || parts[3] <= 0) {
          errors.push(`${at}: viewBox must be "x y width height" with positive size`);
        }
      }
      if (["clip-path", "mask"].includes(key) && !/^url\(#[A-Za-z][A-Za-z0-9_-]{0,63}\)$/.test(value)) {
        errors.push(`${at}: ${key} must reference a local id: url(#id)`);
      }
      if (["x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "width", "height",
        "stroke-width", "stroke-dashoffset", "opacity", "fill-opacity", "stroke-opacity",
        "font-size", "letter-spacing", "offset", "stop-opacity", "fx", "fy", "fr"].includes(key)
        && !NUMBER_PATTERN.test(value)) {
        errors.push(`${at}: ${key} must be a number`);
      }
      if (key === "font-family" && !/^[\w\s,'"-]+$/.test(value)) errors.push(`${at}: font-family invalid`);
      if (["preserveAspectRatio", "fill-rule", "stroke-linecap", "stroke-linejoin",
        "text-anchor", "dominant-baseline", "gradientUnits", "patternUnits",
        "patternContentUnits", "clipPathUnits", "maskUnits", "maskContentUnits",
        "font-weight", "stroke-dasharray"].includes(key)
        && !/^[\w\s.,%+-]+$/.test(value)) {
        errors.push(`${at}: ${key} value not allowed`);
      }
    }
  }
  if (command === "canvas" || command === "svg") {
    if (!attrs.has("viewBox")) errors.push(`${at}: canvas requires viewBox`);
  }
  if (command === "input" || command === "select" || command === "textarea") {
    const type = command === "input" ? (attrs.get("type") || "text") : command;
    if (command === "input" && !INPUT_TYPES.has(type)) errors.push(`${at}: input type not allowed: ${type}`);
    for (const key of ["min", "max", "step"]) {
      if (attrs.has(key) && !PLAIN_NUMBER_PATTERN.test(attrs.get(key))) errors.push(`${at}: ${key} must be a number`);
    }
    if (attrs.has("value") && (type === "range" || type === "number")
      && !PLAIN_NUMBER_PATTERN.test(attrs.get("value"))) {
      errors.push(`${at}: value must be a number for type=${type}`);
    }
    if (attrs.has("data-var")) {
      const name = attrs.get("data-var");
      if (!VAR_PATTERN.test(name)) errors.push(`${at}: data-var name invalid`);
      else {
        const kind = type === "range" || type === "number" ? "number"
          : type === "checkbox" ? "boolean" : "string";
        const existing = context.vars.get(name);
        if (existing && existing !== kind) {
          errors.push(`${at}: variable ${name} declared with conflicting types (${existing} / ${kind})`);
        } else if (!existing) {
          context.vars.set(name, kind);
          context.initials.set(name, initialValue(node, type));
        }
      }
    }
  }
  if (attrs.has("data-var") && !["input", "select", "textarea"].includes(command)) {
    errors.push(`${at}: data-var is only allowed on input/select/textarea`);
  }
  if (attrs.has("data-text")) {
    const template = attrs.get("data-text");
    if (!isPlainText(template, 500) || !templateVars(template).length) {
      errors.push(`${at}: data-text must be plain text containing {{variable}}`);
    }
    if (node.children.length) errors.push(`${at}: data-text replaces content; do not add children`);
  }
  if (attrs.has("data-show") && !/^!?[A-Za-z_][A-Za-z0-9_]*$/.test(attrs.get("data-show"))) {
    errors.push(`${at}: data-show must be a variable name or !variable`);
  }
  if (attrs.has("data-reset") && command !== "button") {
    errors.push(`${at}: data-reset is only allowed on button`);
  }
  if (attrs.has("data-plot")) {
    if (attrs.get("data-plot") !== "lissajous") errors.push(`${at}: data-plot only supports lissajous`);
    if (command !== "group" && command !== "g") errors.push(`${at}: data-plot is only allowed on group`);
    for (const key of ["data-frequency", "data-phase", "data-density"]) {
      if (!VAR_PATTERN.test(attrs.get(key) || "")) errors.push(`${at}: ${key} must name a variable`);
    }
    if (node.children.length) errors.push(`${at}: data-plot group must not have children`);
  }
  for (const child of node.children) {
    if (child.command) validateNode(child, { ...context, inSvg }, errors);
  }
}

function initialValue(node, type) {
  const attrs = node.attrs;
  if (type === "checkbox") return attrs.has("checked");
  if (type === "range" || type === "number") {
    const value = Number(attrs.get("value"));
    return Number.isFinite(value) ? value : 0;
  }
  if (node.command === "select") {
    const options = node.children.filter((child) => child.command === "option");
    const chosen = options.find((option) => option.attrs.has("selected")) || options[0];
    if (!chosen) return "";
    if (chosen.attrs.has("value")) return chosen.attrs.get("value");
    return chosen.children.filter((child) => child.text !== undefined).map((child) => child.text).join("");
  }
  if (node.command === "textarea") {
    return node.children.filter((child) => child.text !== undefined).map((child) => child.text).join("");
  }
  return attrs.get("value") || "";
}

// Validate a parsed scene. Returns { errors, vars, initials }.
export function validateScene(root) {
  const errors = [];
  const context = { inSvg: false, ids: new Set(), vars: new Map(), initials: new Map() };
  for (const child of root.children) {
    if (child.command) validateNode(child, context, errors);
    else errors.push("scene: text lines must be inside an element");
  }
  return { errors, vars: context.vars, initials: context.initials };
}

function formatStateValue(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}
function interpolate(template, initials) {
  return template.replace(/\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g,
    (_, name) => formatStateValue(initials.get(name)));
}
function lissajousPoints(frequency, phaseDegrees, density, viewBox) {
  const [vx, vy, vw, vh] = viewBox;
  const cx = vx + vw / 2;
  const cy = vy + vh / 2;
  const ax = vw * 0.42;
  const ay = vh * 0.42;
  const f = Math.min(20, Math.max(1, frequency || 3));
  const phase = ((phaseDegrees || 0) * Math.PI) / 180;
  const steps = Math.round(Math.min(60, Math.max(1, density || 12))) * 12;
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    const x = cx + ax * Math.sin(f * t + phase);
    const y = cy + ay * Math.sin(t);
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return points.join(" ");
}

function renderNode(node, env) {
  const element = COMMANDS[node.command];
  const attrs = [];
  const classes = [];
  if (node.attrs.has("class")) {
    for (const name of node.attrs.get("class").split(/\s+/).filter(Boolean)) {
      classes.push(`kizi-scene-${name}`);
    }
  }
  if (classes.length) attrs.push(`class="${escapeHtml(classes.join(" "))}"`);
  let hidden = false;
  if (node.attrs.has("data-show")) {
    const spec = node.attrs.get("data-show");
    const negated = spec.startsWith("!");
    const value = env.initials.get(negated ? spec.slice(1) : spec);
    hidden = negated ? Boolean(value) : !value;
  }
  for (const [key, value] of node.attrs) {
    if (key === "class") continue;
    if (key === "id") {
      attrs.push(`id="${escapeHtml(env.idPrefix + value)}"`);
      continue;
    }
    if (key.startsWith("data-bind-")) {
      const target = key.slice("data-bind-".length);
      attrs.push(`${target}="${escapeHtml(interpolate(value, env.initials))}"`);
      attrs.push(`${key}="${escapeHtml(value)}"`);
      continue;
    }
    if (["fill", "stroke", "clip-path", "mask"].includes(key)) {
      const rewritten = value.replace(/^url\(#([A-Za-z][A-Za-z0-9_-]*)\)$/,
        (_, id) => `url(#${env.idPrefix}${id})`);
      attrs.push(`${key}="${escapeHtml(rewritten)}"`);
      continue;
    }
    if (key === "checked" || key === "selected" || key === "open") {
      attrs.push(key);
      continue;
    }
    attrs.push(`${key}="${escapeHtml(value)}"`);
  }
  if (node.command === "button" && !node.attrs.has("type")) attrs.push('type="button"');
  if (hidden) attrs.push("hidden");
  const attrText = attrs.length ? ` ${attrs.join(" ")}` : "";
  if (VOID_COMMANDS.has(node.command)) return `<${element}${attrText}>`;
  let inner = "";
  if (node.attrs.has("data-text")) {
    inner = escapeHtml(interpolate(node.attrs.get("data-text"), env.initials));
  } else if (node.attrs.get("data-plot") === "lissajous") {
    const viewBox = env.viewBox || [0, 0, 320, 240];
    const points = lissajousPoints(
      Number(env.initials.get(node.attrs.get("data-frequency"))),
      Number(env.initials.get(node.attrs.get("data-phase"))),
      Number(env.initials.get(node.attrs.get("data-density"))),
      viewBox
    );
    inner = `<polyline class="kizi-scene-plot-line" points="${points}" fill="none"></polyline>`;
  } else {
    const childEnv = (node.command === "canvas" || node.command === "svg")
      ? { ...env, viewBox: node.attrs.get("viewBox").trim().split(/[\s,]+/).map(Number) }
      : env;
    inner = node.children.map((child) => (child.command
      ? renderNode(child, childEnv)
      : escapeHtml(child.text))).join("");
  }
  return `<${element}${attrText}>${inner}</${element}>`;
}

// Render one scene fence body to static HTML. Throws on invalid input.
export function renderScene(source) {
  const { root, errors: parseErrors } = parseScene(source);
  const { errors: validateErrors, initials } = validateScene(root);
  const errors = [...parseErrors, ...validateErrors];
  if (errors.length) throw new Error(`invalid scene: ${errors.join("; ")}`);
  // Prefix SVG ids so scenes (and language templates) never collide.
  const idPrefix = `ks-${createHash("sha256").update(source).digest("hex").slice(0, 8)}-`;
  const inner = root.children.map((child) => renderNode(child, { initials, idPrefix, viewBox: null })).join("");
  return `<div class="kizi-scene" data-kizi-scene>${inner}</div>`;
}

// Extract scene fences from a Markdown body and validate them together
// (per-article limits and cross-scene variable type consistency).
export function extractScenes(body) {
  const scenes = [];
  const errors = [];
  const pattern = /^(`{3,})scene[ \t]*\n([\s\S]*?)^(`{3,})[ \t]*$/gm;
  let match;
  const articleVars = new Map();
  while ((match = pattern.exec(body)) !== null) {
    if (match[3].length < match[1].length) {
      errors.push("scene fence is not closed with at least as many backticks as it opened with");
      continue;
    }
    const source = match[2];
    scenes.push(source);
    const { root, errors: parseErrors } = parseScene(source);
    const { errors: validateErrors, vars } = validateScene(root);
    for (const error of [...parseErrors, ...validateErrors]) errors.push(error);
    for (const [name, kind] of vars) {
      const existing = articleVars.get(name);
      if (existing && existing !== kind) {
        errors.push(`scene variable ${name} declared with conflicting types across scenes (${existing} / ${kind})`);
      } else {
        articleVars.set(name, kind);
      }
    }
  }
  if (scenes.length > SCENES_PER_ARTICLE_MAX) {
    errors.push(`too many scenes (max ${SCENES_PER_ARTICLE_MAX})`);
  }
  return { scenes, errors };
}
