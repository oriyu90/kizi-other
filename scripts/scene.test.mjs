import assert from "node:assert/strict";
import test from "node:test";
import { extractScenes, renderScene } from "./scene.mjs";

test("renders layout, text and state binding with initial values", () => {
  const html = renderScene([
    'box class="card grid-2"',
    '  box class="tile"',
    '    | "A"',
    'canvas viewBox="0 0 240 100"',
    '  circle cx="120" cy="50" data-bind-r="{{radius}}" fill="#2563eb"',
    "label",
    '  | "Radius"',
    '  input type="range" data-var="radius" min="5" max="48" value="30"',
    "p",
    '  strong data-text="{{radius}}"'
  ].join("\n"));
  assert.match(html, /data-kizi-scene/);
  assert.match(html, /kizi-scene-card kizi-scene-grid-2/);
  assert.match(html, /<circle[^>]*r="30"/);
  assert.match(html, /data-text="\{\{radius\}\}">30</);
});

test("renders gradients with prefixed ids, visibility and lissajous", () => {
  const html = renderScene([
    'canvas viewBox="0 0 320 240"',
    "  defs",
    '    linear-gradient id="ramp"',
    '      stop offset="0%" stop-color="#2563eb"',
    '  rect x="10" y="10" width="100" height="50" fill="url(#ramp)"',
    '  group data-plot="lissajous" data-frequency="f" data-phase="p" data-density="d"',
    'input type="range" data-var="f" min="1" max="20" value="3"',
    'input type="range" data-var="p" min="0" max="360" value="0"',
    'input type="range" data-var="d" min="1" max="60" value="12"',
    'input type="checkbox" data-var="visible" checked=""',
    'box data-show="!visible"',
    '  | "Hidden"'
  ].join("\n"));
  assert.match(html, /id="ks-[0-9a-f]{8}-ramp"/);
  assert.match(html, /fill="url\(#ks-[0-9a-f]{8}-ramp\)"/);
  assert.match(html, /kizi-scene-plot-line/);
  assert.match(html, /data-show="!visible" hidden/);
});

test("rejects arbitrary HTML, script, handlers, external refs and bad grammar", () => {
  for (const source of [
    'script\n  | "alert(1)"',
    'box onclick="alert(1)"',
    'box style="color:red"',
    'canvas viewBox="0 0 10 10"\n  rect fill="url(https://example.com/x)"',
    'box class="evil"',
    "box\n   | \"odd indent\"",
    'input type="range" data-var="n" value="1"\ninput type="checkbox" data-var="n"',
    'p data-text="{{n}}"\n  | "child"'
  ]) {
    assert.throws(() => renderScene(source), /invalid scene/, source);
  }
});

test("extractScenes validates fences and cross-scene variable types", () => {
  const body = [
    "## 要点", "",
    "```scene",
    'input type="range" data-var="n" min="0" max="10" value="4"',
    "```", "",
    "````scene",
    'output data-text="{{n}}"',
    "````"
  ].join("\n");
  const { scenes, errors } = extractScenes(body);
  assert.equal(scenes.length, 2);
  assert.deepEqual(errors, []);
});
