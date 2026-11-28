#!/usr/bin/env node
// Turns the Vite build in dist/ into a page for publishing as a claude.ai Artifact.
//
//   npm run build && node scripts/artifact-page.mjs
//
// Writes artifact/page.html (the page: title, inlined CSS, root div, module script) and copies
// dist/assets/* beside it. The artifact tool wraps the page in its own <html>/<head>/<body>, so
// the page has none of those; scripts, the worker and the WASM load from the files published
// alongside it with relative URLs. Downloads go through the viewer's `downloads` capability
// (see src/ui/download.ts), which the publish must declare.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dist = "dist";
const out = "artifact";
const html = readFileSync(join(dist, "index.html"), "utf8");
const script = /<script type="module"[^>]*src="\.\/(assets\/[^"]+)"/.exec(html)?.[1];
const css = /<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+)"/.exec(html)?.[1];
if (!script || !css) throw new Error("dist/index.html has no module script or stylesheet; run npm run build first.");

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "assets"), { recursive: true });
cpSync(join(dist, "assets"), join(out, "assets"), { recursive: true });
// A bundled typeface JSON has the replacement character U+FFFD as a glyph key; the artifact
// service refuses a file containing it literally, so escape it (same meaning in a JS string).
for (const f of readdirSync(join(out, "assets")).filter((f) => f.endsWith(".js"))) {
  const file = join(out, "assets", f);
  const text = readFileSync(file, "utf8");
  if (text.includes("\uFFFD")) writeFileSync(file, text.replaceAll("\uFFFD", "\\uFFFD"));
}

const page = `<title>Card Stand</title>
<style>
${readFileSync(join(dist, css), "utf8")}
/* Artifact host: the app is dark by design; fill the frame. */
:root { color-scheme: dark; background: #15171b; }
html, body { height: 100%; }
</style>
<div id="root"></div>
<script type="module" src="${script}"></script>
`;
writeFileSync(join(out, "page.html"), page);
console.log(`wrote ${out}/page.html + ${out}/assets (script ${script}, css ${css})`);
