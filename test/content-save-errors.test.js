// Model-output: Claude Opus 5.5
// processPage in src/core/content/content.js waits for the frame tree and the deferred content
// inside a promise of its own, which a cancel can also resolve. That promise was only ever
// resolved, so when collecting the frames failed the capture waited for ever: the user got neither
// a page nor an error, and since the save never ended, every later save in the tab was skipped.
// single-file-core's getAsync rejects when its walk over the frames throws, on an XML page that has
// a CSS stylesheet for instance. node:test fails the file when a rejection is left unhandled, so the
// cases also check that the chains which only update the progress display handle theirs.
//
// The page is a proxy that answers every DOM call with itself: the save path reaches the UI and the
// page only to draw progress, which this does not look at.
/* global setInterval, setTimeout, clearTimeout */

import test from "node:test";
import assert from "node:assert/strict";

const SETTLE_TIMEOUT = 2000;

const page = new Proxy(function () { }, {
	get: (target, property) => property == "then" ? undefined : property == Symbol.toPrimitive ? () => "" : page,
	apply: () => page,
	construct: () => page
});
const sentMessages = [];
let onMessage, collectFrames, loadDeferredContent, processedOptions;

// a save that never ends keeps its ping interval, which would keep the process alive past the tests
const nativeSetInterval = setInterval;
Object.assign(globalThis, {
	setInterval: (...args) => nativeSetInterval(...args).unref(),
	browser: {
		i18n: { getMessage: () => "" },
		runtime: {
			onMessage: { addListener: listener => onMessage = listener },
			sendMessage: async message => { sentMessages.push(message); return {}; }
		}
	},
	window: globalThis,
	location: { href: "https://example.com/" },
	document: page,
	getComputedStyle: () => [],
	addEventListener: () => { },
	frames: [],
	singlefile: {
		init: () => { },
		helper: page,
		// the processor records what it was given and stops there, as a cancelled capture does
		SingleFile: class {
			constructor(options) {
				this.options = options;
			}
			async run() {
				processedOptions = this.options;
				this.cancelled = true;
			}
			cancel() { }
		},
		processors: {
			frameTree: { getAsync: () => collectFrames() },
			lazy: { process: () => loadDeferredContent(), resetZoomLevel: () => { } }
		}
	}
});
await import("../src/core/content/content.js");

const WALK_ERROR = "Cannot read properties of undefined (reading 'requestedFrameId')";

for (const loadDeferredContentBeforeFrames of [false, true]) {
	test(`a failed frame walk ends the capture with an error${loadDeferredContentBeforeFrames ? ", with deferred content loaded before the frames" : ""}`, async () => {
		collectFrames = () => Promise.reject(new TypeError(WALK_ERROR));
		loadDeferredContent = () => Promise.resolve();
		const outcome = await save({ loadDeferredContent: loadDeferredContentBeforeFrames, loadDeferredContentBeforeFrames, loadDeferredContentMaxIdleTime: 0 });
		assert.equal(outcome, "settled");
		assert.deepEqual(errorMessages(), [WALK_ERROR]);
	});
}

test("a failed deferred content load ends the capture with an error", async () => {
	collectFrames = () => Promise.resolve([]);
	loadDeferredContent = () => Promise.reject(new Error("deferred content failed"));
	const outcome = await save({ loadDeferredContent: true, loadDeferredContentMaxIdleTime: 0 });
	assert.equal(outcome, "settled");
	assert.deepEqual(errorMessages(), ["deferred content failed"]);
});

test("a capture where nothing fails gets the frames and reports no error", async () => {
	const frames = [{ windowId: "0.0" }];
	collectFrames = () => Promise.resolve(frames);
	loadDeferredContent = () => Promise.resolve();
	processedOptions = null;
	await save({ loadDeferredContent: true, loadDeferredContentMaxIdleTime: 0 });
	assert.equal(processedOptions && processedOptions.frames, frames);
	assert.deepEqual(errorMessages(), []);
});

/**
 * @param {object} options the options of the save, on top of those that keep the UI quiet
 * @returns {Promise<string>} "settled" if the save ended within SETTLE_TIMEOUT, else "pending"
 */
async function save(options) {
	sentMessages.length = 0;
	let timeoutId;
	const outcome = await Promise.race([
		onMessage({ method: "content.save", options: { silent: true, ...options } }).then(() => "settled", () => "settled"),
		new Promise(resolve => timeoutId = setTimeout(() => resolve("pending"), SETTLE_TIMEOUT))
	]);
	clearTimeout(timeoutId);
	return outcome;
}

/**
 * @returns {string[]} the errors the save reported to the background
 */
function errorMessages() {
	return sentMessages.filter(message => message.method == "ui.processError").map(message => message.error);
}
