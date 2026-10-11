// Upper bound of what 0003 saves in jsdom: two closest() calls per element on the 60k-node page
import { JSDOM, VirtualConsole } from "npm:jsdom@25";
import { generatePage } from "./harness-gen.js";
const { html } = generatePage(11, 60000);
const doc = new JSDOM(html, { virtualConsole: new VirtualConsole() }).window.document;
const els = Array.from(doc.getElementsByTagName("*"));
for (let round = 0; round < 2; round++) {
	let t = performance.now(); let hits = 0;
	for (const el of els) { if (el.closest("html > head")) hits++; if (el.closest("details")) hits++; }
	const closestMs = performance.now() - t;
	t = performance.now(); let up = 0;
	for (const el of els) { up += el.tagName.toUpperCase().length; }
	const baselineMs = performance.now() - t;
	t = performance.now(); let gcs = 0;
	for (const el of els.slice(0, 2000)) { gcs += doc.defaultView.getComputedStyle(el).getPropertyValue("display").length; }
	const gcsMs = (performance.now() - t) * els.length / 2000;
	console.log(`[closest] elements=${els.length} two closest() per element: ${closestMs.toFixed(0)} ms (hits ${hits}); tagName baseline ${baselineMs.toFixed(0)} ms; extrapolated getComputedStyle x1 per element: ${gcsMs.toFixed(0)} ms`);
}
