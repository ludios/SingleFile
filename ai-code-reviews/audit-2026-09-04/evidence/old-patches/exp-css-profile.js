// Where does the remaining css-rules-minifier time go after 0004? Accumulate time inside jsdom selector matching (querySelectorAll/matches)
import { JSDOM } from "npm:jsdom@25";
const PATCHED = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/P0/core-patched";
const cssTree = await import(PATCHED + "/vendor/css-tree.js");
const minifier = await import(PATCHED + "/modules/css-rules-minifier.js");
// reuse the generator from harness-css by re-running its top part: simplest is to import it as text? Instead regenerate similarly (smaller)
import { mulberry32 } from "./harness-gen.js";
const rnd = mulberry32(7); const pick = a => a[Math.floor(rnd() * a.length)];
const ELEMENTS = 5000, CLASSES = 40, RULES = 1500;
let html = "<!DOCTYPE html><html><head></head><body>";
for (let i = 0; i < ELEMENTS; i++) { const cls = `c${i % CLASSES} c${(i * 7) % CLASSES}${i % 3 == 0 ? " wide" : ""}`; const style = rnd() < 0.2 ? ` style="color: red; margin: 0 1px"` : ""; html += `<${pick(["div", "p", "span"])} class="${cls}" id="e${i}"${style}>t<span class="in c${i % 5}">s</span></${"div"}>`; }
html += "</body></html>";
const DECLS = ["color: red", "margin: 0 1px", "display: -webkit-box", "color: 12px", "stop-color: red", "--custom: 1px", "width: calc(100% - 10px)", "font: 12px/1.5 Arial, sans-serif", "border: 1px solid red !important", "opacity: 0.5"];
function selector() { const r = rnd(); if (r < 0.4) return `.c${Math.floor(rnd() * CLASSES)}`; if (r < 0.6) return `.c${Math.floor(rnd() * CLASSES)} .in`; if (r < 0.75) return `#e${Math.floor(rnd() * ELEMENTS)}`; if (r < 0.9) return `.nomatch${Math.floor(rnd() * 1000)}`; return `span`; }
let css = ""; for (let i = 0; i < RULES; i++) { const n = 2 + Math.floor(rnd() * 5); const d = []; for (let j = 0; j < n; j++) d.push(pick(DECLS)); css += (rnd() < 0.1 ? `@media (max-width: 600px) { ${selector()} { ${d.join(";")} } }\n` : `${selector()} { ${d.join(";")} }\n`); }
const dom = new JSDOM(html); const doc = dom.window.document; const w = dom.window;
let qsaMs = 0, qsaCalls = 0, matchesMs = 0, matchesCalls = 0;
for (const proto of [w.Document.prototype, w.Element.prototype]) { const o = proto.querySelectorAll; proto.querySelectorAll = function (s) { const t = performance.now(); try { return o.call(this, s); } finally { qsaMs += performance.now() - t; qsaCalls++; } }; }
{ const o = w.Element.prototype.matches; w.Element.prototype.matches = function (s) { const t = performance.now(); try { return o.call(this, s); } finally { matchesMs += performance.now() - t; matchesCalls++; } }; }
const ast = cssTree.parse(css, { context: "stylesheet", parseCustomProperty: true });
const t = performance.now();
const stats = minifier.process(doc, new Map([[{ element: doc.createElement("style") }, { stylesheet: ast }]]));
const total = performance.now() - t;
console.log(`[profile] total ${total.toFixed(0)} ms; jsdom querySelectorAll ${qsaMs.toFixed(0)} ms in ${qsaCalls} calls; matches ${matchesMs.toFixed(0)} ms in ${matchesCalls} calls; JS remainder ${(total - qsaMs - matchesMs).toFixed(0)} ms; stats=${JSON.stringify(stats)}`);
