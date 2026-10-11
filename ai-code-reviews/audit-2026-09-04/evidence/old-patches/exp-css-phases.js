import { JSDOM } from "npm:jsdom@25";
import { mulberry32 } from "./harness-gen.js";
const W = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/P0/core-patched";
const cssTree = await import(W + "/vendor/css-tree.js");
const minifier = await import("./css-prof/css-rules-minifier-prof.js");
const rnd = mulberry32(7); const pick = a => a[Math.floor(rnd() * a.length)];
const ELEMENTS = 5000, CLASSES = 40, RULES = 1500;
let html = "<!DOCTYPE html><html><head></head><body>";
for (let i = 0; i < ELEMENTS; i++) { const cls = `c${i % CLASSES} c${(i * 7) % CLASSES}${i % 3 == 0 ? " wide" : ""}`; const style = rnd() < 0.2 ? ` style="color: red; margin: 0 1px"` : ""; html += `<div class="${cls}" id="e${i}"${style}>t<span class="in c${i % 5}">s</span></div>`; }
html += "</body></html>";
const DECLS = ["color: red", "margin: 0 1px", "display: -webkit-box", "color: 12px", "stop-color: red", "--custom: 1px", "width: calc(100% - 10px)", "font: 12px/1.5 Arial, sans-serif", "border: 1px solid red !important", "opacity: 0.5"];
function selector() { const r = rnd(); if (r < 0.4) return `.c${Math.floor(rnd() * CLASSES)}`; if (r < 0.6) return `.c${Math.floor(rnd() * CLASSES)} .in`; if (r < 0.75) return `#e${Math.floor(rnd() * ELEMENTS)}`; if (r < 0.9) return `.nomatch${Math.floor(rnd() * 1000)}`; return `span`; }
let css = ""; for (let i = 0; i < RULES; i++) { const n = 2 + Math.floor(rnd() * 5); const d = []; for (let j = 0; j < n; j++) d.push(pick(DECLS)); css += (rnd() < 0.1 ? `@media (max-width: 600px) { ${selector()} { ${d.join(";")} } }\n` : rnd() < 0.1 ? `@layer base { ${selector()} { ${d.join(";")} } }\n` : `${selector()} { ${d.join(";")} }\n`); }
const doc = new JSDOM(html).window.document;
const ast = cssTree.parse(css, { context: "stylesheet", parseCustomProperty: true });
const t = performance.now();
const stats = minifier.process(doc, new Map([[{ element: doc.createElement("style") }, { stylesheet: ast }]]));
const total = performance.now() - t;
const P = minifier.PROF;
console.log(`[phases] total ${total.toFixed(0)} ms | minifyRules(selector matching) ${P.minifyRules.toFixed(0)} | computeCascade ${P.computeCascade.toFixed(0)} = collect ${P.collect.toFixed(0)} + group ${P.group.toFixed(0)} + sort ${P.sort.toFixed(0)} + cascade-set ${P.cascade.toFixed(0)} | removeLosing ${P.removeLosing.toFixed(0)} | elements ${P.elements} items ${P.items} (avg ${(P.items / P.elements).toFixed(0)}/element) compareCalls ${P.compareCalls} | stats ${JSON.stringify(stats)}`);
