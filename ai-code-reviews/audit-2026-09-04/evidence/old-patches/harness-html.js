// Byte-identity + timing harness for html-serializer and html-minifier (original CORE vs patched worktree).
// usage: deno run --allow-read --allow-env --allow-sys harness-html.js --what serializer|minifier --impl orig|patched|both --nodes 50000 --iters 3
import { JSDOM, VirtualConsole } from "npm:jsdom@25";
const SILENT = new VirtualConsole();
import { generatePage } from "./harness-gen.js";

const CORE = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/single-file-core";
const PATCHED = "/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/P0/core-patched";
const PRESERVED = "data-single-file-preserved-space-element";

const args = Object.fromEntries(Deno.args.map(a => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v === undefined ? true : v]));
const what = args.what || "serializer";
const impl = args.impl || "both";
const nodes = Number(args.nodes || 50000);
const iters = Number(args.iters || 3);
const seed = Number(args.seed || 42);

const { html, approxNodes } = generatePage(seed, nodes);
const t0 = performance.now();
const dom = new JSDOM(html, { virtualConsole: SILENT });
const doc = dom.window.document;
const parseMs = performance.now() - t0;
let actualNodes = 0, maxDepth = 0;
{
	const walker = doc.createTreeWalker(doc.documentElement, 0xFFFFFFFF, null, false);
	while (walker.nextNode()) {
		actualNodes++;
		let d = 0, p = walker.currentNode; while (p) { d++; p = p.parentNode; }
		if (d > maxDepth) maxDepth = d;
	}
}
console.log(`[page] seed=${seed} approxNodes=${approxNodes} actualNodes=${actualNodes} htmlBytes=${html.length} maxDepth=${maxDepth} jsdomParseMs=${parseMs.toFixed(0)}`);

const origSer = await import(CORE + "/modules/html-serializer.js");
const patchedSer = await import(PATCHED + "/modules/html-serializer.js");
const origMin = await import(CORE + "/modules/html-minifier.js");
const patchedMin = await import(PATCHED + "/modules/html-minifier.js");

function firstDiff(a, b) {
	const len = Math.min(a.length, b.length);
	for (let i = 0; i < len; i++) if (a[i] !== b[i]) return i;
	return a.length === b.length ? -1 : len;
}
function report(label, a, b) {
	const i = firstDiff(a, b);
	if (i === -1) console.log(`[identity] ${label}: IDENTICAL (${a.length} chars)`);
	else console.log(`[identity] ${label}: DIFFER at ${i} (lens ${a.length}/${b.length})\n  orig:    ${JSON.stringify(a.slice(Math.max(0, i - 80), i + 80))}\n  patched: ${JSON.stringify(b.slice(Math.max(0, i - 80), i + 80))}`);
	return i === -1;
}
function median(arr) { const s = [...arr].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }
function timeIt(fn) { const t = performance.now(); const r = fn(); return [performance.now() - t, r]; }

if (what === "serializer") {
	if (impl === "both") {
		for (const compress of [false, true]) {
			const a = origSer.process(doc, compress);
			const b = patchedSer.process(doc, compress);
			report(`html-serializer compressHTML=${compress}`, a, b);
			// sanity: patched output re-parses to the same node count as original output
			const na = new JSDOM(a, { virtualConsole: SILENT }).window.document.getElementsByTagName("*").length;
			const nb = new JSDOM(b, { virtualConsole: SILENT }).window.document.getElementsByTagName("*").length;
			console.log(`[reparse] compressHTML=${compress}: elements orig=${na} patched=${nb}`);
		}
	}
	const impls = impl === "both" ? ["orig", "patched"] : [impl];
	const mods = { orig: origSer, patched: patchedSer };
	for (const compress of [false, true]) {
		const times = { orig: [], patched: [] };
		for (let i = 0; i < iters; i++) {
			const order = i % 2 ? [...impls].reverse() : impls;
			for (const name of order) {
				const [ms] = timeIt(() => mods[name].process(doc, compress));
				times[name].push(ms);
			}
		}
		for (const name of impls) console.log(`[time] html-serializer ${name} compressHTML=${compress}: median ${median(times[name]).toFixed(0)} ms (runs: ${times[name].map(x => x.toFixed(0)).join(",")})`);
	}
} else if (what === "minifier") {
	const options = { PRESERVED_SPACE_ELEMENT_ATTRIBUTE_NAME: PRESERVED };
	function freshDoc() {
		try { return doc.cloneNode(true); } catch (e) { return new JSDOM(html, { virtualConsole: SILENT }).window.document; }
	}
	if (impl === "both") {
		const docA = freshDoc(), docB = freshDoc();
		const [msA] = timeIt(() => origMin.process(docA, options));
		const [msB] = timeIt(() => patchedMin.process(docB, options));
		console.log(`[time-first] html-minifier orig=${msA.toFixed(0)} ms patched=${msB.toFixed(0)} ms`);
		for (const compress of [false, true]) {
			report(`html-minifier then serialize(compressHTML=${compress})`, origSer.process(docA, compress), origSer.process(docB, compress));
		}
		// second-order check: text nodes and attributes count
		const count = d => { let c = 0, t = 0, attrs = 0; const w = d.createTreeWalker(d.documentElement, 0xFFFFFFFF, null, false); while (w.nextNode()) { c++; const nd = w.currentNode; if (nd.nodeType == 3) t++; if (nd.nodeType == 1) attrs += nd.attributes.length; } return { c, t, attrs }; };
		console.log(`[counts] orig=${JSON.stringify(count(docA))} patched=${JSON.stringify(count(docB))}`);
	}
	const impls = impl === "both" ? ["orig", "patched"] : [impl];
	const mods = { orig: origMin, patched: patchedMin };
	const times = { orig: [], patched: [] };
	for (let i = 0; i < iters; i++) {
		const order = i % 2 ? [...impls].reverse() : impls;
		for (const name of order) {
			const d = freshDoc();
			const [ms] = timeIt(() => mods[name].process(d, options));
			times[name].push(ms);
		}
	}
	for (const name of impls) console.log(`[time] html-minifier ${name}: median ${median(times[name]).toFixed(0)} ms (runs: ${times[name].map(x => x.toFixed(0)).join(",")})`);
}
