// Byte-identity + timing harness for css-rules-minifier (original CORE vs patched worktree).
// usage: deno run --allow-read --allow-env --allow-sys harness-css.js --elements 5000 --rules 1500 --impl orig|patched|both
import { JSDOM } from "npm:jsdom@25";
import { mulberry32 } from "./harness-gen.js";

const CORE = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/single-file-core";
const PATCHED = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/P0/core-patched";
const args = Object.fromEntries(Deno.args.map(a => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v === undefined ? true : v]));
const ELEMENTS = Number(args.elements || 5000);
const RULES = Number(args.rules || 1500);
const impl = args.impl || "both";
const rnd = mulberry32(7);
const pick = a => a[Math.floor(rnd() * a.length)];

// ---- document: nested divs/p/span with classes c0..c39 (few classes -> many matches per rule)
const CLASSES = 40;
let html = "<!DOCTYPE html><html><head><title>css</title></head><body>";
const INLINE = ["color: red; margin: 0 1px", "display: -webkit-box; width: 10px", "color: 12px", "--v: 1; padding: var(--v)", "font-weight: bold !important"];
for (let i = 0; i < ELEMENTS; i++) {
	const cls = `c${i % CLASSES} c${(i * 7) % CLASSES}${i % 3 == 0 ? " wide" : ""}`;
	const style = rnd() < 0.2 ? ` style="${pick(INLINE)}"` : "";
	const tag = pick(["div", "p", "span", "section", "a"]);
	html += `<${tag} class="${cls}" id="e${i}"${style}>t${i}<span class="in c${i % 5}">s</span></${tag}>`;
	if (i % 50 == 0) html += "<div class=\"wrap\">";
	if (i % 50 == 49) html += "</div>";
}
html += "</body></html>";

// ---- stylesheets
const DECLS = [
	"color: red", "color: #123456", "margin: 0 1px", "display: -webkit-box", "display: -ms-flexbox", "display: flex", "color: 12px",
	"stop-color: red", "--custom: 1px", "width: calc(100% - 10px)", "background: url(x.png) no-repeat", "font: 12px/1.5 Arial, sans-serif",
	"border: 1px solid red !important", "transform: translate(1px, 2px)", "padding: var(--p, 1px)", "content: \"\\26\"", "color: red\\9",
	"-webkit-line-clamp: 2", "overflow: hidden", "text-overflow: ellipsis", "position: relative", "z-index: 3", "opacity: 0.5",
	"grid-template-columns: repeat(2, 1fr)", "transition: all .3s ease", "color: inherit", "width: 100px", "height: auto", "float: left"
];
function selector() {
	const r = rnd();
	if (r < 0.35) return `.c${Math.floor(rnd() * CLASSES)}`;
	if (r < 0.5) return `.c${Math.floor(rnd() * CLASSES)} .in`;
	if (r < 0.6) return `div.c${Math.floor(rnd() * CLASSES)} > span, p.c${Math.floor(rnd() * CLASSES)}`;
	if (r < 0.7) return `.wrap .c${Math.floor(rnd() * CLASSES)}:not(.wide)`;
	if (r < 0.75) return `#e${Math.floor(rnd() * ELEMENTS)}`;
	if (r < 0.85) return `.nomatch${Math.floor(rnd() * 1000)}`;
	if (r < 0.9) return `span`;
	if (r < 0.95) return `.c${Math.floor(rnd() * CLASSES)}:hover, .c${Math.floor(rnd() * CLASSES)}::before`;
	return `*`;
}
function rule(nested = true) {
	const count = 2 + Math.floor(rnd() * 5);
	const decls = [];
	for (let i = 0; i < count; i++) decls.push(pick(DECLS));
	let body = decls.join("; ") + ";";
	if (nested && rnd() < 0.15) body += ` & .in { ${pick(DECLS)}; ${pick(DECLS)} }`;
	return `${selector()} { ${body} }\n`;
}
function sheet(rules) {
	let css = "@font-face { font-family: F; src: url(f.woff) }\n@keyframes k { from { opacity: 0 } to { opacity: 1 } }\n@layer base, theme;\n";
	for (let i = 0; i < rules; i++) {
		const r = rnd();
		if (r < 0.1) css += `@media (max-width: ${400 + Math.floor(rnd() * 800)}px) { ${rule()} ${rule()} }\n`;
		else if (r < 0.15) css += `@supports (display: grid) { ${rule()} }\n`;
		else if (r < 0.2) css += `@layer ${pick(["base", "theme"])} { ${rule()} }\n`;
		else if (r < 0.23) css += `@media screen { @supports (gap: 1px) { ${rule()} } }\n`;
		else css += rule();
	}
	return css;
}
const CSS1 = sheet(Math.floor(RULES * 0.7));
const CSS2 = sheet(Math.floor(RULES * 0.3));
let declCount = 0; for (const m of (CSS1 + CSS2).matchAll(/;/g)) declCount++;
console.log(`[css] elements=${ELEMENTS} rules~${RULES} declarations~${declCount} cssBytes=${CSS1.length + CSS2.length}`);

async function run(root, label) {
	const cssTree = await import(root + "/vendor/css-tree.js");
	const minifier = await import(root + "/modules/css-rules-minifier.js");
	const doc = new JSDOM(html).window.document;
	const ast1 = cssTree.parse(CSS1, { context: "stylesheet", parseCustomProperty: true });
	const ast2 = cssTree.parse(CSS2, { context: "stylesheet", parseCustomProperty: true });
	const stylesheets = new Map([
		[{ element: doc.createElement("style") }, { stylesheet: ast1, mediaText: undefined, scoped: false }],
		[{ element: doc.createElement("link") }, { stylesheet: ast2, mediaText: "screen", scoped: false }]
	]);
	const t = performance.now();
	const stats = minifier.process(doc, stylesheets);
	const ms = performance.now() - t;
	const out = cssTree.generate(ast1) + "\n/*--*/\n" + cssTree.generate(ast2);
	console.log(`[time] css-rules-minifier ${label}: ${ms.toFixed(0)} ms stats=${JSON.stringify(stats)} outBytes=${out.length}`);
	return { out, stats, ms };
}
function firstDiff(a, b) { const len = Math.min(a.length, b.length); for (let i = 0; i < len; i++) if (a[i] !== b[i]) return i; return a.length === b.length ? -1 : len; }

const results = {};
const order = impl === "both" ? ["orig", "patched", "patched", "orig"] : [impl, impl];
for (const name of order) {
	const r = await run(name === "orig" ? CORE : PATCHED, name);
	(results[name] = results[name] || []).push(r);
}
if (impl === "both") {
	const a = results.orig[0].out, b = results.patched[0].out;
	const i = firstDiff(a, b);
	if (i === -1) console.log(`[identity] css-rules-minifier output: IDENTICAL (${a.length} chars), stats equal=${JSON.stringify(results.orig[0].stats) === JSON.stringify(results.patched[0].stats)}`);
	else console.log(`[identity] css-rules-minifier output: DIFFER at ${i}\n  orig:    ${JSON.stringify(a.slice(Math.max(0, i - 100), i + 100))}\n  patched: ${JSON.stringify(b.slice(Math.max(0, i - 100), i + 100))}`);
	const a2 = results.orig[1].out; console.log(`[determinism] orig run1==run2: ${a === a2}; patched run1==run2: ${b === results.patched[1].out}`);
	console.log(`[time] best-of-2: orig=${Math.min(...results.orig.map(r => r.ms)).toFixed(0)} ms patched=${Math.min(...results.patched.map(r => r.ms)).toFixed(0)} ms`);
}
