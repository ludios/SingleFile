// Identity + timing harness for core/helper.js preProcessDoc (original CORE vs patched worktree) under jsdom.
// usage: deno run --allow-read --allow-env --allow-sys harness-helper.js --nodes 20000 --order op|po
import { JSDOM, VirtualConsole } from "npm:jsdom@25";
import { generatePage } from "./harness-gen.js";

const CORE = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/single-file-core";
const PATCHED = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/P0/core-patched";
const args = Object.fromEntries(Deno.args.map(a => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v === undefined ? true : v]));
const nodes = Number(args.nodes || 20000);
const order = args.order || "op";
const { html } = generatePage(11, nodes);

const silent = new VirtualConsole(); // swallow "Not implemented: getComputedStyle(elt, pseudoElt)"
function makeDom() { return new JSDOM(html, { virtualConsole: silent, pretendToBeVisual: true, url: "http://example.com/page" }); }
function setup(doc) {
	// shadow roots on .host elements: closest() must not see light-DOM ancestors from inside
	for (const host of doc.querySelectorAll(".host")) {
		const root = host.attachShadow({ mode: "open" });
		root.innerHTML = "<details><summary>s</summary><div style=\"display:none\">x<span>y</span></div></details><div style=\"display:none\"><meta name=\"m\"><span>z</span><link rel=\"x\"></div><p>visible</p>";
	}
	// a nested html/head built through DOM APIs (parser never produces one): closest(\"html > head\") matches it
	const nested = doc.createElement("html");
	nested.innerHTML = "<head><meta name=\"n\"><style>x{}</style><title>nt</title></head><body><p>q<span style=\"display:none\">h</span></p></body>";
	doc.body.appendChild(nested);
	// a head child that is not KEPT (div) and a hidden details ancestor chain
	const hd = doc.createElement("div"); hd.textContent = "div-in-head"; doc.head.appendChild(hd);
	const hidden = doc.createElement("div"); hidden.setAttribute("style", "display:none");
	hidden.innerHTML = "<details><summary>a</summary><p>b</p></details><script>1</script><noscript>n</noscript><template>t</template><meta name=\"q\"><link rel=\"r\"><style>s{}</style><p>gone</p>";
	doc.body.appendChild(hidden);
}
const domA = makeDom(), domB = makeDom();
setup(domA.window.document); setup(domB.window.document);
const elementCount = domA.window.document.getElementsByTagName("*").length;

// globals captured at import time by helper.js / content-hooks-frames.js
const w = domA.window;
Object.assign(globalThis, {
	window: w, document: w.document, Document: w.Document, HTMLElement: w.HTMLElement, SVGElement: w.SVGElement, Element: w.Element, Node: w.Node,
	CustomEvent: w.CustomEvent, MutationObserver: w.MutationObserver, DOMParser: w.DOMParser, FileReader: w.FileReader
});
const origHelper = await import(CORE + "/core/helper.js");
const patchedHelper = await import(PATCHED + "/core/helper.js");

const options = { removeHiddenElements: true, removeUnusedFonts: true, compressHTML: true, moveStylesInHead: true, loadDeferredImages: true, blockVideos: true, autoSaveExternalSave: false };

function signature(doc, info) {
	const marked = info.markedElements.map(e => e.tagName + (e.id ? "#" + e.id : "") + "[" + Array.from(e.attributes).filter(a => a.name.startsWith("data-single-file") || a.name.startsWith("data-sf")).map(a => a.name + "=" + a.value).sort().join(" ") + "]");
	const shadowHTML = Array.from(doc.querySelectorAll(".host")).map(h => h.shadowRoot.innerHTML).join("\n");
	return {
		outerHTML: doc.documentElement.outerHTML,
		shadowHTML,
		marked,
		trackIds: doc.querySelectorAll("[data-sf-nesting-track-id]").length,
		info: JSON.stringify({ canvases: info.canvases, images: info.images, posters: info.posters, videos: info.videos, usedFonts: info.usedFonts, shadowRoots: info.shadowRoots, referrer: info.referrer, scrollPosition: info.scrollPosition, stylesheets: info.stylesheets, adoptedStyleSheets: info.adoptedStyleSheets, invalidElements: info.invalidElements.size, markedCount: info.markedElements.length })
	};
}
function runOne(helper, dom) {
	const t = performance.now();
	const info = helper.preProcessDoc(dom.window.document, dom.window, options);
	return { ms: performance.now() - t, sig: signature(dom.window.document, info) };
}
console.log(`[page] elements=${elementCount} order=${order}`);
let ra, rb;
if (order === "op") { ra = runOne(origHelper, domA); rb = runOne(patchedHelper, domB); }
else { rb = runOne(patchedHelper, domB); ra = runOne(origHelper, domA); }
console.log(`[time] preProcessDoc orig=${ra.ms.toFixed(0)} ms patched=${rb.ms.toFixed(0)} ms (jsdom; getComputedStyle dominates)`);
for (const key of ["outerHTML", "shadowHTML", "info", "trackIds"]) {
	const a = String(ra.sig[key]), b = String(rb.sig[key]);
	if (a === b) console.log(`[identity] ${key}: IDENTICAL (${a.length})`);
	else { let i = 0; while (i < a.length && a[i] === b[i]) i++; console.log(`[identity] ${key}: DIFFER at ${i}\n  orig:    ${JSON.stringify(a.slice(Math.max(0, i - 120), i + 120))}\n  patched: ${JSON.stringify(b.slice(Math.max(0, i - 120), i + 120))}`); }
}
const ma = ra.sig.marked.join("\n"), mb = rb.sig.marked.join("\n");
console.log(`[identity] markedElements (${ra.sig.marked.length} vs ${rb.sig.marked.length}): ${ma === mb ? "IDENTICAL" : "DIFFER"}`);
if (ma !== mb) { const sa = new Set(ra.sig.marked), sb = new Set(rb.sig.marked); console.log("  only-orig:", ra.sig.marked.filter(x => !sb.has(x)).slice(0, 10)); console.log("  only-patched:", rb.sig.marked.filter(x => !sa.has(x)).slice(0, 10)); }
const hiddenA = domA.window.document.querySelectorAll("[data-single-file-hidden-content]").length, hiddenB = domB.window.document.querySelectorAll("[data-single-file-hidden-content]").length;
const keptA = domA.window.document.querySelectorAll("[data-single-file-kept-content]").length, keptB = domB.window.document.querySelectorAll("[data-single-file-kept-content]").length;
const removedA = domA.window.document.querySelectorAll("[data-single-file-removed-content]").length, removedB = domB.window.document.querySelectorAll("[data-single-file-removed-content]").length;
console.log(`[marks] hidden ${hiddenA}/${hiddenB} kept ${keptA}/${keptB} removed ${removedA}/${removedB} preserved-space ${domA.window.document.querySelectorAll("[data-single-file-preserved-space-element]").length}/${domB.window.document.querySelectorAll("[data-single-file-preserved-space-element]").length}`);
