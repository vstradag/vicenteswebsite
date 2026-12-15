import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { build } = await import("esbuild");
const out = await build({ entryPoints: ["src/lib/palette.ts"], bundle: true, format: "esm", platform: "node", write: false });
const { PALETTE } = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));

const css = readFileSync("src/index.css", "utf8");
const token = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1]?.toLowerCase();

test("the 3D scene and canvases paint with the same colours as the stylesheets", () => {
  for (const name of ["ink", "slate", "oxblood", "camel", "cream", "paper"]) {
    assert.equal(PALETTE[name], token(name), `--${name}`);
  }
});

test("the page accent is oxblood, on paper", () => {
  assert.match(css, /--accentColor:\s*var\(--oxblood\)/);
  assert.match(css, /--backgroundColor:\s*var\(--paper\)/);
});
