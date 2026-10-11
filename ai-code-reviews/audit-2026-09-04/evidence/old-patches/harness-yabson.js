// Identity + timing harness for yabson serialize()/WriteStream.append() (EXT copy vs 0005-patched copy).
// usage: deno run --v8-flags=--max-old-space-size=8192 harness-yabson.js --sizes 16,64 --kinds string,bytes [--parse] [--refs]
const args = Object.fromEntries(Deno.args.map(a => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v === undefined ? true : v]));
const sizes = String(args.sizes || "16,64").split(",").map(Number);
const kinds = String(args.kinds || "string,bytes").split(",");
const orig = await import("./yabson/yabson.js");
const patched = await import("./yabson/yabson-patched.js");

function makeContent(mb, kind) {
	const bytes = mb * 1024 * 1024;
	if (kind === "bytes") { const u = new Uint8Array(bytes); for (let i = 0; i < bytes; i += 4096) u[i] = i & 255; u[bytes - 1] = 7; return u; }
	// mostly ASCII with a sprinkle of multibyte chars so UTF-8 length != char length
	const unit = "<div class=\"x\">lorem ipsum é漢 dolor sit amet</div>\n";
	const reps = Math.ceil(bytes / unit.length);
	return unit.repeat(reps).slice(0, bytes);
}
function makePageData(mb, kind, resources = 200) {
	return {
		content: makeContent(mb, kind), filename: "page.html", title: "Title é", mimeType: "application/zip", url: "http://example.com/a?b=1",
		archiveTime: "2026-09-04T00:00:00.000Z", doctype: "<!DOCTYPE html>", viewport: "width=device-width", comment: "c", hash: "abc",
		resources: { stylesheets: Array.from({ length: resources }, (_, i) => ({ name: "s" + i + ".css", content: "a{}", url: "http://x/" + i })), images: Array.from({ length: resources }, (_, i) => ({ name: "i" + i + ".png", content: new Uint8Array(64).fill(i & 255), url: "http://x/img" + i })) }
	};
}
function safeStringify(v) {
	const seen = new Map();
	return JSON.stringify(v, function (k, val) {
		if (typeof val == "symbol") return String(val);
		if (val === undefined) return "__u";
		if (val && typeof val == "object") {
			if (seen.has(val)) return "[circ " + seen.get(val) + "]";
			seen.set(val, seen.size);
			if (val instanceof Map) return ["Map", [...val]];
			if (val instanceof Set) return ["Set", [...val]];
			if (ArrayBuffer.isView(val)) return [val.constructor.name, [...new Uint8Array(val.buffer, val.byteOffset, val.byteLength)]];
			if (val instanceof ArrayBuffer) return ["AB", [...new Uint8Array(val)]];
			if (val instanceof RegExp) return String(val);
			if (val instanceof Error) return "Err:" + val.message;
		}
		return val;
	});
}
function sameBytes(a, b) { if (a.length !== b.length) return `length ${a.length} vs ${b.length}`; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return `byte ${i}: ${a[i]} vs ${b[i]}`; return null; }
async function timed(fn) { const t = performance.now(); const r = await fn(); return [performance.now() - t, r]; }

for (const kind of kinds) for (const mb of sizes) {
	const pd = makePageData(mb, kind);
	const [msO, outO] = await timed(() => orig.serialize(pd));
	const [msP, outP] = await timed(() => patched.serialize(pd));
	const [msP2, outP2] = await timed(() => patched.serialize(pd));
	const [msO2] = await timed(() => orig.serialize(pd));
	const diff = sameBytes(outO, outP);
	console.log(`[serialize] ${mb}MB ${kind}: orig ${msO.toFixed(0)}/${msO2.toFixed(0)} ms, patched ${msP.toFixed(0)}/${msP2.toFixed(0)} ms, outBytes=${outO.length}, identical=${diff === null ? "YES" : "NO (" + diff + ")"}, patched-deterministic=${sameBytes(outP, outP2) === null}`);
	// round trip through the (unchanged) parser
	const back = await patched.parse(outP);
	const ok = kind === "bytes" ? sameBytes(back.content, pd.content) === null : back.content === pd.content;
	console.log(`[roundtrip] ${mb}MB ${kind}: content equal=${ok} title=${back.title === pd.title} resources=${back.resources.images.length}/${back.resources.stylesheets.length} img0=${sameBytes(back.resources.images[0].content, pd.resources.images[0].content) === null}`);
	if (args.parse) {
		// receive side: one-shot parse (blob path, bg/downloads.js:140) vs 8 MB chunked feed (fallback message path, bg/downloads.js:151-161)
		const [msOne] = await timed(() => orig.parse(outO));
		const CH = 8 * 1024 * 1024;
		const [msChunked] = await timed(async () => { const p = orig.getParser(); for (let o = 0; o < outO.length; o += CH) await p.next(outO.subarray(o, Math.min(o + CH, outO.length))); return (await p.next()).value; });
		console.log(`[parse] ${mb}MB ${kind}: one-shot ${msOne.toFixed(0)} ms, 8MB-chunked feed ${msChunked.toFixed(0)} ms`);
	}
}

// WriteStream.append edge cases with a tiny chunk size to force boundaries; compare chunk sequences orig vs patched
{
	const values = ["", "a".repeat(15), "a".repeat(16), "a".repeat(17), "a".repeat(100), new Uint8Array(0), new Uint8Array(16), new Uint8Array(17).fill(1), new Uint8Array(1000).fill(2),
		[1, "x", null, undefined, true, false, NaN, -0, 1.5, 2 ** 40, -5, 300, 70000, -70000], [, , 3], new Map([[1, "a"], ["k", { z: 1 }]]), new Set([1, "b"]), new Date(0), /re/gi, new Error("e"),
		{ nested: { deep: { arr: [new Float64Array([1.5, 2.5]), new Int16Array([-1, 2]), new ArrayBuffer(8)] } } }, Symbol("desc"), new String("so"), new Number(3), new Boolean(true), "é漢".repeat(9)];
	const circ = { a: 1 }; circ.self = circ; circ.list = [circ, { back: circ }]; values.push(circ);
	let allOk = true;
	for (const chunkSize of [16, 17, 64, 1024]) {
		for (const [index, value] of values.entries()) {
			const collect = async mod => { const chunks = []; for await (const c of mod.getSerializer({ v: value }, { chunkSize })) chunks.push(c.slice()); return chunks; };
			const a = await collect(orig), b = await collect(patched);
			const lensA = a.map(c => c.length).join(","), lensB = b.map(c => c.length).join(",");
			const flatA = new Uint8Array(a.reduce((s, c) => s + c.length, 0)), flatB = new Uint8Array(b.reduce((s, c) => s + c.length, 0));
			let o = 0; for (const c of a) { flatA.set(c, o); o += c.length; } o = 0; for (const c of b) { flatB.set(c, o); o += c.length; }
			const d = sameBytes(flatA, flatB);
			if (lensA !== lensB || d) { allOk = false; console.log(`[append] chunkSize=${chunkSize} value#${index}: chunk lens ${lensA} vs ${lensB}; bytes ${d || "same"}`); }
			// parse both back with the unchanged parser
			const pa = await orig.parse(flatA), pb = await patched.parse(flatB);
			if (safeStringify(pa) !== safeStringify(pb)) { allOk = false; console.log(`[append] parse mismatch value#${index}`); }
		}
	}
	console.log(`[append] edge cases across chunkSize 16/17/64/1024 and ${values.length} values: ${allOk ? "ALL IDENTICAL (chunk lengths + bytes + parse)" : "MISMATCHES ABOVE"}`);
}

if (args.refs) {
	// cost of testCircularReference/addObject (Array.prototype.includes over every value serialized so far)
	for (const count of [2500, 5000, 10000, 20000]) {
		const pd = makePageData(0, "string", count); pd.content = "";
		const [ms] = await timed(() => patched.serialize(pd));
		console.log(`[refs] ${count} resources x2 lists: patched serialize ${ms.toFixed(0)} ms`);
	}
}
