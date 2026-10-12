OpenAI Codex v0.162.0
--------
workdir: /home/at/code/chrome/single-file-core
model: gpt-6-astra
provider: openai
approval: never
sandbox: danger-full-access
reasoning effort: xhigh
reasoning summaries: none
session id: 01a12d87-70c3-78d1-94c9-659298d98f5a
--------
user
changes against 'b910278'
exec
/run/current-system/sw/bin/zsh -lc 'pwd; git status --short; for d in / /home /home/at /home/at/code /home/at/code/chrome /home/at/code/chrome/single-file-core; do for f in AGENTS.override.md AGENTS.md; do if [ -f "$d/$f" ]; then printf '"'\\n--- %s ---\\n' \""'$d/$f"; cat "$d/$f"; fi; done; done; git diff --stat b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7; git diff b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7' in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
/home/at/code/chrome/single-file-core
 core/helper.js                                     |  19 +-
 .../frame-tree/content/content-frame-tree.js       |  14 +-
 .../hooks/content/content-hooks-frames-web.js      | 254 ++++++++++++++------
 processors/hooks/content/content-hooks-frames.js   |  94 +++-----
 test/capture/content-scripts-load.js               |  55 +++++
 test/capture/dom.js                                |  14 +-
 test/sfz-harness/document-open-hook.js             | 259 ++++++++++++++++++++
 test/sfz-harness/font-face-hook.js                 | 192 +++++++++++----
 test/sfz-harness/intersection-observer-hook.js     | 265 +++++++++++++++++++++
 9 files changed, 962 insertions(+), 204 deletions(-)
diff --git a/core/helper.js b/core/helper.js
index 81824aa..d55745d 100644
--- a/core/helper.js
+++ b/core/helper.js
@@ -138,7 +138,6 @@ const crypto = globalThis.crypto;
 const TextEncoder = globalThis.TextEncoder;
 const Blob = globalThis.Blob;
 const CustomEvent = globalThis.CustomEvent;
-const MutationObserver = globalThis.MutationObserver;
 const URL = globalThis.URL;
 const DOMParser = globalThis.DOMParser;
 const Uint8Array = globalThis.Uint8Array;
@@ -243,14 +242,8 @@ function getPosterDataURI(canvasElement) {
 	}
 }
 
-let userScriptHandlerObserver;
-
 function initUserScriptHandler() {
 	addEventListener(ON_INIT_USERSCRIPT_EVENT, onInitUserScript);
-	if (!userScriptHandlerObserver) {
-		userScriptHandlerObserver = new MutationObserver(initUserScriptHandler);
-		userScriptHandlerObserver.observe(globalThis.document, { childList: true });
-	}
 }
 
 function onInitUserScript({ detail }) {
@@ -371,8 +364,8 @@ function preProcessDoc(doc, win, options) {
 	}
 	return {
 		canvases: elementsInfo.canvases,
-		fonts: getFontsData(),
-		worklets: getWorkletsData(),
+		fonts: getFontsData(doc),
+		worklets: getWorkletsData(doc),
 		stylesheets: getStylesheetsData(doc, elementsInfo.markedElements),
 		linkStylesheets,
 		images: elementsInfo.images,
@@ -1338,12 +1331,12 @@ function getWidth(styleName, computedStyle) {
 	}
 }
 
-function getFontsData() {
-	return hooksFrames.getFontsData();
+function getFontsData(doc) {
+	return hooksFrames.getFontsData(doc);
 }
 
-function getWorkletsData() {
-	return hooksFrames.getWorkletsData();
+function getWorkletsData(doc) {
+	return hooksFrames.getWorkletsData(doc);
 }
 
 function serialize(doc) {
diff --git a/processors/frame-tree/content/content-frame-tree.js b/processors/frame-tree/content/content-frame-tree.js
index 8173965..db6e4e4 100644
--- a/processors/frame-tree/content/content-frame-tree.js
+++ b/processors/frame-tree/content/content-frame-tree.js
@@ -52,6 +52,7 @@ const INIT_REQUEST_MESSAGE = "singlefile.frameTree.initRequest";
 const ACK_INIT_REQUEST_MESSAGE = "singlefile.frameTree.ackInitRequest";
 const CLEANUP_REQUEST_MESSAGE = "singlefile.frameTree.cleanupRequest";
 const INIT_RESPONSE_MESSAGE = "singlefile.frameTree.initResponse";
+const DOCUMENT_OPEN_EVENT = "single-file-document-open";
 const TARGET_ORIGIN = "*";
 const TIMEOUT_INIT_REQUEST_MESSAGE = 5000;
 const TIMEOUT_INIT_RESPONSE_MESSAGE = 10000;
@@ -64,7 +65,6 @@ const top = globalThis.top;
 const MessageChannel = globalThis.MessageChannel;
 const document = globalThis.document;
 const JSON = globalThis.JSON;
-const MutationObserver = globalThis.MutationObserver;
 const DOMParser = globalThis.DOMParser;
 
 let sessions = globalThis.sessions;
@@ -88,8 +88,6 @@ if (TOP_WINDOW) {
 	}
 }
 init();
-initUserScriptHandler();
-new MutationObserver(init).observe(document, { childList: true });
 
 export {
 	getAsync,
@@ -99,8 +97,18 @@ export {
 	TIMEOUT_INIT_REQUEST_MESSAGE
 };
 
+// reopening the document removes these listeners, and the page-world hook announces the calls that
+// reopen it, so they are added back once the call has returned
 function init() {
 	globalThis.addEventListener("message", onMessage, true);
+	initUserScriptHandler();
+	if (document) {
+		document.addEventListener(DOCUMENT_OPEN_EVENT, onDocumentOpen);
+	}
+}
+
+function onDocumentOpen() {
+	Promise.resolve().then(init);
 }
 
 async function onMessage(event) {
diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
index 832f2bc..24d5a8e 100644
--- a/processors/hooks/content/content-hooks-frames-web.js
+++ b/processors/hooks/content/content-hooks-frames-web.js
@@ -46,11 +46,13 @@
 	const UNREGISTER_GET_ADOPTED_STYLESHEETS_REQUEST_EVENT = "single-file-unregister-request-get-adopted-stylesheets";
 	const GET_ADOPTED_STYLESHEETS_RESPONSE_EVENT = "single-file-response-get-adopted-stylesheets";
 	const CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT = "single-file-clear-adopted-stylesheets-cache";
-	const NEW_FONT_FACE_EVENT = "single-file-new-font-face";
-	const DELETE_FONT_EVENT = "single-file-delete-font";
-	const CLEAR_FONTS_EVENT = "single-file-clear-fonts";
-	const NEW_WORKLET_EVENT = "single-file-new-worklet";
+	const GET_FONTS_REQUEST_EVENT = "single-file-request-get-fonts";
+	const GET_FONTS_RESPONSE_EVENT = "single-file-response-get-fonts";
+	const GET_WORKLETS_REQUEST_EVENT = "single-file-request-get-worklets";
+	const GET_WORKLETS_RESPONSE_EVENT = "single-file-response-get-worklets";
 	const BOOTSTRAP_EVENT = "single-file-bootstrap";
+	const DOCUMENT_OPEN_EVENT = "single-file-document-open";
+	const DOCUMENT_OPEN_METHOD_NAMES = ["open", "write", "writeln"];
 	const FONT_STYLE_PROPERTIES = {
 		family: "font-family",
 		ascentOverride: "ascent-override",
@@ -89,12 +91,19 @@
 	const Uint8Array = globalThis.Uint8Array;
 	const btoa = globalThis.btoa;
 	const JSON = globalThis.JSON;
-	const MutationObserver = globalThis.MutationObserver;
 	const URL = globalThis.URL;
 	const CSSStyleSheet = globalThis.CSSStyleSheet;
+	const ArrayBuffer = globalThis.ArrayBuffer;
+	const WeakRef = globalThis.WeakRef;
+	const FinalizationRegistry = globalThis.FinalizationRegistry;
+	const queueMicrotask = globalThis.queueMicrotask;
 
-	const observers = new Map();
-	const observedElements = new Map();
+	// the observers and their targets are referenced weakly, so recording what a page observes does
+	// not keep alive an observer or a target the page has dropped
+	const observers = new Set();
+	const observersData = new WeakMap();
+	const fontFaces = new Map();
+	const worklets = new Map();
 
 	let dispatchScrollEvent;
 	let adoptedStylesheetsData = new WeakMap();
@@ -102,7 +111,7 @@
 	const shadowRootsData = new WeakMap();
 
 	init();
-	new MutationObserver(init).observe(document, { childList: true });
+	hookDocumentOpen();
 
 	function init() {
 		document.addEventListener(LOAD_DEFERRED_CONTENT_START_EVENT, onLoadDeferredContentStart);
@@ -121,7 +130,57 @@
 		document.addEventListener(FETCH_REQUEST_EVENT, onFetchRequest);
 		document.addEventListener(GET_ADOPTED_STYLESHEETS_REQUEST_EVENT, getAdoptedStylesheetsListener);
 		document.addEventListener(CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT, clearAdoptedStylesheetsCache);
+		document.addEventListener(GET_FONTS_REQUEST_EVENT, onGetFontsRequest);
+		document.addEventListener(GET_WORKLETS_REQUEST_EVENT, onGetWorkletsRequest);
 		document.addEventListener(BOOTSTRAP_EVENT, onBootstrap);
+		document.addEventListener(DOCUMENT_OPEN_EVENT, onDocumentOpen);
+	}
+
+	function onDocumentOpen() {
+		queueMicrotask(init);
+	}
+
+	// opening a document removes every listener of the document and of the window. open() always
+	// does it, and write() and writeln() do it when the document is not being parsed, so these calls
+	// are announced on the document they open, to the listeners of every world, which add themselves
+	// back once the call has returned, rather than observing the document until a capture needs them
+	function hookDocumentOpen() {
+		DOCUMENT_OPEN_METHOD_NAMES.forEach(methodName => {
+			let prototype = Object.getPrototypeOf(document);
+			while (prototype && !Object.prototype.hasOwnProperty.call(prototype, methodName)) {
+				prototype = Object.getPrototypeOf(prototype);
+			}
+			if (prototype) {
+				hookMethod(prototype, methodName, function (method, args) {
+					if (methodName == "open" || this.readyState != "loading" || !this.currentScript) {
+						try {
+							this.dispatchEvent(new CustomEvent(DOCUMENT_OPEN_EVENT));
+							// eslint-disable-next-line no-unused-vars
+						} catch (error) {
+							// ignored
+						}
+					}
+					return method.apply(this, args);
+				});
+			}
+		});
+	}
+
+	function hookMethod(target, methodName, hook) {
+		const method = target[methodName];
+		if (typeof method == "function") {
+			target[methodName] = function () {
+				try {
+					return hook.call(this, method, arguments);
+				} catch (error) {
+					error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
+					throw error;
+				}
+			};
+			target[methodName].toString = function () { return "function " + methodName + "() { [native code] }"; };
+			setFunctionName(target[methodName], methodName);
+			Object.defineProperty(target[methodName], "length", { value: method.length, configurable: true });
+		}
 	}
 
 	function onLoadDeferredContentStart(event) {
@@ -341,11 +400,13 @@
 			dispatchResizeEvent();
 			const docBoundingRect = scrollingElement.getBoundingClientRect();
 			if (globalThis.window == globalThis.window.top) {
-				[...observers].forEach(([intersectionObserver, observer]) => {
-					const getBoundingClientRectDefined = observer.options && observer.options.root && observer.options.root.getBoundingClientRect;
-					const rootBoundingRect = getBoundingClientRectDefined && observer.options.root.getBoundingClientRect();
-					const targetElements = observedElements.get(intersectionObserver);
-					if (targetElements) {
+				[...observers].forEach(observerReference => {
+					const intersectionObserver = observerReference.deref();
+					const observer = intersectionObserver && observersData.get(intersectionObserver);
+					const targetElements = observer ? [...observer.targetElements].map(targetReference => targetReference.deref()).filter(targetElement => targetElement) : [];
+					if (targetElements.length) {
+						const getBoundingClientRectDefined = observer.options && observer.options.root && observer.options.root.getBoundingClientRect;
+						const rootBoundingRect = getBoundingClientRectDefined && observer.options.root.getBoundingClientRect();
 						const params = targetElements.map(target => {
 							const boundingClientRect = target.getBoundingClientRect();
 							const isIntersecting = true;
@@ -410,7 +471,7 @@
 				const result = addModule.apply(globalThis.CSS.paintWorklet, arguments);
 				const options = arguments[1];
 				moduleURL = new URL(moduleURL, document.baseURI).href;
-				document.dispatchEvent(new CustomEvent(NEW_WORKLET_EVENT, { detail: { moduleURL, options } }));
+				worklets.set(moduleURL, { moduleURL, options });
 				return result;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
@@ -428,8 +489,8 @@
 				if (!new.target) {
 					return origFontFace();
 				}
-				const fontFace = new origFontFace(family, source, ...args);
-				getDetailObject(fontFace, source).then(detail => document.dispatchEvent(new CustomEvent(NEW_FONT_FACE_EVENT, { detail })));
+				const fontFace = Reflect.construct(origFontFace, [family, source, ...args], new.target);
+				addFontFace(fontFace, source);
 				return fontFace;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
@@ -442,8 +503,9 @@
 		const deleteFont = document.fonts.delete;
 		document.fonts.delete = function (fontFace) {
 			try {
-				getDetailObject(fontFace).then(detail => document.dispatchEvent(new CustomEvent(DELETE_FONT_EVENT, { detail })));
-				return deleteFont.call(document.fonts, fontFace);
+				const result = deleteFont.call(document.fonts, fontFace);
+				fontFaces.delete(JSON.stringify(getFontDescriptors(fontFace)));
+				return result;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
 				throw error;
@@ -454,7 +516,7 @@
 		const clearFonts = document.fonts.clear;
 		document.fonts.clear = function () {
 			try {
-				document.dispatchEvent(new CustomEvent(CLEAR_FONTS_EVENT));
+				fontFaces.clear();
 				return clearFonts.call(document.fonts);
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
@@ -465,64 +527,63 @@
 		setFunctionName(document.fonts.clear, "clear");
 	}
 
-	if (globalThis.IntersectionObserver) {
+	// observers are only recorded here, in the top window, where deferred content is loaded by calling
+	// them with every target they observe. The observe(), unobserve() and disconnect() methods are
+	// replaced once on the prototype instead of on each instance, and an observer stays recorded when
+	// its last target is unobserved, so that the targets it observes later are not missed
+	if (globalThis.window == globalThis.top && globalThis.IntersectionObserver && WeakRef && FinalizationRegistry) {
 		const origIntersectionObserver = globalThis.IntersectionObserver;
+		const intersectionObserverPrototype = origIntersectionObserver.prototype;
+		const observersRegistry = new FinalizationRegistry(observerReference => observers.delete(observerReference));
+		const targetsRegistry = new FinalizationRegistry(({ targetElements, targetReference }) => targetElements.delete(targetReference));
 		globalThis.IntersectionObserver = function IntersectionObserver(callback) {
 			try {
-				const intersectionObserver = new origIntersectionObserver(...arguments);
-				const observeIntersection = origIntersectionObserver.prototype.observe || intersectionObserver.observe;
-				const unobserveIntersection = origIntersectionObserver.prototype.unobserve || intersectionObserver.unobserve;
-				const options = arguments[1];
-				if (observeIntersection) {
-					intersectionObserver.observe = function (targetElement) {
-						try {
-							let targetElements = observedElements.get(intersectionObserver);
-							if (!targetElements) {
-								targetElements = [];
-								observedElements.set(intersectionObserver, targetElements);
-							}
-							targetElements.push(targetElement);
-							return observeIntersection.call(intersectionObserver, targetElement);
-						} catch (error) {
-							error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
-							throw error;
-						}
-					};
-					intersectionObserver.observe.toString = function () { return "function observe() { [native code] }"; };
-					setFunctionName(intersectionObserver.observe, "observe");
-				}
-				if (unobserveIntersection) {
-					intersectionObserver.unobserve = function (targetElement) {
-						try {
-							let targetElements = observedElements.get(intersectionObserver);
-							if (targetElements) {
-								targetElements = targetElements.filter(element => element != targetElement);
-								if (targetElements.length) {
-									observedElements.set(intersectionObserver, targetElements);
-								} else {
-									observedElements.delete(intersectionObserver);
-									observers.delete(intersectionObserver);
-								}
-							}
-							return unobserveIntersection.call(intersectionObserver, targetElement);
-						} catch (error) {
-							error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
-							throw error;
-						}
-					};
-					intersectionObserver.unobserve.toString = function () { return "function unobserve() { [native code] }"; };
-					setFunctionName(intersectionObserver.unobserve, "unobserve");
-				}
-				observers.set(intersectionObserver, { callback, options });
+				const intersectionObserver = Reflect.construct(origIntersectionObserver, arguments, new.target || origIntersectionObserver);
+				const observerReference = new WeakRef(intersectionObserver);
+				observers.add(observerReference);
+				observersRegistry.register(intersectionObserver, observerReference);
+				observersData.set(intersectionObserver, { callback, options: arguments[1], targetElements: new Set(), targetReferences: new WeakMap() });
 				return intersectionObserver;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
 				throw error;
 			}
 		};
-		globalThis.IntersectionObserver.prototype = origIntersectionObserver.prototype;
+		globalThis.IntersectionObserver.prototype = intersectionObserverPrototype;
 		globalThis.IntersectionObserver.toString = function () { return "function IntersectionObserver() { [native code] }"; };
 		setFunctionName(globalThis.IntersectionObserver, "IntersectionObserver");
+		hookIntersectionObserverMethod(intersectionObserverPrototype, "observe", (observer, targetElement) => {
+			if (!observer.targetReferences.has(targetElement)) {
+				const targetReference = new WeakRef(targetElement);
+				observer.targetReferences.set(targetElement, targetReference);
+				observer.targetElements.add(targetReference);
+				targetsRegistry.register(targetElement, { targetElements: observer.targetElements, targetReference }, targetReference);
+			}
+		});
+		hookIntersectionObserverMethod(intersectionObserverPrototype, "unobserve", (observer, targetElement) => {
+			const targetReference = observer.targetReferences.get(targetElement);
+			if (targetReference) {
+				observer.targetReferences.delete(targetElement);
+				observer.targetElements.delete(targetReference);
+				targetsRegistry.unregister(targetReference);
+			}
+		});
+		hookIntersectionObserverMethod(intersectionObserverPrototype, "disconnect", observer => {
+			observer.targetElements.forEach(targetReference => targetsRegistry.unregister(targetReference));
+			observer.targetElements.clear();
+			observer.targetReferences = new WeakMap();
+		});
+	}
+
+	function hookIntersectionObserverMethod(prototype, methodName, updateObserver) {
+		hookMethod(prototype, methodName, function (method, args) {
+			const result = method.apply(this, args);
+			const observer = observersData.get(this);
+			if (observer) {
+				updateObserver(observer, args[0]);
+			}
+			return result;
+		});
 	}
 
 	const originalReplaceSync = CSSStyleSheet.prototype.replaceSync;
@@ -631,24 +692,61 @@
 		adoptedStylesheetsTexts = new WeakMap();
 	}
 
-	async function getDetailObject(fontFace, src) {
-		const detail = {};
+	function onGetFontsRequest() {
+		const fontsData = [...fontFaces.values()].map(fontData => {
+			if (fontData.source instanceof Uint8Array) {
+				fontData.source = "url(data:application/octet-stream;base64," + getBase64(fontData.source) + ")";
+			}
+			return Object.assign({}, fontData.descriptors, { src: fontData.source });
+		});
+		document.dispatchEvent(new CustomEvent(GET_FONTS_RESPONSE_EVENT, { detail: fontsData }));
+	}
+
+	function onGetWorkletsRequest() {
+		document.dispatchEvent(new CustomEvent(GET_WORKLETS_RESPONSE_EVENT, { detail: [...worklets.values()] }));
+	}
+
+	// the face is recorded while the page waits for the constructor, so nothing thrown here may reach
+	// the page: a detached buffer, for example, cannot be copied
+	function addFontFace(fontFace, source) {
+		try {
+			const descriptors = getFontDescriptors(fontFace);
+			fontFaces.set(JSON.stringify(descriptors), { descriptors, source: getFontSource(source) });
+			// eslint-disable-next-line no-unused-vars
+		} catch (error) {
+			// ignored
+		}
+	}
+
+	function getFontDescriptors(fontFace) {
+		const descriptors = {};
 		Object.keys(FONT_STYLE_PROPERTIES).forEach(descriptor => {
 			const value = fontFace[descriptor];
 			if (typeof value == "string" && value && value.toLowerCase() != FONT_FACE_DEFAULT_VALUES[descriptor]) {
-				detail[FONT_STYLE_PROPERTIES[descriptor]] = value;
+				descriptors[FONT_STYLE_PROPERTIES[descriptor]] = value;
 			}
 		});
-		detail.src = src;
-		if (detail.src instanceof ArrayBuffer) {
-			const bytes = new Uint8Array(detail.src);
-			let content = "";
-			for (let offset = 0; offset < bytes.length; offset += 8192) {
-				content += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
-			}
-			detail.src = "url(data:application/octet-stream;base64," + btoa(content) + ")";
+		return descriptors;
+	}
+
+	// a binary source is copied when the face is created, because the page can detach or reuse its
+	// buffer afterwards, and it is encoded only when a capture asks for it
+	function getFontSource(source) {
+		if (ArrayBuffer.isView(source)) {
+			return new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice();
+		} else if (source instanceof ArrayBuffer || Object.prototype.toString.call(source) == "[object ArrayBuffer]") {
+			return new Uint8Array(source).slice();
+		} else {
+			return source;
 		}
-		return detail;
+	}
+
+	function getBase64(bytes) {
+		let content = "";
+		for (let offset = 0; offset < bytes.length; offset += 8192) {
+			content += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
+		}
+		return btoa(content);
 	}
 
 	function setFunctionName(fn, name) {
diff --git a/processors/hooks/content/content-hooks-frames.js b/processors/hooks/content/content-hooks-frames.js
index cb0b6da..b957ac1 100644
--- a/processors/hooks/content/content-hooks-frames.js
+++ b/processors/hooks/content/content-hooks-frames.js
@@ -35,65 +35,14 @@ const BLOCK_STORAGE_START_EVENT = "single-file-block-storage-start";
 const BLOCK_STORAGE_END_EVENT = "single-file-block-storage-end";
 const LOAD_IMAGE_EVENT = "single-file-load-image";
 const IMAGE_LOADED_EVENT = "single-file-image-loaded";
-const NEW_FONT_FACE_EVENT = "single-file-new-font-face";
-const DELETE_FONT_EVENT = "single-file-delete-font";
-const CLEAR_FONTS_EVENT = "single-file-clear-fonts";
-const NEW_WORKLET_EVENT = "single-file-new-worklet";
-const FONT_FACE_PROPERTY_NAME = "_singleFile_fontFaces";
-const WORKLET_PROPERTY_NAME = "_singleFile_worklets";
+const GET_FONTS_REQUEST_EVENT = "single-file-request-get-fonts";
+const GET_FONTS_RESPONSE_EVENT = "single-file-response-get-fonts";
+const GET_WORKLETS_REQUEST_EVENT = "single-file-request-get-worklets";
+const GET_WORKLETS_RESPONSE_EVENT = "single-file-response-get-worklets";
 
 const CustomEvent = globalThis.CustomEvent;
 const document = globalThis.document;
-const Document = globalThis.Document;
 const JSON = globalThis.JSON;
-const MutationObserver = globalThis.MutationObserver;
-
-let fontFaces, worklets;
-if (globalThis.window[FONT_FACE_PROPERTY_NAME]) {
-	fontFaces = globalThis.window[FONT_FACE_PROPERTY_NAME];
-} else {
-	fontFaces = globalThis.window[FONT_FACE_PROPERTY_NAME] = new Map();
-}
-if (globalThis.window[WORKLET_PROPERTY_NAME]) {
-	worklets = globalThis.window[WORKLET_PROPERTY_NAME];
-} else {
-	worklets = globalThis.window[WORKLET_PROPERTY_NAME] = new Map();
-}
-
-init();
-new MutationObserver(init).observe(document, { childList: true });
-
-function init() {
-	if (document instanceof Document) {
-		document.addEventListener(NEW_FONT_FACE_EVENT, onNewFontFace);
-		document.addEventListener(DELETE_FONT_EVENT, onDeleteFont);
-		document.addEventListener(CLEAR_FONTS_EVENT, onClearFonts);
-		document.addEventListener(NEW_WORKLET_EVENT, onNewWorklet);
-	}
-}
-
-function onNewFontFace(event) {
-	const detail = event.detail;
-	const key = Object.assign({}, detail);
-	delete key.src;
-	fontFaces.set(JSON.stringify(key), detail);
-}
-
-function onDeleteFont(event) {
-	const detail = event.detail;
-	const key = Object.assign({}, detail);
-	delete key.src;
-	fontFaces.delete(JSON.stringify(key));
-}
-
-function onClearFonts() {
-	fontFaces.clear();
-}
-
-function onNewWorklet(event) {
-	const detail = event.detail;
-	worklets.set(detail.moduleURL, detail);
-}
 
 export {
 	getFontsData,
@@ -105,12 +54,39 @@ export {
 	IMAGE_LOADED_EVENT
 };
 
-function getFontsData() {
-	return Array.from(fontFaces.values());
+// the fonts and the worklets are recorded in the page world of each document, which is asked for them
+// only when a capture needs them, so nothing in this world has to listen to the page before
+function getFontsData(doc = document) {
+	return requestPageData(doc, GET_FONTS_REQUEST_EVENT, GET_FONTS_RESPONSE_EVENT);
 }
 
-function getWorkletsData() {
-	return Array.from(worklets.values());
+function getWorkletsData(doc = document) {
+	return requestPageData(doc, GET_WORKLETS_REQUEST_EVENT, GET_WORKLETS_RESPONSE_EVENT);
+}
+
+// the page world answers with objects rather than JSON, which it would build with the page's own
+// prototypes, and they are copied here
+function requestPageData(doc, requestEventName, responseEventName) {
+	let data = [];
+	if (doc && typeof doc.dispatchEvent == "function") {
+		const onResponse = event => {
+			try {
+				data = Array.from(event.detail || [], item => Object.assign({}, item));
+				// eslint-disable-next-line no-unused-vars
+			} catch (error) {
+				// ignored
+			}
+		};
+		doc.addEventListener(responseEventName, onResponse);
+		try {
+			doc.dispatchEvent(new CustomEvent(requestEventName));
+			// eslint-disable-next-line no-unused-vars
+		} catch (error) {
+			// ignored
+		}
+		doc.removeEventListener(responseEventName, onResponse);
+	}
+	return data;
 }
 
 function loadDeferredContentStart(options) {
diff --git a/test/capture/content-scripts-load.js b/test/capture/content-scripts-load.js
new file mode 100644
index 0000000..57cfe5f
--- /dev/null
+++ b/test/capture/content-scripts-load.js
@@ -0,0 +1,55 @@
+// single-file-frames.js is loaded in every frame of every page, and single-file-bootstrap.js in every
+// top window, long before anything is saved and on pages that never are. They used to observe the
+// document as soon as they were evaluated, three observers per bundle, so that the listeners a call
+// to document.open() removes were added back. The page-world hook now announces the calls that reopen
+// the document, and the frame tree adds its listeners back after them: the one that answers a parent
+// frame, which an automatic save relies on since it injects nothing, and the one a user script
+// registers through. Loading the scripts creates no observer.
+import "./dom.js";
+import { Window } from "npm:happy-dom@20.14.5";
+
+const DOCUMENT_OPEN_EVENT = "single-file-document-open";
+const USER_SCRIPT_INIT_EVENT = "single-file-user-script-init";
+
+let failures = 0, mutationObservers = 0;
+const addedListeners = new Map();
+
+const window = new Window();
+globalThis.document = window.document;
+globalThis.MutationObserver = class {
+	constructor() {
+		mutationObservers++;
+	}
+	observe() { }
+	disconnect() { }
+};
+const { addEventListener } = globalThis;
+globalThis.addEventListener = (type, listener, options) => {
+	addedListeners.set(type, (addedListeners.get(type) || 0) + 1);
+	return addEventListener(type, listener, options);
+};
+
+await import("../../single-file-frames.js");
+check("loading the frame scripts creates no MutationObserver", mutationObservers === 0);
+await import("../../single-file-bootstrap.js");
+check("loading the bootstrap script creates no MutationObserver", mutationObservers === 0);
+
+{
+	const messageListeners = addedListeners.get("message");
+	const userScriptListeners = addedListeners.get(USER_SCRIPT_INIT_EVENT);
+	globalThis.document.dispatchEvent(new window.CustomEvent(DOCUMENT_OPEN_EVENT));
+	check("the frame listener is not added back while the call that reopens the document runs", addedListeners.get("message") === messageListeners);
+	await new Promise(resolve => setTimeout(resolve, 0));
+	check("the frame listener is added back once the document is reopened", addedListeners.get("message") === messageListeners + 1);
+	check("the user script listener is added back once the document is reopened", addedListeners.get(USER_SCRIPT_INIT_EVENT) === userScriptListeners + 1);
+}
+
+console.log(failures ? `\n${failures} check(s) FAILED` : "\nall checks passed");
+Deno.exit(failures ? 1 : 0);
+
+function check(label, condition) {
+	if (!condition) {
+		failures++;
+	}
+	console.log((condition ? "PASS" : "FAIL") + " " + label);
+}
diff --git a/test/capture/dom.js b/test/capture/dom.js
index 34e48f8..6aff5de 100644
--- a/test/capture/dom.js
+++ b/test/capture/dom.js
@@ -1,7 +1,7 @@
-// Three modules read globals when they are evaluated, so every one of them has to exist before core
-// is imported: core/util.js captures DOMParser, and processors/hooks/content/content-hooks-frames.js
-// reads globalThis.window, then calls init() and new MutationObserver(init) at module scope. That
-// hook belongs to the page world and does nothing useful here; it only has to load without throwing.
+// Modules read globals when they are evaluated, so every one of them has to exist before core is
+// imported: core/util.js captures DOMParser, and processors/hooks/content/content-hooks-frames.js
+// captures Document, which it checks before asking the page world for the fonts and the worklets it
+// recorded. There is no page world here, so it gets no answer and reports none.
 // Import this module first and import single-file.js dynamically, the way common.js does.
 //
 // happy-dom rather than deno-dom, because core reads IDL properties and deno-dom implements almost
@@ -26,9 +26,9 @@ globalThis.window = globalThis;
 // by the DOMParser above, not to this window, and happy-dom answers for it all the same.
 globalThis.getComputedStyle = element => window.getComputedStyle(element);
 
-// happy-dom has a real MutationObserver, and that is the reason not to use it: the hook above
-// observes the document and re-runs init() on every mutation a capture makes. It has nothing to do
-// here, and the stub keeps it from being called once per mutation for the length of a capture.
+// happy-dom has a real MutationObserver, and that is the reason not to use it: the lazy loader
+// observes the document while it loads deferred content, which has nothing to do here, and the stub
+// keeps it from being called once per mutation for the length of a capture.
 // core reads the referrerPolicy IDL property, which a browser reflects "limited to only known values":
 // matched case-insensitively, never trimmed, and "" for anything else. Measured in Chrome on
 // "No-Referrer", " origin " and "bogus": "no-referrer", "", "". happy-dom returns the raw attribute
diff --git a/test/sfz-harness/document-open-hook.js b/test/sfz-harness/document-open-hook.js
new file mode 100644
index 0000000..4f12eb5
--- /dev/null
+++ b/test/sfz-harness/document-open-hook.js
@@ -0,0 +1,259 @@
+/*
+ * Copyright 2010-2026 Gildas Lormeau
+ * contact : gildas.lormeau <at> gmail.com
+ *
+ * This file is part of SingleFile.
+ *
+ *   The code in this file is free software: you can redistribute it and/or
+ *   modify it under the terms of the GNU Affero General Public License
+ *   (GNU AGPL) as published by the Free Software Foundation, either version 3
+ *   of the License, or (at your option) any later version.
+ *
+ *   The code in this file is distributed in the hope that it will be useful,
+ *   but WITHOUT ANY WARRANTY; without even the implied warranty of
+ *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero
+ *   General Public License for more details.
+ *
+ *   As additional permission under GNU AGPL version 3 section 7, you may
+ *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU
+ *   AGPL normally required by section 4, provided you include this license
+ *   notice and a URL through which recipients can access the Corresponding
+ *   Source.
+ */
+
+// The page-world hook answers the extension through listeners on the document, and opening a
+// document removes every listener of the document and of the window: document.open() always does it,
+// and write() or writeln() do it when the document is not being parsed. A self-extracting page
+// displays itself that way. The hook used to observe the children of the document for as long as the
+// page lived, to add its listeners back when they changed, so every page had an observer before
+// anything was saved. It now announces these calls on the document they open, before the listeners
+// are removed, and the listeners of every world add themselves back once the call has returned. The
+// stub document below models the rules this turns on: reopening it removes its listeners, and
+// write() reopens it unless it is being parsed.
+
+const FETCH_SUPPORTED_REQUEST_EVENT = "single-file-request-fetch-supported";
+const FETCH_SUPPORTED_RESPONSE_EVENT = "single-file-response-fetch-supported";
+const DOCUMENT_OPEN_EVENT = "single-file-document-open";
+const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
+
+let failures = 0, mutationObservers = 0, addedListeners = 0;
+
+const StubDocument = installStubs();
+const { open, write, writeln } = StubDocument.prototype;
+new Function(await Deno.readTextFile(HOOK_PATH))();
+const document = globalThis.document;
+
+check("the hook creates no MutationObserver", mutationObservers === 0);
+check("the hook answers a request once loaded", isAnswered());
+["open", "write", "writeln"].forEach((methodName, index) => {
+	const method = StubDocument.prototype[methodName];
+	check(`the hook replaces ${methodName}()`, method !== [open, write, writeln][index]);
+	check(`the replaced ${methodName}() still looks native`,
+		method.toString() === `function ${methodName}() { [native code] }` && method.name === methodName && method.length === 0);
+});
+
+{
+	let listenedWhenAnnounced;
+	document.addEventListener(DOCUMENT_OPEN_EVENT, () => listenedWhenAnnounced = document.listeners.has(FETCH_SUPPORTED_REQUEST_EVENT));
+	const result = document.open();
+	check("open() returns what the native method returns", result === document);
+	check("open() is announced while the listeners are still there", listenedWhenAnnounced === true);
+	check("the listeners are removed by open() itself", !isAnswered());
+	await nextMicrotask();
+	check("the hook answers a request again once open() has returned", isAnswered());
+	document.close();
+}
+
+{
+	document.open();
+	document.open();
+	await nextMicrotask();
+	check("the hook answers a request after open() is called on a document already opened", isAnswered());
+	document.close();
+}
+
+{
+	document.open();
+	await nextMicrotask();
+	const announcements = countAnnouncements(document);
+	const listeners = addedListeners;
+	document.currentScript = {};
+	document.write("<p>");
+	document.writeln("<p>");
+	document.currentScript = null;
+	await nextMicrotask();
+	check("write() and writeln() from a script the document is parsing are not announced", announcements() === 0);
+	check("and add no listener", addedListeners === listeners);
+	document.close();
+}
+
+{
+	document.write("<p>");
+	await nextMicrotask();
+	check("the hook answers a request after write() reopens a parsed document", isAnswered());
+	document.close();
+	document.writeln("<p>");
+	await nextMicrotask();
+	check("the hook answers a request after writeln() reopens a parsed document", isAnswered());
+}
+
+// a timer or an event handler can write while the document is loading, with no script being parsed
+{
+	document.readyState = "loading";
+	document.write("<p>");
+	await nextMicrotask();
+	check("the hook answers a request after write() reopens a loading document from outside a script", isAnswered());
+	document.close();
+}
+
+// a parent page can call these methods on the document of a frame, through its own prototype
+{
+	const otherDocument = new StubDocument();
+	const announcements = countAnnouncements(otherDocument);
+	const listeners = addedListeners;
+	otherDocument.open();
+	await nextMicrotask();
+	check("reopening another document is announced on that document", announcements() === 1);
+	check("and adds nothing to this one", addedListeners === listeners);
+	otherDocument.close();
+}
+
+{
+	document.failToListen = true;
+	let error;
+	try {
+		document.open();
+	} catch (thrownError) {
+		error = thrownError;
+	}
+	document.failToListen = false;
+	check("adding the listeners back cannot make the page's call throw", !error);
+	await nextMicrotask();
+	document.close();
+}
+
+{
+	const xmlDocument = new StubDocument();
+	xmlDocument.xml = true;
+	let error;
+	try {
+		xmlDocument.open();
+	} catch (thrownError) {
+		error = thrownError;
+	}
+	check("an error thrown by the native method is thrown to the caller", error && error.name === "InvalidStateError");
+}
+
+console.log(failures ? `\n${failures} check(s) FAILED` : "\nall checks passed");
+Deno.exit(failures ? 1 : 0);
+
+function isAnswered() {
+	let answered = false;
+	const onResponse = () => answered = true;
+	document.addEventListener(FETCH_SUPPORTED_RESPONSE_EVENT, onResponse);
+	document.dispatchEvent(new globalThis.CustomEvent(FETCH_SUPPORTED_REQUEST_EVENT));
+	document.removeEventListener(FETCH_SUPPORTED_RESPONSE_EVENT, onResponse);
+	return answered;
+}
+
+function countAnnouncements(doc) {
+	let count = 0;
+	doc.addEventListener(DOCUMENT_OPEN_EVENT, () => count++);
+	return () => count;
+}
+
+function nextMicrotask() {
+	return new Promise(resolve => setTimeout(resolve, 0));
+}
+
+function check(label, condition) {
+	if (!condition) {
+		failures++;
+	}
+	console.log((condition ? "PASS" : "FAIL") + " " + label);
+}
+
+// the stub models only what the hook touches while it installs itself, and a document whose open(),
+// write() and writeln() follow the rules above; it is deliberately not a DOM
+function installStubs() {
+	class StubDocumentBase {
+		open() {
+			if (this.xml) {
+				const error = new Error("open() is not supported on XML documents");
+				error.name = "InvalidStateError";
+				throw error;
+			}
+			this.reopen();
+			return this;
+		}
+		write() {
+			if (!this.currentScript) {
+				this.reopen();
+			}
+		}
+		writeln() {
+			this.write();
+		}
+		close() {
+			this.readyState = "complete";
+		}
+	}
+	class StubDocument extends StubDocumentBase {
+		constructor() {
+			super();
+			this.listeners = new Map();
+			this.readyState = "complete";
+			this.currentScript = null;
+			this.documentElement = {};
+			this.fonts = { add() { }, delete() { return true; }, clear() { }, forEach() { } };
+		}
+		reopen() {
+			this.listeners.clear();
+			this.readyState = "loading";
+		}
+		addEventListener(type, listener) {
+			if (this.failToListen) {
+				throw new Error("the page broke addEventListener");
+			}
+			if (this == globalThis.document) {
+				addedListeners++;
+			}
+			if (!this.listeners.has(type)) {
+				this.listeners.set(type, new Set());
+			}
+			this.listeners.get(type).add(listener);
+		}
+		removeEventListener(type, listener) {
+			if (this.listeners.has(type)) {
+				this.listeners.get(type).delete(listener);
+			}
+		}
+		dispatchEvent(event) {
+			Array.from(this.listeners.get(event.type) || []).forEach(listener => listener(event));
+			return true;
+		}
+		querySelectorAll() {
+			return [];
+		}
+	}
+	function StubElement() { }
+	StubElement.prototype.attachShadow = function () { return {}; };
+	globalThis.Element = StubElement;
+	globalThis.CSSStyleSheet = class CSSStyleSheet { };
+	globalThis.CustomEvent = class CustomEvent {
+		constructor(type, init = {}) {
+			this.type = type;
+			this.detail = init.detail;
+		}
+	};
+	globalThis.Event = class Event { constructor(type) { this.type = type; } };
+	globalThis.UIEvent = globalThis.Event;
+	globalThis.screen = { width: 0, height: 0 };
+	globalThis.MutationObserver = class MutationObserver {
+		constructor() { mutationObservers++; }
+		observe() { }
+	};
+	globalThis.fetch = () => Promise.reject(new Error("the hook test makes no request"));
+	globalThis.document = new StubDocument();
+	return StubDocument;
+}
diff --git a/test/sfz-harness/font-face-hook.js b/test/sfz-harness/font-face-hook.js
index 8dccbe8..e6a9834 100644
--- a/test/sfz-harness/font-face-hook.js
+++ b/test/sfz-harness/font-face-hook.js
@@ -32,39 +32,48 @@
 // drives this hook in the three engines: 15 of 21 name and engine pairs lost the font before, none after.
 //
 // document.fonts.delete reported only `fontFace.family`, which never equalled the key of the face it
-// added (raw family and constructor descriptors), so a deleted face was still saved. Both events are
-// now built from the face, so the keys match. The stub FontFace below serializes the family the way
-// Chromium does, with quotes.
+// added (raw family and constructor descriptors), so a deleted face was still saved. Both are now
+// keyed by the attributes of the face, so the keys match. The stub FontFace below serializes the
+// family the way Chromium does, with quotes.
+//
+// The faces used to be sent one event at a time to the extension's world, which recorded them in a
+// map it kept listening for, and observed the document to listen again after document.open(). The
+// page world now keeps them, and the extension's world asks for them when a capture needs them, so
+// this suite drives both halves: the hook, and getFontsData() in content-hooks-frames.js. A binary
+// source used to be encoded in base64 as soon as the face was created; it is now copied then, and
+// encoded only when it is asked for.
 
-const NEW_FONT_FACE_EVENT = "single-file-new-font-face";
-const DELETE_FONT_EVENT = "single-file-delete-font";
 const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
+const HOOKS_FRAMES_PATH = new URL("../../processors/hooks/content/content-hooks-frames.js", import.meta.url);
 
-let failures = 0;
+const { btoa } = globalThis;
+
+let failures = 0, base64Encodings = 0;
 
-const dispatchedEvents = [];
 installStubs();
 const NativeFontFace = globalThis.FontFace;
 new Function(await Deno.readTextFile(HOOK_PATH))();
+const { getFontsData, getWorkletsData } = await import(HOOKS_FRAMES_PATH);
 
 check("the hook replaces FontFace", globalThis.FontFace !== NativeFontFace);
 check("the replaced FontFace still looks native",
 	globalThis.FontFace.toString() === "function FontFace() { [native code] }" && globalThis.FontFace.name === "FontFace");
+check("no face is reported before one is created", getFontsData().length === 0);
 
 {
 	const face = new globalThis.FontFace("Goudy Bookletter 1911", "url(font.woff2)");
-	const detail = await nextDetail(NEW_FONT_FACE_EVENT);
+	const detail = getFontData("\"Goudy Bookletter 1911\"");
 	check("the constructor returns the native face", face instanceof NativeFontFace);
-	check("a family that is invalid unquoted is reported as the engine serializes it", detail["font-family"] === "\"Goudy Bookletter 1911\"");
-	check("the source is reported as given", detail.src === "url(font.woff2)");
-	check("descriptors left at their defaults are not reported", sameKeys(detail, ["font-family", "src"]));
+	check("a family that is invalid unquoted is reported as the engine serializes it", Boolean(detail));
+	check("the source is reported as given", detail && detail.src === "url(font.woff2)");
+	check("descriptors left at their defaults are not reported", detail && sameKeys(detail, ["font-family", "src"]));
 }
 
 {
 	new globalThis.FontFace("'Quoted Font'", "url(font.woff2)", { weight: "700", unicodeRange: "U+41" });
-	const detail = await nextDetail(NEW_FONT_FACE_EVENT);
-	check("quotes passed in the family are reported the way the engine reads them", detail["font-family"] === "\"'Quoted Font'\"");
-	check("descriptors are reported from the face", detail["font-weight"] === "700" && detail["unicode-range"] === "U+41");
+	const detail = getFontData("\"'Quoted Font'\"");
+	check("quotes passed in the family are reported the way the engine reads them", Boolean(detail));
+	check("descriptors are reported from the face", detail && detail["font-weight"] === "700" && detail["unicode-range"] === "U+41");
 }
 
 // size-adjust was missing from the descriptors the hook reports, so a scripted face lost it and its
@@ -72,37 +81,108 @@ check("the replaced FontFace still looks native",
 // with css-corpus/tmp-aster/fontface/size-adjust-probe.mjs.
 {
 	new globalThis.FontFace("Adjusted", "url(font.woff2)", { sizeAdjust: "90%" });
-	const detail = await nextDetail(NEW_FONT_FACE_EVENT);
-	check("size-adjust is reported", detail["size-adjust"] === "90%");
+	const detail = getFontData("\"Adjusted\"");
+	check("size-adjust is reported", detail && detail["size-adjust"] === "90%");
 }
 
 {
+	const count = getFontsData().length;
 	new globalThis.FontFace("Broken", "url(font.woff2)", { weight: "invalid" });
-	const detail = await nextDetail(NEW_FONT_FACE_EVENT);
-	check("a face the engine rejected reports no family, so insertFonts skips it", !("font-family" in detail));
+	const fontsData = getFontsData();
+	check("a face the engine rejected reports no family, so insertFonts skips it",
+		fontsData.length === count + 1 && !("font-family" in fontsData[fontsData.length - 1]));
 }
 
 {
 	const face = new globalThis.FontFace("Deleted Font", "url(font.woff2)", { style: "italic" });
-	const added = await nextDetail(NEW_FONT_FACE_EVENT);
+	check("a face is reported once created", Boolean(getFontData("\"Deleted Font\"")));
 	globalThis.document.fonts.delete(face);
-	const deleted = await nextDetail(DELETE_FONT_EVENT);
-	check("deleting a face reports the key its creation reported", getKey(deleted) === getKey(added));
+	check("deleting a face removes the face its creation added", !getFontData("\"Deleted Font\""));
+}
+
+{
+	const bytes = new Uint8Array([0x77, 0x4f, 0x46, 0x32]);
+	new globalThis.FontFace("Binary", bytes.buffer);
+	bytes[0] = 0;
+	check("a binary source is not encoded when the face is created", base64Encodings === 0);
+	const detail = getFontData("\"Binary\"");
+	check("a binary source is reported as a data URI of the bytes it had when the face was created",
+		detail && detail.src === "url(data:application/octet-stream;base64," + btoa("wOF2") + ")");
+	const encodings = base64Encodings;
+	getFontsData();
+	check("a binary source is encoded once however many captures ask for it", base64Encodings === encodings);
+}
+
+// a typed array was passed through as is, and insertFonts wrote it as a list of numbers
+{
+	const bytes = new Uint8Array([0, 0x77, 0x4f, 0x46, 0x46, 0]);
+	new globalThis.FontFace("View", bytes.subarray(1, 5));
+	const detail = getFontData("\"View\"");
+	check("a typed array source is reported as a data URI of the bytes it views",
+		detail && detail.src === "url(data:application/octet-stream;base64," + btoa("wOFF") + ")");
+}
+
+// The page world answered with JSON at first, built with the page's own prototypes. Prototype.js
+// defines Array.prototype.toJSON, which made the answer a string that failed every save of the page,
+// and replaces Array.from with $A, which returns nothing for the values of a Map. It now answers with
+// objects, which the browser copies to the extension's world. In this harness both worlds share one
+// realm, so the $A below is the one the extension's world sees too: it copies an array, as $A does.
+{
+	const { from } = Array;
+	const descriptor = Object.getOwnPropertyDescriptor(Array.prototype, "toJSON");
+	Array.from = iterable => {
+		const length = (iterable && iterable.length) || 0, results = new Array(length);
+		for (let index = 0; index < length; index++) {
+			results[index] = iterable[index];
+		}
+		return results;
+	};
+	Array.prototype.toJSON = function () { return "[" + this.join(",") + "]"; };
+	const fontsData = getFontsData();
+	Array.from = from;
+	if (descriptor) {
+		Object.defineProperty(Array.prototype, "toJSON", descriptor);
+	} else {
+		delete Array.prototype.toJSON;
+	}
+	check("the faces are reported when the page replaces Array.from and defines Array.prototype.toJSON",
+		Array.isArray(fontsData) && fontsData.some(fontData => fontData["font-family"] === "\"Goudy Bookletter 1911\""));
+}
+
+// a frame read by its parent is asked for its own faces, not for those of the parent
+check("a document without the page-world hook reports no face", getFontsData(new globalThis.Document()).length === 0);
+
+// the face is recorded while the page waits for the constructor, which used to report it later
+{
+	const buffer = new ArrayBuffer(4);
+	buffer.transfer();
+	let error;
+	try {
+		new globalThis.FontFace("Detached", buffer);
+	} catch (thrownError) {
+		error = thrownError;
+	}
+	check("a source the hook cannot copy does not make the constructor throw", !error);
+}
+
+{
+	globalThis.document.fonts.clear();
+	check("clearing the fonts removes every face", getFontsData().length === 0);
+}
+
+{
+	check("no worklet is reported before one is added", getWorkletsData().length === 0);
+	globalThis.CSS.paintWorklet.addModule("worklet.js", { credentials: "include" });
+	const worklets = getWorkletsData();
+	check("a worklet is reported with its resolved URL and its options",
+		worklets.length === 1 && worklets[0].moduleURL === "https://example.com/dir/worklet.js" && worklets[0].options.credentials === "include");
 }
 
 console.log(failures ? `\n${failures} check(s) FAILED` : "\nall checks passed");
 Deno.exit(failures ? 1 : 0);
 
-async function nextDetail(type) {
-	await new Promise(resolve => setTimeout(resolve, 0));
-	const index = dispatchedEvents.findIndex(event => event.type === type);
-	return index === -1 ? {} : dispatchedEvents.splice(index, 1)[0].detail;
-}
-
-function getKey(detail) {
-	const key = Object.assign({}, detail);
-	delete key.src;
-	return JSON.stringify(key);
+function getFontData(family) {
+	return getFontsData().find(fontData => fontData["font-family"] === family);
 }
 
 function sameKeys(object, keys) {
@@ -116,8 +196,9 @@ function check(label, condition) {
 	console.log((condition ? "PASS" : "FAIL") + " " + label);
 }
 
-// the stub models only what the hook touches while it installs itself and while it reports a face;
-// it is deliberately not a DOM
+// the stub models only what the hook touches while it installs itself and while it reports a face,
+// and a document that calls its listeners, so that a request is answered synchronously the way a
+// browser answers it; it is deliberately not a DOM
 function installStubs() {
 	class StubFontFace {
 		constructor(family, source, descriptors = {}) {
@@ -136,11 +217,38 @@ function installStubs() {
 			this.sizeAdjust = parsed ? descriptors.sizeAdjust || "100%" : "";
 		}
 	}
+	class StubDocument {
+		constructor() {
+			this.listeners = new Map();
+			this.baseURI = "https://example.com/dir/page.html";
+			this.documentElement = {};
+			this.fonts = { add() { }, delete() { return true; }, clear() { }, forEach() { } };
+		}
+		addEventListener(type, listener) {
+			if (!this.listeners.has(type)) {
+				this.listeners.set(type, new Set());
+			}
+			this.listeners.get(type).add(listener);
+		}
+		removeEventListener(type, listener) {
+			if (this.listeners.has(type)) {
+				this.listeners.get(type).delete(listener);
+			}
+		}
+		dispatchEvent(event) {
+			[...(this.listeners.get(event.type) || [])].forEach(listener => listener(event));
+			return true;
+		}
+		querySelectorAll() {
+			return [];
+		}
+	}
 	function StubElement() { }
 	StubElement.prototype.attachShadow = function () { return {}; };
 	globalThis.FontFace = StubFontFace;
 	globalThis.Element = StubElement;
 	globalThis.CSSStyleSheet = class CSSStyleSheet { };
+	globalThis.CSS = { paintWorklet: { addModule() { return Promise.resolve(); } } };
 	globalThis.CustomEvent = class CustomEvent {
 		constructor(type, init = {}) {
 			this.type = type;
@@ -150,17 +258,13 @@ function installStubs() {
 	globalThis.Event = class Event { constructor(type) { this.type = type; } };
 	globalThis.UIEvent = globalThis.Event;
 	globalThis.screen = { width: 0, height: 0 };
-	globalThis.MutationObserver = class MutationObserver { observe() { } };
 	globalThis.fetch = () => Promise.reject(new Error("the hook test makes no request"));
-	globalThis.document = {
-		addEventListener() { },
-		removeEventListener() { },
-		dispatchEvent(event) {
-			dispatchedEvents.push(event);
-			return true;
-		},
-		querySelectorAll: () => [],
-		documentElement: {},
-		fonts: { add() { }, delete() { return true; }, clear() { }, forEach() { } }
+	const btoa = globalThis.btoa;
+	globalThis.btoa = data => {
+		base64Encodings++;
+		return btoa(data);
 	};
+	globalThis.window = globalThis;
+	globalThis.Document = StubDocument;
+	globalThis.document = new StubDocument();
 }
diff --git a/test/sfz-harness/intersection-observer-hook.js b/test/sfz-harness/intersection-observer-hook.js
new file mode 100644
index 0000000..799f7d2
--- /dev/null
+++ b/test/sfz-harness/intersection-observer-hook.js
@@ -0,0 +1,265 @@
+/*
+ * Copyright 2010-2026 Gildas Lormeau
+ * contact : gildas.lormeau <at> gmail.com
+ *
+ * This file is part of SingleFile.
+ *
+ *   The code in this file is free software: you can redistribute it and/or
+ *   modify it under the terms of the GNU Affero General Public License
+ *   (GNU AGPL) as published by the Free Software Foundation, either version 3
+ *   of the License, or (at your option) any later version.
+ *
+ *   The code in this file is distributed in the hope that it will be useful,
+ *   but WITHOUT ANY WARRANTY; without even the implied warranty of
+ *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero
+ *   General Public License for more details.
+ *
+ *   As additional permission under GNU AGPL version 3 section 7, you may
+ *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU
+ *   AGPL normally required by section 4, provided you include this license
+ *   notice and a URL through which recipients can access the Corresponding
+ *   Source.
+ */
+
+// When deferred content is loaded, the page-world hook calls every IntersectionObserver of the page
+// with the targets it observes, as if they were all visible, so that images loaded on intersection
+// are loaded. It used to record them by giving each observer its own observe() and unobserve()
+// methods, and held the observers and their targets in maps for as long as the page lived:
+// disconnect() was not recorded, so an observer a page disconnected, and the detached elements it
+// observed, were never released. An observer was also forgotten when its last target was
+// unobserved, which is what a lazy loader does once the images it watches are loaded, so the images
+// it observed afterwards were never loaded. A class extending IntersectionObserver lost its own
+// methods, because the hook built a native instance whatever the class.
+//
+// The methods are now replaced once on the prototype, and the observers and their targets are held
+// through weak references, so that what the page drops is released: in Chrome and Firefox, an
+// element still in the document stays reachable through one, and a detached element does not. The
+// observers are recorded only in the top window, the one where they are called. The stub
+// IntersectionObserver below never calls back by itself: the only calls this suite sees are the ones
+// the hook makes.
+
+const LOAD_DEFERRED_CONTENT_START_EVENT = "single-file-load-deferred-content-start";
+const LOAD_DEFERRED_CONTENT_END_EVENT = "single-file-load-deferred-content-end";
+const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
+
+let failures = 0;
+
+const NativeIntersectionObserver = installStubs();
+const nativeMethods = ["observe", "unobserve", "disconnect"].map(methodName => NativeIntersectionObserver.prototype[methodName]);
+new Function(await Deno.readTextFile(HOOK_PATH))();
+const IntersectionObserver = globalThis.IntersectionObserver;
+
+check("the hook replaces IntersectionObserver", IntersectionObserver !== NativeIntersectionObserver);
+check("the replaced IntersectionObserver still looks native",
+	IntersectionObserver.toString() === "function IntersectionObserver() { [native code] }" &&
+	IntersectionObserver.name === "IntersectionObserver" && IntersectionObserver.length === 1);
+["observe", "unobserve", "disconnect"].forEach((methodName, index) => {
+	const method = NativeIntersectionObserver.prototype[methodName];
+	check(`the hook replaces ${methodName}() on the prototype`, method !== nativeMethods[index]);
+	check(`the replaced ${methodName}() still looks native`,
+		method.toString() === `function ${methodName}() { [native code] }` && method.name === methodName &&
+		method.length === nativeMethods[index].length);
+});
+
+{
+	const calls = [];
+	const observer = new IntersectionObserver(function (entries, observerArgument) {
+		calls.push({ targets: entries.map(entry => entry.target), self: this, observerArgument, entries });
+	});
+	check("an observer is an instance of the native class", observer instanceof NativeIntersectionObserver && observer instanceof IntersectionObserver);
+	check("an observer has no method of its own", !Object.getOwnPropertyNames(observer).some(name => ["observe", "unobserve", "disconnect"].includes(name)));
+	const first = new StubElement(), second = new StubElement(), hidden = new StubElement(0);
+	observer.observe(first);
+	observer.observe(second);
+	observer.observe(first);
+	observer.observe(hidden);
+	check("the native observe() is still called", observer.observed.size === 3);
+	loadDeferredContent();
+	check("the observer is called once with each target it observes", calls.length === 1 && sameTargets(calls[0].targets, [first, second]));
+	check("the observer is called as the page would be called", calls[0].self === observer && calls[0].observerArgument === observer);
+	check("the targets are reported as intersecting", calls[0].entries.every(entry => entry.isIntersecting && entry.intersectionRatio === 1));
+
+	calls.length = 0;
+	observer.unobserve(second);
+	loadDeferredContent();
+	check("an unobserved target is not reported", calls.length === 1 && sameTargets(calls[0].targets, [first]));
+
+	calls.length = 0;
+	observer.unobserve(first);
+	observer.unobserve(hidden);
+	loadDeferredContent();
+	check("an observer with no target is not called", calls.length === 0);
+
+	const later = new StubElement();
+	observer.observe(later);
+	loadDeferredContent();
+	check("an observer is still called for the targets it observes after it unobserved its last one",
+		calls.length === 1 && sameTargets(calls[0].targets, [later]));
+
+	calls.length = 0;
+	observer.disconnect();
+	loadDeferredContent();
+	check("a disconnected observer is not called", calls.length === 0);
+	check("the native disconnect() is still called", observer.observed.size === 0);
+}
+
+{
+	let called = false;
+	const observer = new IntersectionObserver(() => called = true);
+	observer.observe(new StubElement());
+	observer.disconnect();
+	loadDeferredContent();
+	check("an observer disconnected while it observes targets is not called", !called);
+}
+
+{
+	class LazyObserver extends IntersectionObserver {
+		isLazy() {
+			return true;
+		}
+	}
+	const targets = [];
+	const observer = new LazyObserver(entries => entries.forEach(entry => targets.push(entry.target)));
+	const target = new StubElement();
+	observer.observe(target);
+	check("a class extending IntersectionObserver keeps its own methods", observer instanceof LazyObserver && observer.isLazy && observer.isLazy());
+	loadDeferredContent();
+	check("an instance of a class extending IntersectionObserver is called", sameTargets(targets, [target]));
+	observer.disconnect();
+}
+
+{
+	const targets = [];
+	const observer = new IntersectionObserver(entries => entries.forEach(entry => targets.push(entry.target)));
+	const target = new StubElement();
+	observer.observe(target);
+	observer.unobserve(target);
+	observer.observe(target);
+	loadDeferredContent();
+	check("a target observed again after it was unobserved is reported", sameTargets(targets, [target]));
+	targets.length = 0;
+	observer.disconnect();
+	observer.observe(target);
+	loadDeferredContent();
+	check("a target observed again after a disconnection is reported", sameTargets(targets, [target]));
+	observer.disconnect();
+}
+
+{
+	let error;
+	try {
+		IntersectionObserver.prototype.observe.call({}, new StubElement());
+	} catch (thrownError) {
+		error = thrownError;
+	}
+	check("an error thrown by the native method is thrown to the caller", error instanceof TypeError);
+}
+
+// the observers are only called in the top window, so a frame does not record them
+{
+	const top = globalThis.top;
+	globalThis.top = {};
+	globalThis.IntersectionObserver = NativeIntersectionObserver;
+	new Function(await Deno.readTextFile(HOOK_PATH))();
+	check("the hook leaves IntersectionObserver alone in a frame", globalThis.IntersectionObserver === NativeIntersectionObserver);
+	globalThis.top = top;
+}
+
+console.log(failures ? `\n${failures} check(s) FAILED` : "\nall checks passed");
+Deno.exit(failures ? 1 : 0);
+
+function loadDeferredContent() {
+	globalThis.document.dispatchEvent(new globalThis.CustomEvent(LOAD_DEFERRED_CONTENT_START_EVENT, { detail: "{}" }));
+	globalThis.document.dispatchEvent(new globalThis.CustomEvent(LOAD_DEFERRED_CONTENT_END_EVENT));
+}
+
+function sameTargets(targets, expectedTargets) {
+	return targets.length === expectedTargets.length && targets.every((target, index) => target === expectedTargets[index]);
+}
+
+function check(label, condition) {
+	if (!condition) {
+		failures++;
+	}
+	console.log((condition ? "PASS" : "FAIL") + " " + label);
+}
+
+// the stub models only what the hook touches while it installs itself and while it loads deferred
+// content in a top window whose content fits in the viewport; it is deliberately not a DOM
+function StubElement(size = 10) {
+	this.size = size;
+}
+
+function installStubs() {
+	class StubIntersectionObserver {
+		constructor(callback) {
+			if (typeof callback != "function") {
+				throw new TypeError("The callback provided as parameter 1 is not a function.");
+			}
+			this.observed = new Set();
+		}
+		observe(target) {
+			if (!(this instanceof StubIntersectionObserver)) {
+				throw new TypeError("Illegal invocation");
+			}
+			this.observed.add(target);
+		}
+		unobserve(target) {
+			this.observed.delete(target);
+		}
+		disconnect() {
+			this.observed.clear();
+		}
+	}
+	class StubDocument {
+		constructor() {
+			this.listeners = new Map();
+			this.documentElement = {};
+			this.scrollingElement = Object.create({
+				clientHeight: 100, clientWidth: 100, scrollHeight: 100, scrollWidth: 100,
+				getBoundingClientRect() { return { top: 0, left: 0, width: 100, height: 100 }; }
+			});
+			this.fonts = { add() { }, delete() { return true; }, clear() { }, forEach() { } };
+		}
+		addEventListener(type, listener) {
+			if (!this.listeners.has(type)) {
+				this.listeners.set(type, new Set());
+			}
+			this.listeners.get(type).add(listener);
+		}
+		removeEventListener(type, listener) {
+			if (this.listeners.has(type)) {
+				this.listeners.get(type).delete(listener);
+			}
+		}
+		dispatchEvent(event) {
+			Array.from(this.listeners.get(event.type) || []).forEach(listener => listener(event));
+			return true;
+		}
+		querySelectorAll() {
+			return [];
+		}
+	}
+	StubElement.prototype.attachShadow = function () { return {}; };
+	StubElement.prototype.getBoundingClientRect = function () {
+		return { top: 0, left: 0, width: this.size, height: this.size };
+	};
+	globalThis.Element = StubElement;
+	globalThis.Image = class Image { };
+	globalThis.IntersectionObserver = StubIntersectionObserver;
+	globalThis.CSSStyleSheet = class CSSStyleSheet { };
+	globalThis.CustomEvent = class CustomEvent {
+		constructor(type, init = {}) {
+			this.type = type;
+			this.detail = init.detail;
+		}
+	};
+	globalThis.Event = class Event { constructor(type) { this.type = type; } };
+	globalThis.UIEvent = globalThis.Event;
+	globalThis.screen = { width: 0, height: 0 };
+	globalThis.fetch = () => Promise.reject(new Error("the hook test makes no request"));
+	globalThis.window = globalThis;
+	globalThis.top = globalThis;
+	globalThis.document = new StubDocument();
+	return StubIntersectionObserver;
+}

exec
/run/current-system/sw/bin/zsh -lc 'find .. -name AGENTS.md -o -name AGENTS.override.md; ls -la; cat package.json; git diff b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7 -- processors/hooks/content/content-hooks-frames.js; git diff b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7 -- processors/hooks/content/content-hooks-frames-web.js' in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
../SingleFile/AGENTS.md
total 112
drwxr-xr-x 1 at at   620 Oct 12 00:26 .
drwxr-xr-x 1 at at    52 Oct 12 00:18 ..
drwxr-x--- 1 at at   212 Oct 12 00:33 .git
drwxr-x--- 1 at at    18 Oct 12 00:18 .github
-rw-r----- 1 at at    92 Oct 12 00:17 .gitignore
drwxr-xr-x 1 at at    54 Oct 12 00:18 .stfolder
-rw-r----- 1 at at 34523 Sep  4 22:25 LICENSE
drwxr-x--- 1 at at   158 Oct 12 00:25 core
drwxr-x--- 1 at at    92 Oct 12 00:18 css-tree-build
drwxr-x--- 1 at at    54 Oct 12 00:18 doc
-rw-r----- 1 at at  1196 Oct 12 00:17 eslint.config.mjs
drwxr-x--- 1 at at   652 Oct 12 00:18 modules
drwxr-xr-x 1 at at   146 Oct 12 00:26 node_modules
-rw-r----- 1 at at 32458 Oct 12 00:17 package-lock.json
-rw-r----- 1 at at  1058 Oct 12 00:17 package.json
drwxr-x--- 1 at at    76 Oct 12 00:18 processors
-rw-r----- 1 at at  1169 Sep  4 22:25 single-file-archive.js
-rw-r----- 1 at at  1786 Oct 12 00:17 single-file-bootstrap.js
-rw-r----- 1 at at  2302 Sep  4 22:25 single-file-editor-helper.js
-rw-r----- 1 at at  1090 Sep  4 22:25 single-file-frames.js
-rw-r----- 1 at at  1084 Sep  4 22:25 single-file-hooks-frames.js
-rw-r----- 1 at at  2924 Oct 12 00:17 single-file-infobar.js
-rw-r----- 1 at at  4862 Oct 12 00:17 single-file.js
drwxr-x--- 1 at at    64 Oct 12 00:18 test
drwxr-x--- 1 at at   258 Oct 12 00:18 vendor
drwxr-x--- 1 at at   170 Oct 12 00:18 zip-build
{
	"name": "single-file-core",
	"version": "1.6.28",
	"description": "SingleFile Core",
	"author": "Gildas Lormeau",
	"license": "AGPL-3.0-or-later",
	"files": [
		"*.js",
		"core/",
		"modules/",
		"processors/",
		"vendor/",
		"test/fixtures/*.html",
		"test/fixtures/README.md"
	],
	"scripts": {
		"test": "deno run --allow-read --allow-run test/run.js",
		"bump-patch": "npm version patch --no-git-tag-version && npm run bump-commit",
		"bump-minor": "npm version minor --no-git-tag-version && npm run bump-commit",
		"bump-major": "npm version major --no-git-tag-version && npm run bump-commit",
		"bump-commit": "git commit -m \"bump up version\" package.json package-lock.json"
	},
	"repository": {
		"type": "git",
		"url": "git+https://github.com/gildas-lormeau/single-file-core.git"
	},
	"bugs": {
		"url": "https://github.com/gildas-lormeau/single-file-core/issues"
	},
	"homepage": "https://github.com/gildas-lormeau/single-file-core#readme",
	"devDependencies": {
		"@eslint/js": "^9.39.5",
		"eslint": "^10.9.1",
		"happy-dom": "^20.14.5"
	}
}
diff --git a/processors/hooks/content/content-hooks-frames.js b/processors/hooks/content/content-hooks-frames.js
index cb0b6da..b957ac1 100644
--- a/processors/hooks/content/content-hooks-frames.js
+++ b/processors/hooks/content/content-hooks-frames.js
@@ -35,65 +35,14 @@ const BLOCK_STORAGE_START_EVENT = "single-file-block-storage-start";
 const BLOCK_STORAGE_END_EVENT = "single-file-block-storage-end";
 const LOAD_IMAGE_EVENT = "single-file-load-image";
 const IMAGE_LOADED_EVENT = "single-file-image-loaded";
-const NEW_FONT_FACE_EVENT = "single-file-new-font-face";
-const DELETE_FONT_EVENT = "single-file-delete-font";
-const CLEAR_FONTS_EVENT = "single-file-clear-fonts";
-const NEW_WORKLET_EVENT = "single-file-new-worklet";
-const FONT_FACE_PROPERTY_NAME = "_singleFile_fontFaces";
-const WORKLET_PROPERTY_NAME = "_singleFile_worklets";
+const GET_FONTS_REQUEST_EVENT = "single-file-request-get-fonts";
+const GET_FONTS_RESPONSE_EVENT = "single-file-response-get-fonts";
+const GET_WORKLETS_REQUEST_EVENT = "single-file-request-get-worklets";
+const GET_WORKLETS_RESPONSE_EVENT = "single-file-response-get-worklets";
 
 const CustomEvent = globalThis.CustomEvent;
 const document = globalThis.document;
-const Document = globalThis.Document;
 const JSON = globalThis.JSON;
-const MutationObserver = globalThis.MutationObserver;
-
-let fontFaces, worklets;
-if (globalThis.window[FONT_FACE_PROPERTY_NAME]) {
-	fontFaces = globalThis.window[FONT_FACE_PROPERTY_NAME];
-} else {
-	fontFaces = globalThis.window[FONT_FACE_PROPERTY_NAME] = new Map();
-}
-if (globalThis.window[WORKLET_PROPERTY_NAME]) {
-	worklets = globalThis.window[WORKLET_PROPERTY_NAME];
-} else {
-	worklets = globalThis.window[WORKLET_PROPERTY_NAME] = new Map();
-}
-
-init();
-new MutationObserver(init).observe(document, { childList: true });
-
-function init() {
-	if (document instanceof Document) {
-		document.addEventListener(NEW_FONT_FACE_EVENT, onNewFontFace);
-		document.addEventListener(DELETE_FONT_EVENT, onDeleteFont);
-		document.addEventListener(CLEAR_FONTS_EVENT, onClearFonts);
-		document.addEventListener(NEW_WORKLET_EVENT, onNewWorklet);
-	}
-}
-
-function onNewFontFace(event) {
-	const detail = event.detail;
-	const key = Object.assign({}, detail);
-	delete key.src;
-	fontFaces.set(JSON.stringify(key), detail);
-}
-
-function onDeleteFont(event) {
-	const detail = event.detail;
-	const key = Object.assign({}, detail);
-	delete key.src;
-	fontFaces.delete(JSON.stringify(key));
-}
-
-function onClearFonts() {
-	fontFaces.clear();
-}
-
-function onNewWorklet(event) {
-	const detail = event.detail;
-	worklets.set(detail.moduleURL, detail);
-}
 
 export {
 	getFontsData,
@@ -105,12 +54,39 @@ export {
 	IMAGE_LOADED_EVENT
 };
 
-function getFontsData() {
-	return Array.from(fontFaces.values());
+// the fonts and the worklets are recorded in the page world of each document, which is asked for them
+// only when a capture needs them, so nothing in this world has to listen to the page before
+function getFontsData(doc = document) {
+	return requestPageData(doc, GET_FONTS_REQUEST_EVENT, GET_FONTS_RESPONSE_EVENT);
 }
 
-function getWorkletsData() {
-	return Array.from(worklets.values());
+function getWorkletsData(doc = document) {
+	return requestPageData(doc, GET_WORKLETS_REQUEST_EVENT, GET_WORKLETS_RESPONSE_EVENT);
+}
+
+// the page world answers with objects rather than JSON, which it would build with the page's own
+// prototypes, and they are copied here
+function requestPageData(doc, requestEventName, responseEventName) {
+	let data = [];
+	if (doc && typeof doc.dispatchEvent == "function") {
+		const onResponse = event => {
+			try {
+				data = Array.from(event.detail || [], item => Object.assign({}, item));
+				// eslint-disable-next-line no-unused-vars
+			} catch (error) {
+				// ignored
+			}
+		};
+		doc.addEventListener(responseEventName, onResponse);
+		try {
+			doc.dispatchEvent(new CustomEvent(requestEventName));
+			// eslint-disable-next-line no-unused-vars
+		} catch (error) {
+			// ignored
+		}
+		doc.removeEventListener(responseEventName, onResponse);
+	}
+	return data;
 }
 
 function loadDeferredContentStart(options) {
diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
index 832f2bc..24d5a8e 100644
--- a/processors/hooks/content/content-hooks-frames-web.js
+++ b/processors/hooks/content/content-hooks-frames-web.js
@@ -46,11 +46,13 @@
 	const UNREGISTER_GET_ADOPTED_STYLESHEETS_REQUEST_EVENT = "single-file-unregister-request-get-adopted-stylesheets";
 	const GET_ADOPTED_STYLESHEETS_RESPONSE_EVENT = "single-file-response-get-adopted-stylesheets";
 	const CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT = "single-file-clear-adopted-stylesheets-cache";
-	const NEW_FONT_FACE_EVENT = "single-file-new-font-face";
-	const DELETE_FONT_EVENT = "single-file-delete-font";
-	const CLEAR_FONTS_EVENT = "single-file-clear-fonts";
-	const NEW_WORKLET_EVENT = "single-file-new-worklet";
+	const GET_FONTS_REQUEST_EVENT = "single-file-request-get-fonts";
+	const GET_FONTS_RESPONSE_EVENT = "single-file-response-get-fonts";
+	const GET_WORKLETS_REQUEST_EVENT = "single-file-request-get-worklets";
+	const GET_WORKLETS_RESPONSE_EVENT = "single-file-response-get-worklets";
 	const BOOTSTRAP_EVENT = "single-file-bootstrap";
+	const DOCUMENT_OPEN_EVENT = "single-file-document-open";
+	const DOCUMENT_OPEN_METHOD_NAMES = ["open", "write", "writeln"];
 	const FONT_STYLE_PROPERTIES = {
 		family: "font-family",
 		ascentOverride: "ascent-override",
@@ -89,12 +91,19 @@
 	const Uint8Array = globalThis.Uint8Array;
 	const btoa = globalThis.btoa;
 	const JSON = globalThis.JSON;
-	const MutationObserver = globalThis.MutationObserver;
 	const URL = globalThis.URL;
 	const CSSStyleSheet = globalThis.CSSStyleSheet;
+	const ArrayBuffer = globalThis.ArrayBuffer;
+	const WeakRef = globalThis.WeakRef;
+	const FinalizationRegistry = globalThis.FinalizationRegistry;
+	const queueMicrotask = globalThis.queueMicrotask;
 
-	const observers = new Map();
-	const observedElements = new Map();
+	// the observers and their targets are referenced weakly, so recording what a page observes does
+	// not keep alive an observer or a target the page has dropped
+	const observers = new Set();
+	const observersData = new WeakMap();
+	const fontFaces = new Map();
+	const worklets = new Map();
 
 	let dispatchScrollEvent;
 	let adoptedStylesheetsData = new WeakMap();
@@ -102,7 +111,7 @@
 	const shadowRootsData = new WeakMap();
 
 	init();
-	new MutationObserver(init).observe(document, { childList: true });
+	hookDocumentOpen();
 
 	function init() {
 		document.addEventListener(LOAD_DEFERRED_CONTENT_START_EVENT, onLoadDeferredContentStart);
@@ -121,7 +130,57 @@
 		document.addEventListener(FETCH_REQUEST_EVENT, onFetchRequest);
 		document.addEventListener(GET_ADOPTED_STYLESHEETS_REQUEST_EVENT, getAdoptedStylesheetsListener);
 		document.addEventListener(CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT, clearAdoptedStylesheetsCache);
+		document.addEventListener(GET_FONTS_REQUEST_EVENT, onGetFontsRequest);
+		document.addEventListener(GET_WORKLETS_REQUEST_EVENT, onGetWorkletsRequest);
 		document.addEventListener(BOOTSTRAP_EVENT, onBootstrap);
+		document.addEventListener(DOCUMENT_OPEN_EVENT, onDocumentOpen);
+	}
+
+	function onDocumentOpen() {
+		queueMicrotask(init);
+	}
+
+	// opening a document removes every listener of the document and of the window. open() always
+	// does it, and write() and writeln() do it when the document is not being parsed, so these calls
+	// are announced on the document they open, to the listeners of every world, which add themselves
+	// back once the call has returned, rather than observing the document until a capture needs them
+	function hookDocumentOpen() {
+		DOCUMENT_OPEN_METHOD_NAMES.forEach(methodName => {
+			let prototype = Object.getPrototypeOf(document);
+			while (prototype && !Object.prototype.hasOwnProperty.call(prototype, methodName)) {
+				prototype = Object.getPrototypeOf(prototype);
+			}
+			if (prototype) {
+				hookMethod(prototype, methodName, function (method, args) {
+					if (methodName == "open" || this.readyState != "loading" || !this.currentScript) {
+						try {
+							this.dispatchEvent(new CustomEvent(DOCUMENT_OPEN_EVENT));
+							// eslint-disable-next-line no-unused-vars
+						} catch (error) {
+							// ignored
+						}
+					}
+					return method.apply(this, args);
+				});
+			}
+		});
+	}
+
+	function hookMethod(target, methodName, hook) {
+		const method = target[methodName];
+		if (typeof method == "function") {
+			target[methodName] = function () {
+				try {
+					return hook.call(this, method, arguments);
+				} catch (error) {
+					error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
+					throw error;
+				}
+			};
+			target[methodName].toString = function () { return "function " + methodName + "() { [native code] }"; };
+			setFunctionName(target[methodName], methodName);
+			Object.defineProperty(target[methodName], "length", { value: method.length, configurable: true });
+		}
 	}
 
 	function onLoadDeferredContentStart(event) {
@@ -341,11 +400,13 @@
 			dispatchResizeEvent();
 			const docBoundingRect = scrollingElement.getBoundingClientRect();
 			if (globalThis.window == globalThis.window.top) {
-				[...observers].forEach(([intersectionObserver, observer]) => {
-					const getBoundingClientRectDefined = observer.options && observer.options.root && observer.options.root.getBoundingClientRect;
-					const rootBoundingRect = getBoundingClientRectDefined && observer.options.root.getBoundingClientRect();
-					const targetElements = observedElements.get(intersectionObserver);
-					if (targetElements) {
+				[...observers].forEach(observerReference => {
+					const intersectionObserver = observerReference.deref();
+					const observer = intersectionObserver && observersData.get(intersectionObserver);
+					const targetElements = observer ? [...observer.targetElements].map(targetReference => targetReference.deref()).filter(targetElement => targetElement) : [];
+					if (targetElements.length) {
+						const getBoundingClientRectDefined = observer.options && observer.options.root && observer.options.root.getBoundingClientRect;
+						const rootBoundingRect = getBoundingClientRectDefined && observer.options.root.getBoundingClientRect();
 						const params = targetElements.map(target => {
 							const boundingClientRect = target.getBoundingClientRect();
 							const isIntersecting = true;
@@ -410,7 +471,7 @@
 				const result = addModule.apply(globalThis.CSS.paintWorklet, arguments);
 				const options = arguments[1];
 				moduleURL = new URL(moduleURL, document.baseURI).href;
-				document.dispatchEvent(new CustomEvent(NEW_WORKLET_EVENT, { detail: { moduleURL, options } }));
+				worklets.set(moduleURL, { moduleURL, options });
 				return result;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
@@ -428,8 +489,8 @@
 				if (!new.target) {
 					return origFontFace();
 				}
-				const fontFace = new origFontFace(family, source, ...args);
-				getDetailObject(fontFace, source).then(detail => document.dispatchEvent(new CustomEvent(NEW_FONT_FACE_EVENT, { detail })));
+				const fontFace = Reflect.construct(origFontFace, [family, source, ...args], new.target);
+				addFontFace(fontFace, source);
 				return fontFace;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
@@ -442,8 +503,9 @@
 		const deleteFont = document.fonts.delete;
 		document.fonts.delete = function (fontFace) {
 			try {
-				getDetailObject(fontFace).then(detail => document.dispatchEvent(new CustomEvent(DELETE_FONT_EVENT, { detail })));
-				return deleteFont.call(document.fonts, fontFace);
+				const result = deleteFont.call(document.fonts, fontFace);
+				fontFaces.delete(JSON.stringify(getFontDescriptors(fontFace)));
+				return result;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
 				throw error;
@@ -454,7 +516,7 @@
 		const clearFonts = document.fonts.clear;
 		document.fonts.clear = function () {
 			try {
-				document.dispatchEvent(new CustomEvent(CLEAR_FONTS_EVENT));
+				fontFaces.clear();
 				return clearFonts.call(document.fonts);
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
@@ -465,64 +527,63 @@
 		setFunctionName(document.fonts.clear, "clear");
 	}
 
-	if (globalThis.IntersectionObserver) {
+	// observers are only recorded here, in the top window, where deferred content is loaded by calling
+	// them with every target they observe. The observe(), unobserve() and disconnect() methods are
+	// replaced once on the prototype instead of on each instance, and an observer stays recorded when
+	// its last target is unobserved, so that the targets it observes later are not missed
+	if (globalThis.window == globalThis.top && globalThis.IntersectionObserver && WeakRef && FinalizationRegistry) {
 		const origIntersectionObserver = globalThis.IntersectionObserver;
+		const intersectionObserverPrototype = origIntersectionObserver.prototype;
+		const observersRegistry = new FinalizationRegistry(observerReference => observers.delete(observerReference));
+		const targetsRegistry = new FinalizationRegistry(({ targetElements, targetReference }) => targetElements.delete(targetReference));
 		globalThis.IntersectionObserver = function IntersectionObserver(callback) {
 			try {
-				const intersectionObserver = new origIntersectionObserver(...arguments);
-				const observeIntersection = origIntersectionObserver.prototype.observe || intersectionObserver.observe;
-				const unobserveIntersection = origIntersectionObserver.prototype.unobserve || intersectionObserver.unobserve;
-				const options = arguments[1];
-				if (observeIntersection) {
-					intersectionObserver.observe = function (targetElement) {
-						try {
-							let targetElements = observedElements.get(intersectionObserver);
-							if (!targetElements) {
-								targetElements = [];
-								observedElements.set(intersectionObserver, targetElements);
-							}
-							targetElements.push(targetElement);
-							return observeIntersection.call(intersectionObserver, targetElement);
-						} catch (error) {
-							error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
-							throw error;
-						}
-					};
-					intersectionObserver.observe.toString = function () { return "function observe() { [native code] }"; };
-					setFunctionName(intersectionObserver.observe, "observe");
-				}
-				if (unobserveIntersection) {
-					intersectionObserver.unobserve = function (targetElement) {
-						try {
-							let targetElements = observedElements.get(intersectionObserver);
-							if (targetElements) {
-								targetElements = targetElements.filter(element => element != targetElement);
-								if (targetElements.length) {
-									observedElements.set(intersectionObserver, targetElements);
-								} else {
-									observedElements.delete(intersectionObserver);
-									observers.delete(intersectionObserver);
-								}
-							}
-							return unobserveIntersection.call(intersectionObserver, targetElement);
-						} catch (error) {
-							error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
-							throw error;
-						}
-					};
-					intersectionObserver.unobserve.toString = function () { return "function unobserve() { [native code] }"; };
-					setFunctionName(intersectionObserver.unobserve, "unobserve");
-				}
-				observers.set(intersectionObserver, { callback, options });
+				const intersectionObserver = Reflect.construct(origIntersectionObserver, arguments, new.target || origIntersectionObserver);
+				const observerReference = new WeakRef(intersectionObserver);
+				observers.add(observerReference);
+				observersRegistry.register(intersectionObserver, observerReference);
+				observersData.set(intersectionObserver, { callback, options: arguments[1], targetElements: new Set(), targetReferences: new WeakMap() });
 				return intersectionObserver;
 			} catch (error) {
 				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
 				throw error;
 			}
 		};
-		globalThis.IntersectionObserver.prototype = origIntersectionObserver.prototype;
+		globalThis.IntersectionObserver.prototype = intersectionObserverPrototype;
 		globalThis.IntersectionObserver.toString = function () { return "function IntersectionObserver() { [native code] }"; };
 		setFunctionName(globalThis.IntersectionObserver, "IntersectionObserver");
+		hookIntersectionObserverMethod(intersectionObserverPrototype, "observe", (observer, targetElement) => {
+			if (!observer.targetReferences.has(targetElement)) {
+				const targetReference = new WeakRef(targetElement);
+				observer.targetReferences.set(targetElement, targetReference);
+				observer.targetElements.add(targetReference);
+				targetsRegistry.register(targetElement, { targetElements: observer.targetElements, targetReference }, targetReference);
+			}
+		});
+		hookIntersectionObserverMethod(intersectionObserverPrototype, "unobserve", (observer, targetElement) => {
+			const targetReference = observer.targetReferences.get(targetElement);
+			if (targetReference) {
+				observer.targetReferences.delete(targetElement);
+				observer.targetElements.delete(targetReference);
+				targetsRegistry.unregister(targetReference);
+			}
+		});
+		hookIntersectionObserverMethod(intersectionObserverPrototype, "disconnect", observer => {
+			observer.targetElements.forEach(targetReference => targetsRegistry.unregister(targetReference));
+			observer.targetElements.clear();
+			observer.targetReferences = new WeakMap();
+		});
+	}
+
+	function hookIntersectionObserverMethod(prototype, methodName, updateObserver) {
+		hookMethod(prototype, methodName, function (method, args) {
+			const result = method.apply(this, args);
+			const observer = observersData.get(this);
+			if (observer) {
+				updateObserver(observer, args[0]);
+			}
+			return result;
+		});
 	}
 
 	const originalReplaceSync = CSSStyleSheet.prototype.replaceSync;
@@ -631,24 +692,61 @@
 		adoptedStylesheetsTexts = new WeakMap();
 	}
 
-	async function getDetailObject(fontFace, src) {
-		const detail = {};
+	function onGetFontsRequest() {
+		const fontsData = [...fontFaces.values()].map(fontData => {
+			if (fontData.source instanceof Uint8Array) {
+				fontData.source = "url(data:application/octet-stream;base64," + getBase64(fontData.source) + ")";
+			}
+			return Object.assign({}, fontData.descriptors, { src: fontData.source });
+		});
+		document.dispatchEvent(new CustomEvent(GET_FONTS_RESPONSE_EVENT, { detail: fontsData }));
+	}
+
+	function onGetWorkletsRequest() {
+		document.dispatchEvent(new CustomEvent(GET_WORKLETS_RESPONSE_EVENT, { detail: [...worklets.values()] }));
+	}
+
+	// the face is recorded while the page waits for the constructor, so nothing thrown here may reach
+	// the page: a detached buffer, for example, cannot be copied
+	function addFontFace(fontFace, source) {
+		try {
+			const descriptors = getFontDescriptors(fontFace);
+			fontFaces.set(JSON.stringify(descriptors), { descriptors, source: getFontSource(source) });
+			// eslint-disable-next-line no-unused-vars
+		} catch (error) {
+			// ignored
+		}
+	}
+
+	function getFontDescriptors(fontFace) {
+		const descriptors = {};
 		Object.keys(FONT_STYLE_PROPERTIES).forEach(descriptor => {
 			const value = fontFace[descriptor];
 			if (typeof value == "string" && value && value.toLowerCase() != FONT_FACE_DEFAULT_VALUES[descriptor]) {
-				detail[FONT_STYLE_PROPERTIES[descriptor]] = value;
+				descriptors[FONT_STYLE_PROPERTIES[descriptor]] = value;
 			}
 		});
-		detail.src = src;
-		if (detail.src instanceof ArrayBuffer) {
-			const bytes = new Uint8Array(detail.src);
-			let content = "";
-			for (let offset = 0; offset < bytes.length; offset += 8192) {
-				content += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
-			}
-			detail.src = "url(data:application/octet-stream;base64," + btoa(content) + ")";
+		return descriptors;
+	}
+
+	// a binary source is copied when the face is created, because the page can detach or reuse its
+	// buffer afterwards, and it is encoded only when a capture asks for it
+	function getFontSource(source) {
+		if (ArrayBuffer.isView(source)) {
+			return new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice();
+		} else if (source instanceof ArrayBuffer || Object.prototype.toString.call(source) == "[object ArrayBuffer]") {
+			return new Uint8Array(source).slice();
+		} else {
+			return source;
 		}
-		return detail;
+	}
+
+	function getBase64(bytes) {
+		let content = "";
+		for (let offset = 0; offset < bytes.length; offset += 8192) {
+			content += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
+		}
+		return btoa(content);
 	}
 
 	function setFunctionName(fn, name) {

exec
/run/current-system/sw/bin/zsh -lc "cat test/run.js; cat test/capture/content-scripts-load.js; git diff b910278 -- test/capture/dom.js; cat test/sfz-harness/document-open-hook.js; sed -n '1,260p' processors/frame-tree/content/content-frame-tree.js; cat single-file-bootstrap.js; sed -n '120,290p' core/helper.js" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
// Runs every suite under test/, so that adding one means adding a file rather than editing a chain
// of shell commands. Two failure modes are worth naming, because this exists to remove the first
// without introducing the second: a suite nobody added to a hand-written list is never run and
// nobody notices, and a runner that takes every file it finds runs a scratch file that was never a
// test — single-file-tests did exactly that inside a release gate. So the files that are NOT suites
// are named below and anything else in these directories is run, which fails loudly rather than
// quietly. Keep this list in step when a helper or a tool is added.
//
// Unlike the chain it replaces, one red suite no longer hides the nineteen behind it: everything
// runs, and the summary says what failed.
//
//   deno run --allow-read --allow-run test/run.js            every suite
//   deno run --allow-read --allow-run test/run.js cap font   suites whose path matches an argument
//   deno run --allow-read --allow-run test/run.js --verbose  with the output of the suites that pass

const SUITE_DIRECTORIES = ["sfz-harness", "capture"];
const NOT_SUITES = [
	"sfz-harness/common.js",
	"sfz-harness/dom-stub.js",
	"sfz-harness/gen-e2e-page.js",
	"sfz-harness/search-triggers.js",
	"sfz-harness/smoke.js",
	"capture/common.js",
	"capture/dom.js"
];

const verbose = Deno.args.includes("--verbose");
const filters = Deno.args.filter(argument => !argument.startsWith("--"));
const suites = await findSuites();
const selected = filters.length ? suites.filter(suite => filters.some(filter => suite.includes(filter))) : suites;

if (!selected.length) {
	console.log(filters.length ? `no suite matches ${filters.join(", ")}` : "no suite found");
	Deno.exit(1);
}

let checksPassed = 0, checksFailed = 0;
const failures = [];
for (const suite of selected) {
	const result = await runSuite(suite);
	checksPassed += result.passed;
	checksFailed += result.failed;
	if (result.ok) {
		console.log(`PASS ${suite}${result.passed ? ` (${result.passed} checks)` : ""}`);
		if (verbose) {
			console.log(indent(result.output));
		}
	} else {
		failures.push(suite);
		console.log(`FAIL ${suite}${result.failed ? ` (${result.failed} of ${result.passed + result.failed} checks)` : ` (exit ${result.code})`}`);
		// a suite that fails a check has already said which one; a suite that crashed has not, and
		// its output is the only thing that explains the exit code
		console.log(indent(result.failed ? result.failedLines : result.output));
	}
}

const skipped = NOT_SUITES.length;
console.log(`\n${selected.length} suites, ${checksPassed + checksFailed} checks, ${skipped} files skipped as tools or helpers`);
if (failures.length) {
	console.log(`FAILED: ${failures.join(", ")}`);
	Deno.exit(1);
}
console.log("all suites passed");

async function findSuites() {
	const found = [];
	for (const directory of SUITE_DIRECTORIES) {
		const names = [];
		for await (const entry of Deno.readDir(new URL(directory + "/", import.meta.url))) {
			if (entry.isFile && entry.name.endsWith(".js")) {
				names.push(entry.name);
			}
		}
		names.sort();
		for (const name of names) {
			const path = directory + "/" + name;
			if (!NOT_SUITES.includes(path)) {
				found.push(path);
			}
		}
	}
	return found;
}

async function runSuite(suite) {
	const command = new Deno.Command(Deno.execPath(), {
		// --allow-env is for happy-dom, which pulls ws, whose buffer-util.js reads process.env at
		// module scope. Nothing in a suite needs it; widen no further than this.
		args: ["run", "--allow-read", "--allow-env", new URL(suite, import.meta.url).pathname],
		stdout: "piped",
		stderr: "piped"
	});
	const { code, stdout, stderr } = await command.output();
	const decoder = new TextDecoder();
	const output = (decoder.decode(stdout) + decoder.decode(stderr)).trimEnd();
	// the space matters: a suite ends on a bare "FAILED" line, which is a verdict and not a check
	const lines = output.split("\n");
	const failedLines = lines.filter(line => line.startsWith("FAIL ")).join("\n");
	return {
		code,
		ok: code === 0,
		output,
		failedLines,
		passed: lines.filter(line => line.startsWith("PASS ")).length,
		failed: lines.filter(line => line.startsWith("FAIL ")).length
	};
}

function indent(text) {
	return text.split("\n").map(line => "  " + line).join("\n");
}
// single-file-frames.js is loaded in every frame of every page, and single-file-bootstrap.js in every
// top window, long before anything is saved and on pages that never are. They used to observe the
// document as soon as they were evaluated, three observers per bundle, so that the listeners a call
// to document.open() removes were added back. The page-world hook now announces the calls that reopen
// the document, and the frame tree adds its listeners back after them: the one that answers a parent
// frame, which an automatic save relies on since it injects nothing, and the one a user script
// registers through. Loading the scripts creates no observer.
import "./dom.js";
import { Window } from "npm:happy-dom@20.14.5";

const DOCUMENT_OPEN_EVENT = "single-file-document-open";
const USER_SCRIPT_INIT_EVENT = "single-file-user-script-init";

let failures = 0, mutationObservers = 0;
const addedListeners = new Map();

const window = new Window();
globalThis.document = window.document;
globalThis.MutationObserver = class {
	constructor() {
		mutationObservers++;
	}
	observe() { }
	disconnect() { }
};
const { addEventListener } = globalThis;
globalThis.addEventListener = (type, listener, options) => {
	addedListeners.set(type, (addedListeners.get(type) || 0) + 1);
	return addEventListener(type, listener, options);
};

await import("../../single-file-frames.js");
check("loading the frame scripts creates no MutationObserver", mutationObservers === 0);
await import("../../single-file-bootstrap.js");
check("loading the bootstrap script creates no MutationObserver", mutationObservers === 0);

{
	const messageListeners = addedListeners.get("message");
	const userScriptListeners = addedListeners.get(USER_SCRIPT_INIT_EVENT);
	globalThis.document.dispatchEvent(new window.CustomEvent(DOCUMENT_OPEN_EVENT));
	check("the frame listener is not added back while the call that reopens the document runs", addedListeners.get("message") === messageListeners);
	await new Promise(resolve => setTimeout(resolve, 0));
	check("the frame listener is added back once the document is reopened", addedListeners.get("message") === messageListeners + 1);
	check("the user script listener is added back once the document is reopened", addedListeners.get(USER_SCRIPT_INIT_EVENT) === userScriptListeners + 1);
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nall checks passed");
Deno.exit(failures ? 1 : 0);

function check(label, condition) {
	if (!condition) {
		failures++;
	}
	console.log((condition ? "PASS" : "FAIL") + " " + label);
}
diff --git a/test/capture/dom.js b/test/capture/dom.js
index 34e48f8..6aff5de 100644
--- a/test/capture/dom.js
+++ b/test/capture/dom.js
@@ -1,7 +1,7 @@
-// Three modules read globals when they are evaluated, so every one of them has to exist before core
-// is imported: core/util.js captures DOMParser, and processors/hooks/content/content-hooks-frames.js
-// reads globalThis.window, then calls init() and new MutationObserver(init) at module scope. That
-// hook belongs to the page world and does nothing useful here; it only has to load without throwing.
+// Modules read globals when they are evaluated, so every one of them has to exist before core is
+// imported: core/util.js captures DOMParser, and processors/hooks/content/content-hooks-frames.js
+// captures Document, which it checks before asking the page world for the fonts and the worklets it
+// recorded. There is no page world here, so it gets no answer and reports none.
 // Import this module first and import single-file.js dynamically, the way common.js does.
 //
 // happy-dom rather than deno-dom, because core reads IDL properties and deno-dom implements almost
@@ -26,9 +26,9 @@ globalThis.window = globalThis;
 // by the DOMParser above, not to this window, and happy-dom answers for it all the same.
 globalThis.getComputedStyle = element => window.getComputedStyle(element);
 
-// happy-dom has a real MutationObserver, and that is the reason not to use it: the hook above
-// observes the document and re-runs init() on every mutation a capture makes. It has nothing to do
-// here, and the stub keeps it from being called once per mutation for the length of a capture.
+// happy-dom has a real MutationObserver, and that is the reason not to use it: the lazy loader
+// observes the document while it loads deferred content, which has nothing to do here, and the stub
+// keeps it from being called once per mutation for the length of a capture.
 // core reads the referrerPolicy IDL property, which a browser reflects "limited to only known values":
 // matched case-insensitively, never trimmed, and "" for anything else. Measured in Chrome on
 // "No-Referrer", " origin " and "bogus": "no-referrer", "", "". happy-dom returns the raw attribute
/*
 * Copyright 2010-2026 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 *
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or
 *   modify it under the terms of the GNU Affero General Public License
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 *
 *   The code in this file is distributed in the hope that it will be useful,
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU
 *   AGPL normally required by section 4, provided you include this license
 *   notice and a URL through which recipients can access the Corresponding
 *   Source.
 */

// The page-world hook answers the extension through listeners on the document, and opening a
// document removes every listener of the document and of the window: document.open() always does it,
// and write() or writeln() do it when the document is not being parsed. A self-extracting page
// displays itself that way. The hook used to observe the children of the document for as long as the
// page lived, to add its listeners back when they changed, so every page had an observer before
// anything was saved. It now announces these calls on the document they open, before the listeners
// are removed, and the listeners of every world add themselves back once the call has returned. The
// stub document below models the rules this turns on: reopening it removes its listeners, and
// write() reopens it unless it is being parsed.

const FETCH_SUPPORTED_REQUEST_EVENT = "single-file-request-fetch-supported";
const FETCH_SUPPORTED_RESPONSE_EVENT = "single-file-response-fetch-supported";
const DOCUMENT_OPEN_EVENT = "single-file-document-open";
const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);

let failures = 0, mutationObservers = 0, addedListeners = 0;

const StubDocument = installStubs();
const { open, write, writeln } = StubDocument.prototype;
new Function(await Deno.readTextFile(HOOK_PATH))();
const document = globalThis.document;

check("the hook creates no MutationObserver", mutationObservers === 0);
check("the hook answers a request once loaded", isAnswered());
["open", "write", "writeln"].forEach((methodName, index) => {
	const method = StubDocument.prototype[methodName];
	check(`the hook replaces ${methodName}()`, method !== [open, write, writeln][index]);
	check(`the replaced ${methodName}() still looks native`,
		method.toString() === `function ${methodName}() { [native code] }` && method.name === methodName && method.length === 0);
});

{
	let listenedWhenAnnounced;
	document.addEventListener(DOCUMENT_OPEN_EVENT, () => listenedWhenAnnounced = document.listeners.has(FETCH_SUPPORTED_REQUEST_EVENT));
	const result = document.open();
	check("open() returns what the native method returns", result === document);
	check("open() is announced while the listeners are still there", listenedWhenAnnounced === true);
	check("the listeners are removed by open() itself", !isAnswered());
	await nextMicrotask();
	check("the hook answers a request again once open() has returned", isAnswered());
	document.close();
}

{
	document.open();
	document.open();
	await nextMicrotask();
	check("the hook answers a request after open() is called on a document already opened", isAnswered());
	document.close();
}

{
	document.open();
	await nextMicrotask();
	const announcements = countAnnouncements(document);
	const listeners = addedListeners;
	document.currentScript = {};
	document.write("<p>");
	document.writeln("<p>");
	document.currentScript = null;
	await nextMicrotask();
	check("write() and writeln() from a script the document is parsing are not announced", announcements() === 0);
	check("and add no listener", addedListeners === listeners);
	document.close();
}

{
	document.write("<p>");
	await nextMicrotask();
	check("the hook answers a request after write() reopens a parsed document", isAnswered());
	document.close();
	document.writeln("<p>");
	await nextMicrotask();
	check("the hook answers a request after writeln() reopens a parsed document", isAnswered());
}

// a timer or an event handler can write while the document is loading, with no script being parsed
{
	document.readyState = "loading";
	document.write("<p>");
	await nextMicrotask();
	check("the hook answers a request after write() reopens a loading document from outside a script", isAnswered());
	document.close();
}

// a parent page can call these methods on the document of a frame, through its own prototype
{
	const otherDocument = new StubDocument();
	const announcements = countAnnouncements(otherDocument);
	const listeners = addedListeners;
	otherDocument.open();
	await nextMicrotask();
	check("reopening another document is announced on that document", announcements() === 1);
	check("and adds nothing to this one", addedListeners === listeners);
	otherDocument.close();
}

{
	document.failToListen = true;
	let error;
	try {
		document.open();
	} catch (thrownError) {
		error = thrownError;
	}
	document.failToListen = false;
	check("adding the listeners back cannot make the page's call throw", !error);
	await nextMicrotask();
	document.close();
}

{
	const xmlDocument = new StubDocument();
	xmlDocument.xml = true;
	let error;
	try {
		xmlDocument.open();
	} catch (thrownError) {
		error = thrownError;
	}
	check("an error thrown by the native method is thrown to the caller", error && error.name === "InvalidStateError");
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nall checks passed");
Deno.exit(failures ? 1 : 0);

function isAnswered() {
	let answered = false;
	const onResponse = () => answered = true;
	document.addEventListener(FETCH_SUPPORTED_RESPONSE_EVENT, onResponse);
	document.dispatchEvent(new globalThis.CustomEvent(FETCH_SUPPORTED_REQUEST_EVENT));
	document.removeEventListener(FETCH_SUPPORTED_RESPONSE_EVENT, onResponse);
	return answered;
}

function countAnnouncements(doc) {
	let count = 0;
	doc.addEventListener(DOCUMENT_OPEN_EVENT, () => count++);
	return () => count;
}

function nextMicrotask() {
	return new Promise(resolve => setTimeout(resolve, 0));
}

function check(label, condition) {
	if (!condition) {
		failures++;
	}
	console.log((condition ? "PASS" : "FAIL") + " " + label);
}

// the stub models only what the hook touches while it installs itself, and a document whose open(),
// write() and writeln() follow the rules above; it is deliberately not a DOM
function installStubs() {
	class StubDocumentBase {
		open() {
			if (this.xml) {
				const error = new Error("open() is not supported on XML documents");
				error.name = "InvalidStateError";
				throw error;
			}
			this.reopen();
			return this;
		}
		write() {
			if (!this.currentScript) {
				this.reopen();
			}
		}
		writeln() {
			this.write();
		}
		close() {
			this.readyState = "complete";
		}
	}
	class StubDocument extends StubDocumentBase {
		constructor() {
			super();
			this.listeners = new Map();
			this.readyState = "complete";
			this.currentScript = null;
			this.documentElement = {};
			this.fonts = { add() { }, delete() { return true; }, clear() { }, forEach() { } };
		}
		reopen() {
			this.listeners.clear();
			this.readyState = "loading";
		}
		addEventListener(type, listener) {
			if (this.failToListen) {
				throw new Error("the page broke addEventListener");
			}
			if (this == globalThis.document) {
				addedListeners++;
			}
			if (!this.listeners.has(type)) {
				this.listeners.set(type, new Set());
			}
			this.listeners.get(type).add(listener);
		}
		removeEventListener(type, listener) {
			if (this.listeners.has(type)) {
				this.listeners.get(type).delete(listener);
			}
		}
		dispatchEvent(event) {
			Array.from(this.listeners.get(event.type) || []).forEach(listener => listener(event));
			return true;
		}
		querySelectorAll() {
			return [];
		}
	}
	function StubElement() { }
	StubElement.prototype.attachShadow = function () { return {}; };
	globalThis.Element = StubElement;
	globalThis.CSSStyleSheet = class CSSStyleSheet { };
	globalThis.CustomEvent = class CustomEvent {
		constructor(type, init = {}) {
			this.type = type;
			this.detail = init.detail;
		}
	};
	globalThis.Event = class Event { constructor(type) { this.type = type; } };
	globalThis.UIEvent = globalThis.Event;
	globalThis.screen = { width: 0, height: 0 };
	globalThis.MutationObserver = class MutationObserver {
		constructor() { mutationObservers++; }
		observe() { }
	};
	globalThis.fetch = () => Promise.reject(new Error("the hook test makes no request"));
	globalThis.document = new StubDocument();
	return StubDocument;
}
/*
 * Copyright 2010-2022 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

import * as lazy from "./../../lazy/content/content-lazy-loader.js";
import {
	ON_BEFORE_CAPTURE_EVENT_NAME,
	ON_AFTER_CAPTURE_EVENT_NAME,
	WIN_ID_ATTRIBUTE_NAME,
	WAIT_FOR_USERSCRIPT_PROPERTY_NAME,
	MESSAGE_PREFIX,
	preProcessDoc,
	serialize,
	postProcessDoc,
	getShadowRoot,
	initUserScriptHandler
} from "./../../../core/helper.js";

const helper = {
	ON_BEFORE_CAPTURE_EVENT_NAME,
	ON_AFTER_CAPTURE_EVENT_NAME,
	WIN_ID_ATTRIBUTE_NAME,
	WAIT_FOR_USERSCRIPT_PROPERTY_NAME,
	preProcessDoc,
	serialize,
	postProcessDoc,
	getShadowRoot
};

const FRAMES_CSS_SELECTOR = "iframe, frame, object[type=\"text/html\"][data]";
const ALL_ELEMENTS_CSS_SELECTOR = "*";
const INIT_REQUEST_MESSAGE = "singlefile.frameTree.initRequest";
const ACK_INIT_REQUEST_MESSAGE = "singlefile.frameTree.ackInitRequest";
const CLEANUP_REQUEST_MESSAGE = "singlefile.frameTree.cleanupRequest";
const INIT_RESPONSE_MESSAGE = "singlefile.frameTree.initResponse";
const DOCUMENT_OPEN_EVENT = "single-file-document-open";
const TARGET_ORIGIN = "*";
const TIMEOUT_INIT_REQUEST_MESSAGE = 5000;
const TIMEOUT_INIT_RESPONSE_MESSAGE = 10000;
const TOP_WINDOW_ID = "0";
const WINDOW_ID_SEPARATOR = ".";
const TOP_WINDOW = globalThis.window == globalThis.top;

const browser = globalThis.browser;
const top = globalThis.top;
const MessageChannel = globalThis.MessageChannel;
const document = globalThis.document;
const JSON = globalThis.JSON;
const DOMParser = globalThis.DOMParser;

let sessions = globalThis.sessions;
if (!sessions) {
	sessions = globalThis.sessions = new Map();
}
let windowId;
if (TOP_WINDOW) {
	windowId = TOP_WINDOW_ID;
	if (browser && browser.runtime && browser.runtime.onMessage && browser.runtime.onMessage.addListener) {
		browser.runtime.onMessage.addListener(message => {
			if (message.method == INIT_RESPONSE_MESSAGE) {
				initResponse(message);
				return Promise.resolve({});
			} else if (message.method == ACK_INIT_REQUEST_MESSAGE) {
				clearFrameTimeout("requestTimeouts", message.sessionId, message.windowId);
				createFrameResponseTimeout(message.sessionId, message.windowId);
				return Promise.resolve({});
			}
		});
	}
}
init();

export {
	getAsync,
	getSync,
	cleanup,
	initResponse,
	TIMEOUT_INIT_REQUEST_MESSAGE
};

// reopening the document removes these listeners, and the page-world hook announces the calls that
// reopen it, so they are added back once the call has returned
function init() {
	globalThis.addEventListener("message", onMessage, true);
	initUserScriptHandler();
	if (document) {
		document.addEventListener(DOCUMENT_OPEN_EVENT, onDocumentOpen);
	}
}

function onDocumentOpen() {
	Promise.resolve().then(init);
}

async function onMessage(event) {
	if (typeof event.data == "string" && event.data.startsWith(MESSAGE_PREFIX)) {
		event.preventDefault();
		event.stopPropagation();
		const message = JSON.parse(event.data.substring(MESSAGE_PREFIX.length));
		if (message.method == INIT_REQUEST_MESSAGE) {
			if (event.source) {
				sendMessage(event.source, { method: ACK_INIT_REQUEST_MESSAGE, windowId: message.windowId, sessionId: message.sessionId });
			}
			if (!TOP_WINDOW) {
				globalThis.stop();
				if (message.options.loadDeferredContent) {
					lazy.process(message.options);
				}
				await initRequestAsync(message);
			}
		} else if (message.method == ACK_INIT_REQUEST_MESSAGE) {
			clearFrameTimeout("requestTimeouts", message.sessionId, message.windowId);
			createFrameResponseTimeout(message.sessionId, message.windowId);
		} else if (message.method == CLEANUP_REQUEST_MESSAGE) {
			cleanupRequest(message);
		} else if (message.method == INIT_RESPONSE_MESSAGE && sessions.get(message.sessionId)) {
			const port = event.ports[0];
			port.onmessage = event => initResponse(event.data);
		}
	}
}

function getAsync(options) {
	const sessionId = getNewSessionId();
	options = JSON.parse(JSON.stringify(options));
	return new Promise(resolve => {
		sessions.set(sessionId, {
			frames: [],
			requestTimeouts: {},
			responseTimeouts: {},
			resolve: frames => {
				frames.sessionId = sessionId;
				resolve(frames);
			}
		});
		initRequestAsync({ windowId, sessionId, options });
	});
}

function getSync(options) {
	const sessionId = getNewSessionId();
	options = JSON.parse(JSON.stringify(options));
	sessions.set(sessionId, {
		frames: [],
		requestTimeouts: {},
		responseTimeouts: {}
	});
	initRequestSync({ windowId, sessionId, options });
	const frames = sessions.get(sessionId).frames;
	frames.sessionId = sessionId;
	return frames;
}

function cleanup(sessionId) {
	sessions.delete(sessionId);
	cleanupRequest({ windowId, sessionId, options: { sessionId } });
}

function getNewSessionId() {
	return globalThis.crypto.getRandomValues(new Uint32Array(32)).join("");
}

function initRequestSync(message) {
	const sessionId = message.sessionId;
	delete globalThis._singleFile_cleaningUp;
	if (!TOP_WINDOW) {
		windowId = globalThis.frameId = message.windowId;
	}
	processFrames(document, message.options, windowId, sessionId, false);
	if (!TOP_WINDOW) {
		sendInitResponse({ frames: [getFrameData(document, globalThis, windowId, message.options, message.scrolling)], sessionId, requestedFrameId: document.documentElement.dataset.requestedFrameId && windowId });
		delete document.documentElement.dataset.requestedFrameId;
	}
}

async function initRequestAsync(message) {
	const sessionId = message.sessionId;
	delete globalThis._singleFile_cleaningUp;
	if (!TOP_WINDOW) {
		windowId = globalThis.frameId = message.windowId;
	}
	processFrames(document, message.options, windowId, sessionId, message.waitForFrames !== false);
	if (!TOP_WINDOW) {
		sendInitResponse({ frames: [getFrameData(document, globalThis, windowId, message.options, message.scrolling)], sessionId, requestedFrameId: document.documentElement.dataset.requestedFrameId && windowId });
		delete document.documentElement.dataset.requestedFrameId;
	}
}

function cleanupRequest(message) {
	if (!globalThis._singleFile_cleaningUp) {
		globalThis._singleFile_cleaningUp = true;
		const sessionId = message.sessionId;
		cleanupFrames(getFrames(document), message.windowId, sessionId);
	}
}

function initResponse(message) {
	message.frames.forEach(frameData => clearFrameTimeout("responseTimeouts", message.sessionId, frameData.windowId));
	const windowData = sessions.get(message.sessionId);
	if (windowData) {
		if (message.requestedFrameId) {
			windowData.requestedFrameId = message.requestedFrameId;
		}
		message.frames.forEach(messageFrameData => {
			let frameData = windowData.frames.find(frameData => messageFrameData.windowId == frameData.windowId);
			if (!frameData) {
				frameData = { windowId: messageFrameData.windowId };
				windowData.frames.push(frameData);
			}
			if (!frameData.processed) {
				frameData.content = messageFrameData.content;
				frameData.baseURI = messageFrameData.baseURI;
				frameData.title = messageFrameData.title;
				frameData.url = messageFrameData.url;
				frameData.canvases = messageFrameData.canvases;
				frameData.fonts = messageFrameData.fonts;
				frameData.worklets = messageFrameData.worklets;
				frameData.stylesheets = messageFrameData.stylesheets;
				frameData.images = messageFrameData.images;
				frameData.posters = messageFrameData.posters;
				frameData.videos = messageFrameData.videos;
				frameData.usedFonts = messageFrameData.usedFonts;
				frameData.usedFontsCharacters = messageFrameData.usedFontsCharacters;
				frameData.shadowRoots = messageFrameData.shadowRoots;
				frameData.processed = messageFrameData.processed;
				frameData.scrollPosition = messageFrameData.scrollPosition;
				frameData.scrolling = messageFrameData.scrolling;
				frameData.adoptedStyleSheets = messageFrameData.adoptedStyleSheets;
				frameData.manifestData = messageFrameData.manifestData;
			}
		});
		const remainingFrames = windowData.frames.filter(frameData => !frameData.processed).length;
		if (!remainingFrames) {
			windowData.frames = windowData.frames.sort((frame1, frame2) => frame2.windowId.split(WINDOW_ID_SEPARATOR).length - frame1.windowId.split(WINDOW_ID_SEPARATOR).length);
			if (windowData.resolve) {
				if (windowData.requestedFrameId) {
					windowData.frames.forEach(frameData => {
						if (frameData.windowId == windowData.requestedFrameId) {
							frameData.requestedFrame = true;
						}
					});
/*
 * Copyright 2010-2022 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

import * as frameTree from "./processors/frame-tree/content/content-frame-tree.js";
import * as serializer from "./modules/html-serializer.js";
import {
	COMMENT_HEADER,
	COMMENT_HEADER_LEGACY,
	ON_BEFORE_CAPTURE_EVENT_NAME,
	ON_AFTER_CAPTURE_EVENT_NAME,
	WAIT_FOR_USERSCRIPT_PROPERTY_NAME,
	preProcessDoc,
	postProcessDoc,
	markInvalidNesting,
	getShadowRoot
} from "./core/helper.js";

const processors = { frameTree };
const helper = {
	COMMENT_HEADER,
	COMMENT_HEADER_LEGACY,
	ON_BEFORE_CAPTURE_EVENT_NAME,
	ON_AFTER_CAPTURE_EVENT_NAME,
	WAIT_FOR_USERSCRIPT_PROPERTY_NAME,
	preProcessDoc,
	postProcessDoc,
	serialize(doc, compressHTML) {
		return serializer.process(doc, compressHTML);
	},
	markInvalidNesting,
	getShadowRoot
};

export {
	helper,
	processors
};const RAW_TEXT_TAG_NAMES = ["SCRIPT", "STYLE", "TEXTAREA", "TITLE", "XMP", "IFRAME", "NOEMBED", "NOFRAMES", "PLAINTEXT", "NOSCRIPT"];
const COMMENT_NODE_FILTER = 128;
const DEPRECATED_OPTION_NAMES = {
	loadDeferredImages: "loadDeferredContent",
	loadDeferredImagesMaxIdleTime: "loadDeferredContentMaxIdleTime",
	loadDeferredImagesBlockCookies: "loadDeferredContentBlockCookies",
	loadDeferredImagesBlockStorage: "loadDeferredContentBlockStorage",
	loadDeferredImagesKeepZoomLevel: "loadDeferredContentKeepZoomLevel",
	loadDeferredImagesDispatchScrollEvent: "loadDeferredContentDispatchScrollEvent",
	loadDeferredImagesBeforeFrames: "loadDeferredContentBeforeFrames",
	blockAlternativeImages: "removeAlternativeImages"
};
const addEventListener = (type, listener, options) => globalThis.addEventListener(type, listener, options);
const removeEventListener = (type, listener, options) => globalThis.removeEventListener(type, listener, options);
// eslint-disable-next-line no-unused-vars
const dispatchEvent = event => { try { globalThis.dispatchEvent(event); } catch (error) {  /* ignored */ } };
const JSON = globalThis.JSON;
const crypto = globalThis.crypto;
const TextEncoder = globalThis.TextEncoder;
const Blob = globalThis.Blob;
const CustomEvent = globalThis.CustomEvent;
const URL = globalThis.URL;
const DOMParser = globalThis.DOMParser;
const Uint8Array = globalThis.Uint8Array;
const btoa = globalThis.btoa;
const FileReader = globalThis.FileReader;

export {
	initUserScriptHandler,
	initDoc,
	preProcessDoc,
	postProcessDoc,
	serialize,
	removeQuotes,
	flatten,
	getFontWeight,
	getFontStretch,
	getStylesheetsInCascadeOrder,
	normalizeFontFamily,
	getShadowRoot,
	appendInfobar,
	getContentSize,
	getDataURI,
	digest,
	getValidFilename,
	DEFAULT_REPLACED_CHARACTERS,
	DEFAULT_REPLACEMENT_CHARACTER,
	DEFAULT_REPLACEMENT_CHARACTERS,
	parseDocContent,
	markInvalidNesting,
	fixInvalidNesting,
	removeNestingMarkers,
	getNestingMarkerData,
	normalizeOptions,
	ON_BEFORE_CAPTURE_EVENT_NAME,
	ON_AFTER_CAPTURE_EVENT_NAME,
	WIN_ID_ATTRIBUTE_NAME,
	PRESERVED_SPACE_ELEMENT_ATTRIBUTE_NAME,
	REMOVED_CONTENT_ATTRIBUTE_NAME,
	CUSTOM_STYLESHEET_ATTRIBUTE_NAME,
	HIDDEN_CONTENT_ATTRIBUTE_NAME,
	HIDDEN_FRAME_ATTRIBUTE_NAME,
	IMAGE_ATTRIBUTE_NAME,
	POSTER_ATTRIBUTE_NAME,
	VIDEO_ATTRIBUTE_NAME,
	CANVAS_ATTRIBUTE_NAME,
	INPUT_VALUE_ATTRIBUTE_NAME,
	INPUT_CHECKED_ATTRIBUTE_NAME,
	SHADOW_ROOT_ATTRIBUTE_NAME,
	SLOT_ATTRIBUTE_NAME,
	ASSIGNED_SLOT_ATTRIBUTE_NAME,
	ASSIGNED_SLOT_SEPARATOR,
	STYLE_ATTRIBUTE_NAME,
	LAZY_SRC_ATTRIBUTE_NAME,
	STYLESHEET_ATTRIBUTE_NAME,
	LINK_STYLESHEET_ATTRIBUTE_NAME,
	SELECTED_CONTENT_ATTRIBUTE_NAME,
	INVALID_ELEMENT_ATTRIBUTE_NAME,
	ASYNC_SCRIPT_ATTRIBUTE_NAME,
	COMMENT_HEADER,
	COMMENT_HEADER_LEGACY,
	SINGLE_FILE_UI_ELEMENT_CLASS,
	EMPTY_RESOURCE,
	INFOBAR_TAGNAME,
	WAIT_FOR_USERSCRIPT_PROPERTY_NAME,
	MESSAGE_PREFIX,
	NO_SCRIPT_PROPERTY_NAME,
	NESTING_TRACK_ID_ATTRIBUTE_NAME,
	NESTING_START_MARKER,
	NESTING_END_MARKER,
	NESTING_RECREATED_ATTRIBUTE_NAME,
	getPosterDataURI
};

function normalizeOptions(options) {
	let normalizedOptions = options;
	if (options) {
		Object.keys(DEPRECATED_OPTION_NAMES).forEach(deprecatedName => {
			const optionName = DEPRECATED_OPTION_NAMES[deprecatedName];
			if (options[deprecatedName] !== undefined && options[optionName] === undefined) {
				if (normalizedOptions == options) {
					normalizedOptions = Object.assign({}, options);
				}
				normalizedOptions[optionName] = options[deprecatedName];
			}
		});
	}
	return normalizedOptions;
}

function getPosterDataURI(canvasElement) {
	if (canvasElement.width && canvasElement.height) {
		for (const contentType of POSTER_CONTENT_TYPES) {
			const dataURI = canvasElement.toDataURL(contentType, POSTER_QUALITY);
			if (dataURI.startsWith("data:" + contentType)) {
				return dataURI;
			}
		}
		const dataURI = canvasElement.toDataURL("image/png");
		if (dataURI != EMPTY_RESOURCE) {
			return dataURI;
		}
	}
}

function initUserScriptHandler() {
	addEventListener(ON_INIT_USERSCRIPT_EVENT, onInitUserScript);
}

function onInitUserScript({ detail }) {
	globalThis[WAIT_FOR_USERSCRIPT_PROPERTY_NAME] = async (eventPrefixName, options) => {
		const userScriptOptions = Object.assign({}, options);
		delete userScriptOptions.win;
		delete userScriptOptions.doc;
		delete userScriptOptions.onprogress;
		delete userScriptOptions.frames;
		delete userScriptOptions.taskId;
		delete userScriptOptions._migratedTemplateFormat;
		delete userScriptOptions.woleetKey;
		let detailUserScript;
		try {
			detailUserScript = detail == "jsonDetail" ? JSON.stringify({ options: userScriptOptions }) : { options: userScriptOptions };
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
		const event = new CustomEvent(eventPrefixName + "-request", { cancelable: true, detail: detailUserScript });
		const responseEventName = eventPrefixName + "-response";
		let resolvePromiseResponse;
		const promiseResponse = new Promise(resolve => (resolvePromiseResponse = resolve));
		const onResponse = event => {
			if (event.detail) {
				try {
					const detail = typeof event.detail == "string" ? JSON.parse(event.detail) : event.detail;
					if (detail.options) {
						Object.assign(options, detail.options);
					}
					// eslint-disable-next-line no-unused-vars
				} catch (error) {
					// ignored
				}
			}
			resolvePromiseResponse();
		};
		addEventListener(responseEventName, onResponse);
		dispatchEvent(event);
		if (event.defaultPrevented) {
			await promiseResponse;
		}
		removeEventListener(responseEventName, onResponse);
	};

exec
/run/current-system/sw/bin/zsh -lc "sed -n '1,150p' processors/hooks/content/content-hooks-frames-web.js; sed -n '385,530p' processors/hooks/content/content-hooks-frames-web.js; sed -n '585,840p' processors/hooks/content/content-hooks-frames-web.js; rg -n 'document\\.(open|write|writeln)|\\.open\\(|\\.write\\(' --glob '*.js' core processors modules | head -100; command -v deno node chromium google-chrome firefox; ls /home/at/.cache; ls node_modules; find . -iname '*agent*' -o -iname '*review*'; cat /home/at/.codex/config.toml 2>/dev/null | head -100" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
/*
 * Copyright 2010-2022 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

(() => {

	const LOAD_DEFERRED_CONTENT_START_EVENT = "single-file-load-deferred-content-start";
	const LOAD_DEFERRED_CONTENT_END_EVENT = "single-file-load-deferred-content-end";
	const LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_START_EVENT = "single-file-load-deferred-content-keep-zoom-level-start";
	const LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_END_EVENT = "single-file-load-deferred-content-keep-zoom-level-end";
	const LOAD_DEFERRED_CONTENT_RESET_ZOOM_LEVEL_EVENT = "single-file-load-deferred-content-keep-zoom-level-reset";
	const LOAD_DEFERRED_CONTENT_RESET_EVENT = "single-file-load-deferred-content-reset";
	const BLOCK_COOKIES_START_EVENT = "single-file-block-cookies-start";
	const BLOCK_COOKIES_END_EVENT = "single-file-block-cookies-end";
	const BLOCK_STORAGE_START_EVENT = "single-file-block-storage-start";
	const BLOCK_STORAGE_END_EVENT = "single-file-block-storage-end";
	const DISPATCH_SCROLL_START_EVENT = "single-file-dispatch-scroll-event-start";
	const DISPATCH_SCROLL_END_EVENT = "single-file-dispatch-scroll-event-end";
	const LAZY_LOAD_ATTRIBUTE = "single-file-lazy-load";
	const LOAD_IMAGE_EVENT = "single-file-load-image";
	const IMAGE_LOADED_EVENT = "single-file-image-loaded";
	const FETCH_SUPPORTED_REQUEST_EVENT = "single-file-request-fetch-supported";
	const FETCH_SUPPORTED_RESPONSE_EVENT = "single-file-response-fetch-supported";
	const FETCH_REQUEST_EVENT = "single-file-request-fetch";
	const FETCH_RESPONSE_EVENT = "single-file-response-fetch";
	const GET_ADOPTED_STYLESHEETS_REQUEST_EVENT = "single-file-request-get-adopted-stylesheets";
	const UNREGISTER_GET_ADOPTED_STYLESHEETS_REQUEST_EVENT = "single-file-unregister-request-get-adopted-stylesheets";
	const GET_ADOPTED_STYLESHEETS_RESPONSE_EVENT = "single-file-response-get-adopted-stylesheets";
	const CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT = "single-file-clear-adopted-stylesheets-cache";
	const GET_FONTS_REQUEST_EVENT = "single-file-request-get-fonts";
	const GET_FONTS_RESPONSE_EVENT = "single-file-response-get-fonts";
	const GET_WORKLETS_REQUEST_EVENT = "single-file-request-get-worklets";
	const GET_WORKLETS_RESPONSE_EVENT = "single-file-response-get-worklets";
	const BOOTSTRAP_EVENT = "single-file-bootstrap";
	const DOCUMENT_OPEN_EVENT = "single-file-document-open";
	const DOCUMENT_OPEN_METHOD_NAMES = ["open", "write", "writeln"];
	const FONT_STYLE_PROPERTIES = {
		family: "font-family",
		ascentOverride: "ascent-override",
		descentOverride: "descent-override",
		display: "font-display",
		featureSettings: "font-feature-settings",
		lineGapOverride: "line-gap-override",
		sizeAdjust: "size-adjust",
		stretch: "font-stretch",
		style: "font-style",
		unicodeRange: "unicode-range",
		variationSettings: "font-variation-settings",
		weight: "font-weight"
	};
	const FONT_FACE_DEFAULT_VALUES = {
		ascentOverride: "normal",
		descentOverride: "normal",
		display: "auto",
		featureSettings: "normal",
		lineGapOverride: "normal",
		sizeAdjust: "100%",
		stretch: "normal",
		style: "normal",
		unicodeRange: "u+0-10ffff",
		variationSettings: "normal",
		weight: "normal"
	};

	const fetch = globalThis.fetch.bind(globalThis);
	const CustomEvent = globalThis.CustomEvent;
	const document = globalThis.document;
	const screen = globalThis.screen;
	const Element = globalThis.Element;
	const UIEvent = globalThis.UIEvent;
	const Event = globalThis.Event;
	const Uint8Array = globalThis.Uint8Array;
	const btoa = globalThis.btoa;
	const JSON = globalThis.JSON;
	const URL = globalThis.URL;
	const CSSStyleSheet = globalThis.CSSStyleSheet;
	const ArrayBuffer = globalThis.ArrayBuffer;
	const WeakRef = globalThis.WeakRef;
	const FinalizationRegistry = globalThis.FinalizationRegistry;
	const queueMicrotask = globalThis.queueMicrotask;

	// the observers and their targets are referenced weakly, so recording what a page observes does
	// not keep alive an observer or a target the page has dropped
	const observers = new Set();
	const observersData = new WeakMap();
	const fontFaces = new Map();
	const worklets = new Map();

	let dispatchScrollEvent;
	let adoptedStylesheetsData = new WeakMap();
	let adoptedStylesheetsTexts = new WeakMap();
	const shadowRootsData = new WeakMap();

	init();
	hookDocumentOpen();

	function init() {
		document.addEventListener(LOAD_DEFERRED_CONTENT_START_EVENT, onLoadDeferredContentStart);
		document.addEventListener(LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_START_EVENT, onLoadDeferredContentKeepZoomLevelStart);
		document.addEventListener(LOAD_DEFERRED_CONTENT_END_EVENT, onLoadDeferredContentEnd);
		document.addEventListener(LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_END_EVENT, onLoadDeferredContentKeepZoomLevelEnd);
		document.addEventListener(LOAD_DEFERRED_CONTENT_RESET_EVENT, resetScreenSize);
		document.addEventListener(LOAD_DEFERRED_CONTENT_RESET_ZOOM_LEVEL_EVENT, onLoadDeferredContentResetZoomLevel);
		document.addEventListener(DISPATCH_SCROLL_START_EVENT, onDispatchScrollStart);
		document.addEventListener(DISPATCH_SCROLL_END_EVENT, onDispatchScrollEnd);
		document.addEventListener(BLOCK_COOKIES_START_EVENT, onBlockCookiesStart);
		document.addEventListener(BLOCK_COOKIES_END_EVENT, onBlockCookiesEnd);
		document.addEventListener(BLOCK_STORAGE_START_EVENT, onBlockStorageStart);
		document.addEventListener(BLOCK_STORAGE_END_EVENT, onBlockStorageEnd);
		document.addEventListener(FETCH_SUPPORTED_REQUEST_EVENT, onFetchSupportedRequest);
		document.addEventListener(FETCH_REQUEST_EVENT, onFetchRequest);
		document.addEventListener(GET_ADOPTED_STYLESHEETS_REQUEST_EVENT, getAdoptedStylesheetsListener);
		document.addEventListener(CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT, clearAdoptedStylesheetsCache);
		document.addEventListener(GET_FONTS_REQUEST_EVENT, onGetFontsRequest);
		document.addEventListener(GET_WORKLETS_REQUEST_EVENT, onGetWorkletsRequest);
		document.addEventListener(BOOTSTRAP_EVENT, onBootstrap);
		document.addEventListener(DOCUMENT_OPEN_EVENT, onDocumentOpen);
	}

	function onDocumentOpen() {
		queueMicrotask(init);
	}

	// opening a document removes every listener of the document and of the window. open() always
	// does it, and write() and writeln() do it when the document is not being parsed, so these calls
	// are announced on the document they open, to the listeners of every world, which add themselves
	// back once the call has returned, rather than observing the document until a capture needs them
	function hookDocumentOpen() {
		DOCUMENT_OPEN_METHOD_NAMES.forEach(methodName => {
			let prototype = Object.getPrototypeOf(document);
			while (prototype && !Object.prototype.hasOwnProperty.call(prototype, methodName)) {
			document.documentElement.style.setProperty("transform-origin", horizontalOrigin + " 0 0", "important");
			document.documentElement.style.setProperty("transform", translation + "scale3d(" + zoomFactor + ", " + zoomFactor + ", 1)", "important");
			document.documentElement.style.setProperty("min-height", (100 / zoomFactor) + "vh", "important");
			dispatchResizeEvent();
			if (keepZoomLevel) {
				document.documentElement.style.setProperty("-sf-transform", transform, transformPriority);
				document.documentElement.style.setProperty("-sf-transform-origin", transformOrigin, transformOriginPriority);
				document.documentElement.style.setProperty("-sf-min-height", minHeight, minHeightPriority);
			} else {
				document.documentElement.style.setProperty("transform", transform, transformPriority);
				document.documentElement.style.setProperty("transform-origin", transformOrigin, transformOriginPriority);
				document.documentElement.style.setProperty("min-height", minHeight, minHeightPriority);
			}
		}
		if (!keepZoomLevel) {
			dispatchResizeEvent();
			const docBoundingRect = scrollingElement.getBoundingClientRect();
			if (globalThis.window == globalThis.window.top) {
				[...observers].forEach(observerReference => {
					const intersectionObserver = observerReference.deref();
					const observer = intersectionObserver && observersData.get(intersectionObserver);
					const targetElements = observer ? [...observer.targetElements].map(targetReference => targetReference.deref()).filter(targetElement => targetElement) : [];
					if (targetElements.length) {
						const getBoundingClientRectDefined = observer.options && observer.options.root && observer.options.root.getBoundingClientRect;
						const rootBoundingRect = getBoundingClientRectDefined && observer.options.root.getBoundingClientRect();
						const params = targetElements.map(target => {
							const boundingClientRect = target.getBoundingClientRect();
							const isIntersecting = true;
							const intersectionRatio = 1;
							const rootBounds = getBoundingClientRectDefined ? rootBoundingRect : docBoundingRect;
							const time = 0;
							return { target, intersectionRatio, boundingClientRect, intersectionRect: boundingClientRect, isIntersecting, rootBounds, time };
						}).filter(params => params.boundingClientRect.width && params.boundingClientRect.height > 1);
						if (params.length) {
							observer.callback.call(intersectionObserver, params, intersectionObserver);
						}
					}
				});
			}
		}
	}

	function loadDeferredContentEnd(keepZoomLevel) {
		document.querySelectorAll("[" + LAZY_LOAD_ATTRIBUTE + "]").forEach(element => {
			element.loading = "lazy";
			element.removeAttribute(LAZY_LOAD_ATTRIBUTE);
		});
		if (!keepZoomLevel) {
			if (globalThis._singleFile_getBoundingClientRect) {
				Element.prototype.getBoundingClientRect = globalThis._singleFile_getBoundingClientRect;
				delete globalThis._singleFile_getBoundingClientRect;
			}
		}
		if (globalThis._singleFileImage) {
			delete globalThis.Image;
			globalThis.Image = globalThis._singleFileImage;
			delete globalThis._singleFileImage;
		}
		if (!keepZoomLevel) {
			resetScreenSize();
			dispatchResizeEvent();
		}
	}

	function resetScreenSize() {
		const scrollingElement = document.scrollingElement || document.documentElement;
		if (globalThis._singleFile_innerHeight != null) {
			delete globalThis.innerHeight;
			globalThis.innerHeight = globalThis._singleFile_innerHeight;
			delete globalThis._singleFile_innerHeight;
		}
		if (globalThis._singleFile_innerWidth != null) {
			delete globalThis.innerWidth;
			globalThis.innerWidth = globalThis._singleFile_innerWidth;
			delete globalThis._singleFile_innerWidth;
		}
		delete scrollingElement.clientHeight;
		delete scrollingElement.clientWidth;
		delete screen.height;
		delete screen.width;
	}

	if (globalThis.CSS && globalThis.CSS.paintWorklet && globalThis.CSS.paintWorklet.addModule) {
		const addModule = globalThis.CSS.paintWorklet.addModule;
		globalThis.CSS.paintWorklet.addModule = function (moduleURL) {
			try {
				const result = addModule.apply(globalThis.CSS.paintWorklet, arguments);
				const options = arguments[1];
				moduleURL = new URL(moduleURL, document.baseURI).href;
				worklets.set(moduleURL, { moduleURL, options });
				return result;
			} catch (error) {
				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
				throw error;
			}
		};
		globalThis.CSS.paintWorklet.addModule.toString = function () { return "function addModule() { [native code] }"; };
		setFunctionName(globalThis.CSS.paintWorklet.addModule, "addModule");
	}

	if (globalThis.FontFace) {
		const origFontFace = globalThis.FontFace;
		globalThis.FontFace = function FontFace(family, source, ...args) {
			try {
				if (!new.target) {
					return origFontFace();
				}
				const fontFace = Reflect.construct(origFontFace, [family, source, ...args], new.target);
				addFontFace(fontFace, source);
				return fontFace;
			} catch (error) {
				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
				throw error;
			}
		};
		globalThis.FontFace.prototype = origFontFace.prototype;
		globalThis.FontFace.toString = function () { return "function FontFace() { [native code] }"; };
		setFunctionName(globalThis.FontFace, "FontFace");
		const deleteFont = document.fonts.delete;
		document.fonts.delete = function (fontFace) {
			try {
				const result = deleteFont.call(document.fonts, fontFace);
				fontFaces.delete(JSON.stringify(getFontDescriptors(fontFace)));
				return result;
			} catch (error) {
				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
				throw error;
			}
		};
		document.fonts.delete.toString = function () { return "function delete() { [native code] }"; };
		setFunctionName(document.fonts.delete, "delete");
		const clearFonts = document.fonts.clear;
		document.fonts.clear = function () {
			try {
				fontFaces.clear();
				return clearFonts.call(document.fonts);
			} catch (error) {
				error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
				throw error;
			}
		};
		document.fonts.clear.toString = function () { return "function clear() { [native code] }"; };
		setFunctionName(document.fonts.clear, "clear");
	}

	// observers are only recorded here, in the top window, where deferred content is loaded by calling
			return result;
		});
	}

	const originalReplaceSync = CSSStyleSheet.prototype.replaceSync;
	CSSStyleSheet.prototype.replaceSync = function (text) {
		try {
			const result = originalReplaceSync.apply(this, [text]);
			adoptedStylesheetsData.set(this, text);
			return result;
		} catch (error) {
			error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
			throw error;
		}
	};
	CSSStyleSheet.prototype.replaceSync.toString = function () { return "function replaceSync() { [native code] }"; };
	setFunctionName(CSSStyleSheet.prototype.replaceSync, "replaceSync");
	const orginalReplace = CSSStyleSheet.prototype.replace;
	CSSStyleSheet.prototype.replace = async function (text) {
		try {
			const result = await orginalReplace.apply(this, [text]);
			adoptedStylesheetsData.set(this, text);
			return result;
		} catch (error) {
			error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
			throw error;
		}
	};
	CSSStyleSheet.prototype.replace.toString = function () { return "function replace() { [native code] }"; };
	setFunctionName(CSSStyleSheet.prototype.replace, "replace");
	const originalInsertRule = CSSStyleSheet.prototype.insertRule;
	CSSStyleSheet.prototype.insertRule = function (rule) {
		try {
			const result = originalInsertRule.apply(this, [rule, arguments[1]]);
			adoptedStylesheetsData.delete(this);
			adoptedStylesheetsTexts.delete(this);
			return result;
		} catch (error) {
			error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
			throw error;
		}
	};
	CSSStyleSheet.prototype.insertRule.toString = function () { return "function insertRule() { [native code] }"; };
	setFunctionName(CSSStyleSheet.prototype.insertRule, "insertRule");
	const originalDeleteRule = CSSStyleSheet.prototype.deleteRule;
	CSSStyleSheet.prototype.deleteRule = function (index) {
		try {
			const result = originalDeleteRule.apply(this, [index]);
			adoptedStylesheetsData.delete(this);
			adoptedStylesheetsTexts.delete(this);
			return result;
		} catch (error) {
			error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
			throw error;
		}
	};
	CSSStyleSheet.prototype.deleteRule.toString = function () { return "function deleteRule() { [native code] }"; };
	setFunctionName(CSSStyleSheet.prototype.deleteRule, "deleteRule");

	// the listener below is reached through the host element, and a closed shadow root is
	// not reachable from it, so the roots are recorded as they are created
	const originalAttachShadow = Element.prototype.attachShadow;
	Element.prototype.attachShadow = function (init) {
		try {
			const shadowRoot = originalAttachShadow.apply(this, [init]);
			shadowRootsData.set(this, shadowRoot);
			return shadowRoot;
		} catch (error) {
			error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
			throw error;
		}
	};
	Element.prototype.attachShadow.toString = function () { return "function attachShadow() { [native code] }"; };
	setFunctionName(Element.prototype.attachShadow, "attachShadow");

	function getAdoptedStylesheetsListener(event) {
		const shadowRoot = event.target.shadowRoot || shadowRootsData.get(event.target);
		event.stopPropagation();
		if (shadowRoot) {
			shadowRoot.addEventListener(GET_ADOPTED_STYLESHEETS_REQUEST_EVENT, getAdoptedStylesheetsListener, { capture: true });
			shadowRoot.addEventListener(UNREGISTER_GET_ADOPTED_STYLESHEETS_REQUEST_EVENT, unregisterGetAdoptedStylesheetsListener, { once: true });
			const adoptedStyleSheets = Array.from(shadowRoot.adoptedStyleSheets).map(stylesheet => {
				if (adoptedStylesheetsData.has(stylesheet)) {
					return adoptedStylesheetsData.get(stylesheet);
				} else if (adoptedStylesheetsTexts.has(stylesheet)) {
					return adoptedStylesheetsTexts.get(stylesheet);
				} else {
					const text = Array.from(stylesheet.cssRules).map(cssRule => cssRule.cssText).join("\n");
					adoptedStylesheetsTexts.set(stylesheet, text);
					return text;
				}
			});
			if (adoptedStyleSheets.length) {
				shadowRoot.dispatchEvent(new CustomEvent(GET_ADOPTED_STYLESHEETS_RESPONSE_EVENT, { detail: { adoptedStyleSheets } }));
			}
		}
	}

	// the root is read from the event rather than captured, so one function serves every shadow root:
	// a closure per root would be a distinct callback each time and would accumulate instead of being
	// the no-op that re-adding an already registered listener is. The capture flag has to be repeated
	// here because it is part of what identifies the listener to remove
	function unregisterGetAdoptedStylesheetsListener(event) {
		event.currentTarget.removeEventListener(GET_ADOPTED_STYLESHEETS_REQUEST_EVENT, getAdoptedStylesheetsListener, { capture: true });
	}

	function clearAdoptedStylesheetsCache() {
		adoptedStylesheetsTexts = new WeakMap();
	}

	function onGetFontsRequest() {
		const fontsData = [...fontFaces.values()].map(fontData => {
			if (fontData.source instanceof Uint8Array) {
				fontData.source = "url(data:application/octet-stream;base64," + getBase64(fontData.source) + ")";
			}
			return Object.assign({}, fontData.descriptors, { src: fontData.source });
		});
		document.dispatchEvent(new CustomEvent(GET_FONTS_RESPONSE_EVENT, { detail: fontsData }));
	}

	function onGetWorkletsRequest() {
		document.dispatchEvent(new CustomEvent(GET_WORKLETS_RESPONSE_EVENT, { detail: [...worklets.values()] }));
	}

	// the face is recorded while the page waits for the constructor, so nothing thrown here may reach
	// the page: a detached buffer, for example, cannot be copied
	function addFontFace(fontFace, source) {
		try {
			const descriptors = getFontDescriptors(fontFace);
			fontFaces.set(JSON.stringify(descriptors), { descriptors, source: getFontSource(source) });
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
	}

	function getFontDescriptors(fontFace) {
		const descriptors = {};
		Object.keys(FONT_STYLE_PROPERTIES).forEach(descriptor => {
			const value = fontFace[descriptor];
			if (typeof value == "string" && value && value.toLowerCase() != FONT_FACE_DEFAULT_VALUES[descriptor]) {
				descriptors[FONT_STYLE_PROPERTIES[descriptor]] = value;
			}
		});
		return descriptors;
	}

	// a binary source is copied when the face is created, because the page can detach or reuse its
	// buffer afterwards, and it is encoded only when a capture asks for it
	function getFontSource(source) {
		if (ArrayBuffer.isView(source)) {
			return new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice();
		} else if (source instanceof ArrayBuffer || Object.prototype.toString.call(source) == "[object ArrayBuffer]") {
			return new Uint8Array(source).slice();
		} else {
			return source;
		}
	}

	function getBase64(bytes) {
		let content = "";
		for (let offset = 0; offset < bytes.length; offset += 8192) {
			content += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
		}
		return btoa(content);
	}

	function setFunctionName(fn, name) {
		Object.defineProperty(fn, "name", { value: name, configurable: true });
	}

	function dispatchResizeEvent() {
		try {
			globalThis.dispatchEvent(new UIEvent("resize"));
			if (dispatchScrollEvent) {
				globalThis.dispatchEvent(new UIEvent("scroll"));
			}
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
	}

})();processors/compression/compression.js:757:	await streamWriter.write(array);
processors/compression/compression.js:851:			xhr.open("GET", "");
processors/compression/compression-display.js:54:	doc.open();
processors/compression/compression-display.js:55:	doc.write(docContent);
processors/compression/compression-display.js:95:		document.open();
processors/compression/compression-display.js:96:		document.write(getDoctypeString(doc));
processors/compression/compression-display.js:97:		document.write(doc.documentElement.outerHTML);
processors/compression/compression-router.js:110:					globalThis.open(stripFragment(location.href) + ROUTE_PREFIX + path + (fragment || ""));
/run/current-system/sw/bin/deno
/run/current-system/sw/bin/node
/run/current-system/sw/bin/google-chrome
/run/current-system/sw/bin/firefox
Microsoft
calibre
capture-chrome-headers
claude-cli-nodejs
composer
cookies
dconf
deno
fontconfig
go-build
goimports
google-chrome-headless
gopls
jedi
mesa_shader_cache
mozilla
nix
opencode
pip
pnpm
porffor
pushover
qBittorrent
radv_builtin_shaders
selenium
sophon
swc-native-1000
tig-syntax
treefmt
typescript
uv
vscode-cpptools
yarn
yt-dlp
zig
@eslint
eslint
happy-dom
./node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/agent.d.ts
./node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/env-http-proxy-agent.d.ts
./node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/mock-agent.d.ts
./node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/proxy-agent.d.ts
./node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/retry-agent.d.ts
./node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/snapshot-agent.d.ts
./node_modules/.pnpm/undici-types@8.9.0/node_modules/undici-types/socks5-proxy-agent.d.ts
model = "gpt-6.1-sol"
model_reasoning_effort = "xhigh"
approval_policy = "never"
sandbox_mode = "danger-full-access"
service_tier = "default"

[analytics]
enabled = false

[projects."/home/at"]
trust_level = "trusted"

[projects."/home/at/code/system/tig"]
trust_level = "trusted"

[projects."/home/at/code/finance/sophon"]
trust_level = "trusted"

[projects."/home/at/code/system/exastash"]
trust_level = "trusted"

[projects."/home/at/code/archiving/tubekit"]
trust_level = "trusted"

[projects."/home/at/code/system/multi-transcribe"]
trust_level = "trusted"

[projects."/home/at/code/system/transcribe.cpp"]
trust_level = "trusted"

[projects."/home/at/code/system/nixpkgs"]
trust_level = "trusted"

[projects."/home/at/code/windows/patch-process-lasso"]
trust_level = "trusted"

[projects."/home/at/code/crawling/claude-code-size-analysis"]
trust_level = "trusted"

[projects."/home/at/code/windows/Flow.Launcher"]
trust_level = "trusted"

[projects."/home/at/code/postgresql/periods"]
trust_level = "trusted"

[projects."/home/at/code/system/beszel"]
trust_level = "trusted"

[projects."/home/at/code/system/mintty"]
trust_level = "trusted"

[projects."/home/at/code/websites/rust-quiz-by-fable"]
trust_level = "trusted"

[projects."/home/at/code/chrome/SingleFile"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C1/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C2/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C3/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C4/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C5/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C6/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C7/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C8/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C9/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C12/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C13/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/C14/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/E1/codex"]
trust_level = "trusted"

[projects."/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/audit/E2/codex"]
trust_level = "trusted"

[projects."/home/at/trash"]

exec
/run/current-system/sw/bin/zsh -lc "rg -n 'preProcessDoc\\(|initUserScriptHandler\\(|getFontsData\\(|getWorkletsData\\(' --glob '*.js' .; cat single-file.js; sed -n '1,220p' test/sfz-harness/font-face-hook.js; cat processors/compression/compression-display.js; git log --oneline -8; npm test" in /home/at/code/chrome/single-file-core
 exited 1 in 0ms:
./processors/hooks/content/content-hooks-frames.js:59:function getFontsData(doc = document) {
./processors/hooks/content/content-hooks-frames.js:63:function getWorkletsData(doc = document) {
./test/capture/invoked-hidden-content.js:38:helper.preProcessDoc(document, window, { removeHiddenElements: true });
./processors/frame-tree/content/content-frame-tree.js:104:	initUserScriptHandler();
./processors/frame-tree/content/content-frame-tree.js:448:	const docData = helper.preProcessDoc(document, win, options);
./test/capture/live-stylesheet-fallback.js:90:	const docData = helper.preProcessDoc(document, window, {});
./test/capture/live-stylesheet-fallback.js:108:	const docData = helper.preProcessDoc(document, window, {});
./test/capture/custom-stylesheet.js:30:	const docData = helper.preProcessDoc(document, window, { removeHiddenElements: true, customStylesheet: CUSTOM_CSS });
./test/capture/custom-stylesheet.js:45:	helper.preProcessDoc(document, window, { removeHiddenElements: true });
./test/capture/alternative-images.js:70:	const data = helper.preProcessDoc(document, window, {});
./test/sfz-harness/font-face-hook.js:42:// this suite drives both halves: the hook, and getFontsData() in content-hooks-frames.js. A binary
./test/sfz-harness/font-face-hook.js:61:check("no face is reported before one is created", getFontsData().length === 0);
./test/sfz-harness/font-face-hook.js:89:	const count = getFontsData().length;
./test/sfz-harness/font-face-hook.js:91:	const fontsData = getFontsData();
./test/sfz-harness/font-face-hook.js:112:	getFontsData();
./test/sfz-harness/font-face-hook.js:141:	const fontsData = getFontsData();
./test/sfz-harness/font-face-hook.js:153:check("a document without the page-world hook reports no face", getFontsData(new globalThis.Document()).length === 0);
./test/sfz-harness/font-face-hook.js:170:	check("clearing the fonts removes every face", getFontsData().length === 0);
./test/sfz-harness/font-face-hook.js:174:	check("no worklet is reported before one is added", getWorkletsData().length === 0);
./test/sfz-harness/font-face-hook.js:176:	const worklets = getWorkletsData();
./test/sfz-harness/font-face-hook.js:185:	return getFontsData().find(fontData => fontData["font-family"] === family);
./core/helper.js:245:function initUserScriptHandler() {
./core/helper.js:300:function preProcessDoc(doc, win, options) {
./core/helper.js:367:		fonts: getFontsData(doc),
./core/helper.js:368:		worklets: getWorkletsData(doc),
./core/helper.js:1334:function getFontsData(doc) {
./core/helper.js:1335:	return hooksFrames.getFontsData(doc);
./core/helper.js:1338:function getWorkletsData(doc) {
./core/helper.js:1339:	return hooksFrames.getWorkletsData(doc);
./core/index.js:196:			const docData = util.preProcessDoc(this.options.doc, this.options.win, this.options);
./core/util.js:193:		preProcessDoc(doc, win, options) {
./core/util.js:194:			return helper.preProcessDoc(doc, win, options);
/*
 * Copyright 2010-2022 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

import * as processors from "./processors/index.js";
import * as vendor from "./vendor/index.js";
import * as modules from "./modules/index.js";
import * as core from "./core/index.js";
import * as helper from "./core/helper.js";
import * as util from "./core/util.js";

let SingleFile;

export {
	init,
	getPageData,
	processors,
	vendor,
	modules,
	helper,
	SingleFile
};

function init(initOptions) {
	if (typeof SingleFile == "undefined") {
		SingleFile = core.getClass(util.getInstance(initOptions));
	}
}

async function getPageData(options = {}, initOptions, doc, win) {
	options = helper.normalizeOptions(options);
	if (doc === undefined) {
		doc = globalThis.document;
	}
	if (win === undefined) {
		win = globalThis;
	}
	const frames = processors.frameTree;
	let framesSessionId;
	init(initOptions);
	if (doc && win) {
		helper.initDoc(doc);
		const preInitializationPromises = [];
		if (!options.saveRawPage) {
			let lazyLoadPromise;
			if (options.loadDeferredContent) {
				lazyLoadPromise = processors.lazy.process(options);
				if (options.loadDeferredContentBeforeFrames) {
					await lazyLoadPromise;
				}
			}
			if (!options.removeFrames && frames && globalThis.frames) {
				let frameTreePromise;
				if (options.loadDeferredContent) {
					frameTreePromise = new Promise(resolve => globalThis.setTimeout(() => resolve(frames.getAsync(options)), options.loadDeferredContentBeforeFrames || !options.loadDeferredContent ? 0 : options.loadDeferredContentMaxIdleTime));
				} else {
					frameTreePromise = frames.getAsync(options);
				}
				if (options.loadDeferredContentBeforeFrames) {
					options.frames = await frameTreePromise;
				} else {
					preInitializationPromises.push(frameTreePromise);
				}
			}
			if (options.loadDeferredContent && !options.loadDeferredContentBeforeFrames) {
				preInitializationPromises.push(lazyLoadPromise);
			}
		}
		if (!options.loadDeferredContentBeforeFrames) {
			[options.frames] = await Promise.all(preInitializationPromises);
		}
		framesSessionId = options.frames && options.frames.sessionId;
	}
	options.doc = doc;
	options.win = win;
	options.insertCanonicalLink = options.insertCanonicalLink === undefined ? true : options.insertCanonicalLink;

	const externalOnProgress = options.onprogress;
	options.onprogress = async event => {
		if (event.type === event.RESOURCES_INITIALIZED && doc && win && options.loadDeferredContent) {
			processors.lazy.resetZoomLevel(options);
		}

		if (externalOnProgress) {
			await externalOnProgress(event);
		}
	};

	const processor = new SingleFile(options);
	await processor.run();
	if (framesSessionId) {
		frames.cleanup(framesSessionId);
	}
	const pageData = await processor.getPageData();
	if (options.compressContent) {
		const compressionOptions = {};
		for (const optionName of processors.compression.PROCESS_OPTION_NAMES) {
			compressionOptions[optionName] = options[optionName];
		}
		const blob = await processors.compression.process(pageData, compressionOptions);
		delete pageData.resources;
		let arrayBuffer;
		if (globalThis.FileReader) {
			const reader = new globalThis.FileReader();
			reader.readAsArrayBuffer(blob);
			arrayBuffer = await new Promise((resolve, reject) => {
				reader.addEventListener("load", () => resolve(reader.result), false);
				reader.addEventListener("error", reject, false);
			});
		} else {
			arrayBuffer = await blob.arrayBuffer();
		}
		pageData.content = Array.from(new Uint8Array(arrayBuffer));
	}
	if (pageData.manifest) {
		const content = options.compressContent ? new Uint8Array(pageData.content) : pageData.content;
		pageData.manifest.output = {
			filename: pageData.filename,
			mimeType: pageData.mimeType,
			size: options.compressContent ? content.length : helper.getContentSize(content),
			sha256: await helper.digest("SHA-256", content)
		};
	}
	return pageData;
}/*
 * Copyright 2010-2026 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 *
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or
 *   modify it under the terms of the GNU Affero General Public License
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 *
 *   The code in this file is distributed in the hope that it will be useful,
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU
 *   AGPL normally required by section 4, provided you include this license
 *   notice and a URL through which recipients can access the Corresponding
 *   Source.
 */

// A face a page script creates with `new FontFace(family, source, descriptors)` is saved by
// insertFonts as an @font-face rule written from what the page-world hook reports. The hook used to
// report the family argument as the script passed it, and insertFonts writes it unquoted, so
// "Goudy Bookletter 1911", "Ahem!" or "a;b" became an invalid descriptor and the saved page lost the
// font, and a family passed with quotes changed meaning: Chrome and WebKit keep them as part of the
// name, Firefox reads them as CSS. It now reports the attributes of the FontFace object, which each
// engine serializes as valid CSS naming the family it actually uses. Measured on 2026-10-04 in
// Chromium 151, Firefox 153 and WebKit 26.5 with css-corpus/tmp-aster/fontface/hook-lane.mjs, which
// drives this hook in the three engines: 15 of 21 name and engine pairs lost the font before, none after.
//
// document.fonts.delete reported only `fontFace.family`, which never equalled the key of the face it
// added (raw family and constructor descriptors), so a deleted face was still saved. Both are now
// keyed by the attributes of the face, so the keys match. The stub FontFace below serializes the
// family the way Chromium does, with quotes.
//
// The faces used to be sent one event at a time to the extension's world, which recorded them in a
// map it kept listening for, and observed the document to listen again after document.open(). The
// page world now keeps them, and the extension's world asks for them when a capture needs them, so
// this suite drives both halves: the hook, and getFontsData() in content-hooks-frames.js. A binary
// source used to be encoded in base64 as soon as the face was created; it is now copied then, and
// encoded only when it is asked for.

const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
const HOOKS_FRAMES_PATH = new URL("../../processors/hooks/content/content-hooks-frames.js", import.meta.url);

const { btoa } = globalThis;

let failures = 0, base64Encodings = 0;

installStubs();
const NativeFontFace = globalThis.FontFace;
new Function(await Deno.readTextFile(HOOK_PATH))();
const { getFontsData, getWorkletsData } = await import(HOOKS_FRAMES_PATH);

check("the hook replaces FontFace", globalThis.FontFace !== NativeFontFace);
check("the replaced FontFace still looks native",
	globalThis.FontFace.toString() === "function FontFace() { [native code] }" && globalThis.FontFace.name === "FontFace");
check("no face is reported before one is created", getFontsData().length === 0);

{
	const face = new globalThis.FontFace("Goudy Bookletter 1911", "url(font.woff2)");
	const detail = getFontData("\"Goudy Bookletter 1911\"");
	check("the constructor returns the native face", face instanceof NativeFontFace);
	check("a family that is invalid unquoted is reported as the engine serializes it", Boolean(detail));
	check("the source is reported as given", detail && detail.src === "url(font.woff2)");
	check("descriptors left at their defaults are not reported", detail && sameKeys(detail, ["font-family", "src"]));
}

{
	new globalThis.FontFace("'Quoted Font'", "url(font.woff2)", { weight: "700", unicodeRange: "U+41" });
	const detail = getFontData("\"'Quoted Font'\"");
	check("quotes passed in the family are reported the way the engine reads them", Boolean(detail));
	check("descriptors are reported from the face", detail && detail["font-weight"] === "700" && detail["unicode-range"] === "U+41");
}

// size-adjust was missing from the descriptors the hook reports, so a scripted face lost it and its
// text was drawn at another size. Measured on 2026-10-04 in Chromium 151, Firefox 153 and WebKit 26.5
// with css-corpus/tmp-aster/fontface/size-adjust-probe.mjs.
{
	new globalThis.FontFace("Adjusted", "url(font.woff2)", { sizeAdjust: "90%" });
	const detail = getFontData("\"Adjusted\"");
	check("size-adjust is reported", detail && detail["size-adjust"] === "90%");
}

{
	const count = getFontsData().length;
	new globalThis.FontFace("Broken", "url(font.woff2)", { weight: "invalid" });
	const fontsData = getFontsData();
	check("a face the engine rejected reports no family, so insertFonts skips it",
		fontsData.length === count + 1 && !("font-family" in fontsData[fontsData.length - 1]));
}

{
	const face = new globalThis.FontFace("Deleted Font", "url(font.woff2)", { style: "italic" });
	check("a face is reported once created", Boolean(getFontData("\"Deleted Font\"")));
	globalThis.document.fonts.delete(face);
	check("deleting a face removes the face its creation added", !getFontData("\"Deleted Font\""));
}

{
	const bytes = new Uint8Array([0x77, 0x4f, 0x46, 0x32]);
	new globalThis.FontFace("Binary", bytes.buffer);
	bytes[0] = 0;
	check("a binary source is not encoded when the face is created", base64Encodings === 0);
	const detail = getFontData("\"Binary\"");
	check("a binary source is reported as a data URI of the bytes it had when the face was created",
		detail && detail.src === "url(data:application/octet-stream;base64," + btoa("wOF2") + ")");
	const encodings = base64Encodings;
	getFontsData();
	check("a binary source is encoded once however many captures ask for it", base64Encodings === encodings);
}

// a typed array was passed through as is, and insertFonts wrote it as a list of numbers
{
	const bytes = new Uint8Array([0, 0x77, 0x4f, 0x46, 0x46, 0]);
	new globalThis.FontFace("View", bytes.subarray(1, 5));
	const detail = getFontData("\"View\"");
	check("a typed array source is reported as a data URI of the bytes it views",
		detail && detail.src === "url(data:application/octet-stream;base64," + btoa("wOFF") + ")");
}

// The page world answered with JSON at first, built with the page's own prototypes. Prototype.js
// defines Array.prototype.toJSON, which made the answer a string that failed every save of the page,
// and replaces Array.from with $A, which returns nothing for the values of a Map. It now answers with
// objects, which the browser copies to the extension's world. In this harness both worlds share one
// realm, so the $A below is the one the extension's world sees too: it copies an array, as $A does.
{
	const { from } = Array;
	const descriptor = Object.getOwnPropertyDescriptor(Array.prototype, "toJSON");
	Array.from = iterable => {
		const length = (iterable && iterable.length) || 0, results = new Array(length);
		for (let index = 0; index < length; index++) {
			results[index] = iterable[index];
		}
		return results;
	};
	Array.prototype.toJSON = function () { return "[" + this.join(",") + "]"; };
	const fontsData = getFontsData();
	Array.from = from;
	if (descriptor) {
		Object.defineProperty(Array.prototype, "toJSON", descriptor);
	} else {
		delete Array.prototype.toJSON;
	}
	check("the faces are reported when the page replaces Array.from and defines Array.prototype.toJSON",
		Array.isArray(fontsData) && fontsData.some(fontData => fontData["font-family"] === "\"Goudy Bookletter 1911\""));
}

// a frame read by its parent is asked for its own faces, not for those of the parent
check("a document without the page-world hook reports no face", getFontsData(new globalThis.Document()).length === 0);

// the face is recorded while the page waits for the constructor, which used to report it later
{
	const buffer = new ArrayBuffer(4);
	buffer.transfer();
	let error;
	try {
		new globalThis.FontFace("Detached", buffer);
	} catch (thrownError) {
		error = thrownError;
	}
	check("a source the hook cannot copy does not make the constructor throw", !error);
}

{
	globalThis.document.fonts.clear();
	check("clearing the fonts removes every face", getFontsData().length === 0);
}

{
	check("no worklet is reported before one is added", getWorkletsData().length === 0);
	globalThis.CSS.paintWorklet.addModule("worklet.js", { credentials: "include" });
	const worklets = getWorkletsData();
	check("a worklet is reported with its resolved URL and its options",
		worklets.length === 1 && worklets[0].moduleURL === "https://example.com/dir/worklet.js" && worklets[0].options.credentials === "include");
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nall checks passed");
Deno.exit(failures ? 1 : 0);

function getFontData(family) {
	return getFontsData().find(fontData => fontData["font-family"] === family);
}

function sameKeys(object, keys) {
	return Object.keys(object).sort().join() === keys.slice().sort().join();
}

function check(label, condition) {
	if (!condition) {
		failures++;
	}
	console.log((condition ? "PASS" : "FAIL") + " " + label);
}

// the stub models only what the hook touches while it installs itself and while it reports a face,
// and a document that calls its listeners, so that a request is answered synchronously the way a
// browser answers it; it is deliberately not a DOM
function installStubs() {
	class StubFontFace {
		constructor(family, source, descriptors = {}) {
			const parsed = Object.values(descriptors).every(value => value !== "invalid");
			this.family = parsed ? "\"" + family.replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\"" : "";
			this.style = parsed ? descriptors.style || "normal" : "";
			this.weight = parsed ? descriptors.weight || "normal" : "";
			this.stretch = parsed ? "normal" : "";
			this.unicodeRange = parsed ? descriptors.unicodeRange || "U+0-10FFFF" : "";
			this.featureSettings = parsed ? "normal" : "";
			this.variationSettings = parsed ? "normal" : "";
			this.display = parsed ? "auto" : "";
			this.ascentOverride = parsed ? "normal" : "";
			this.descentOverride = parsed ? "normal" : "";
			this.lineGapOverride = parsed ? "normal" : "";
			this.sizeAdjust = parsed ? descriptors.sizeAdjust || "100%" : "";
		}
	}
	class StubDocument {
/*
 * Copyright 2010-2022 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

/* global setTimeout */

export {
	display
};

async function display(document, docContent, { disableFramePointerEvents, inPlace } = {}) {
	function getDoctypeString(doc) {
		const docType = doc.doctype;
		let docTypeString = "";
		if (docType) {
			docTypeString = "<!DOCTYPE " + docType.nodeName;
			if (docType.publicId) {
				docTypeString += " PUBLIC \"" + docType.publicId + "\"";
				if (docType.systemId) {
					docTypeString += " \"" + docType.systemId + "\"";
				}
			} else if (docType.systemId) {
				docTypeString += " SYSTEM \"" + docType.systemId + "\"";
			}
			if (docType.internalSubset) {
				docTypeString += " [" + docType.internalSubset + "]";
			}
			docTypeString += ">";
		}
		return docTypeString;
	}
	docContent = docContent.replace(/<noscript/gi, "<template disabled-noscript");
	docContent = docContent.replace(/<\/noscript/gi, "</template");
	const doc = document.implementation.createHTMLDocument("");
	doc.open();
	doc.write(docContent);
	doc.close();
	if (disableFramePointerEvents) {
		doc.querySelectorAll("iframe").forEach(element => {
			const pointerEvents = "pointer-events";
			if (element.style.getPropertyValue(pointerEvents) != "none" || element.style.getPropertyPriority(pointerEvents) != "important") {
				element.style.setProperty("--sf-" + pointerEvents, element.style.getPropertyValue(pointerEvents), element.style.getPropertyPriority(pointerEvents));
			}
			element.style.setProperty(pointerEvents, "none", "important");
		});
	}
	if (inPlace && doc.compatMode == document.compatMode && !doc.querySelector("script")) {
		await Promise.all(Array.from(doc.querySelectorAll("link[rel~=stylesheet][href]")).map(linkElement => new Promise(resolve => {
			const preloadElement = document.createElement("link");
			preloadElement.rel = "preload";
			preloadElement.as = "style";
			preloadElement.href = linkElement.getAttribute("href");
			preloadElement.onload = resolve;
			preloadElement.onerror = resolve;
			document.head.appendChild(preloadElement);
			setTimeout(resolve, 500);
		})));
		const documentElement = document.documentElement;
		const newDocumentElement = document.adoptNode(doc.documentElement);
		while (documentElement.attributes.length) {
			documentElement.removeAttribute(documentElement.attributes[0].name);
		}
		Array.from(newDocumentElement.attributes).forEach(attribute => documentElement.setAttribute(attribute.name, attribute.value));
		documentElement.replaceChildren(...newDocumentElement.childNodes);
		if (document.querySelector("link[rel~=stylesheet][href]")) {
			const hideStyleElement = document.createElement("style");
			hideStyleElement.textContent = "html{visibility:hidden}";
			document.head.appendChild(hideStyleElement);
			const start = Date.now();
			while (Date.now() - start < 500 && Array.from(document.querySelectorAll("link[rel~=stylesheet][href]")).some(linkElement => !linkElement.sheet)) {
				await new Promise(resolve => setTimeout(resolve, 10));
			}
			hideStyleElement.remove();
		}
	} else {
		document.open();
		document.write(getDoctypeString(doc));
		document.write(doc.documentElement.outerHTML);
		document.close();
	}
	document.querySelectorAll("template[disabled-noscript]").forEach(element => {
		const noscriptElement = document.createElement("noscript");
		element.removeAttribute("disabled-noscript");
		Array.from(element.attributes).forEach(attribute => noscriptElement.setAttribute(attribute.name, attribute.value));
		noscriptElement.textContent = element.innerHTML;
		element.parentElement.replaceChild(noscriptElement, element);
	});
	document.documentElement.setAttribute("data-sfz", "");
	document.querySelectorAll("link[rel*=icon]").forEach(element => element.replaceWith(element.cloneNode(true)));
}5a4cb96 announce reopened documents and harden the page-world records
5aab563 record intersection observers without retaining them
92f9e9a stop observing the document before a capture
b910278 keep the serialised adopted stylesheet text for one capture only
d535283 keep the size of the picture source the browser picked
41d566a bump up version
a1efabc stop downloading the alternative images the option removes
0c7b3d6 bump up version
npm not allowed

exec
/run/current-system/sw/bin/zsh -lc 'deno run --allow-read --allow-run test/run.js' in /home/at/code/chrome/single-file-core
exec
/run/current-system/sw/bin/zsh -lc "find /tmp -maxdepth 2 -iname '*playwright*' -o -iname '*puppeteer*'; python - <<'PY'
import importlib.util
for m in ['selenium', 'websocket', 'playwright']:
 print(m,importlib.util.find_spec(m))
PY
ls /home/at/.cache/selenium; google-chrome --version; firefox --version; cat .git/config" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-dbus-broker.service-Ig1DVS’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-systemd-logind.service-LcL1Vb’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-postgresql.service-ouy9gU’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-beszel-agent.service-toI7os’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-chronyd.service-VIafmj’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-irqbalance.service-xc4MkZ’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-nats.service-wO2j2O’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-prometheus-node-exporter.service-DrB8wi’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-questdb.service-OGD1m1’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-upower.service-BrOi9F’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-beesd@root.service-PzStB0’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-nscd.service-pkCgm9’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-syncthing.service-nf7fDm’: Permission denied
find: ‘/tmp/systemd-private-a0e9af8afce04626b8f8a77c04ef715f-polkit.service-2XGt0w’: Permission denied
Traceback (most recent call last):
  File "<stdin>", line 1, in <module>
ImportError: No module named util
se-metadata.json
Google Chrome 155.0.8059.39 
Mozilla Firefox 157.0.1
[core]
	repositoryformatversion = 0
	filemode = true
	bare = false
	logallrefupdates = true
[remote "origin"]
	url = https://github.com/gildas-lormeau/single-file-core
	fetch = +refs/heads/*:refs/remotes/origin/*
[branch "main"]
	remote = origin
	merge = refs/heads/main
	rebase = true
[branch "prime"]
	vscode-merge-base = origin/main

 succeeded in 19387ms:
PASS sfz-harness/adopted-stylesheets-hook.js (25 checks)
PASS sfz-harness/byte-map.js (19 checks)
PASS sfz-harness/canvas-snapshot-resize.js (8 checks)
PASS sfz-harness/charset-round-trip.js (11 checks)
PASS sfz-harness/check-determinism.js (7 checks)
PASS sfz-harness/content-type-sniffing.js (9 checks)
PASS sfz-harness/css-fonts-minifier.js (48 checks)
PASS sfz-harness/css-property-filter.js (33 checks)
PASS sfz-harness/css-rules-minifier.js (22 checks)
PASS sfz-harness/document-open-hook.js (22 checks)
PASS sfz-harness/entry-compression.js (10 checks)
PASS sfz-harness/extractor-locate.js (22 checks)
PASS sfz-harness/filename-characters.js (29 checks)
PASS sfz-harness/filename-max-length.js (28 checks)
PASS sfz-harness/font-face-composite.js (21 checks)
PASS sfz-harness/font-face-hook.js (23 checks)
PASS sfz-harness/format-rules.js (92 checks)
PASS sfz-harness/image-quality.js (18 checks)
PASS sfz-harness/image-resize-failure.js (3 checks)
PASS sfz-harness/image-resize-larger.js (5 checks)
PASS sfz-harness/inlined-functions.js (7 checks)
PASS sfz-harness/intersection-observer-hook.js (26 checks)
PASS sfz-harness/option-wiring.js (7 checks)
PASS sfz-harness/pages-archive.js (61 checks)
PASS sfz-harness/pages-router.js (8 checks)
PASS sfz-harness/png-length-collision.js (21 checks)
PASS sfz-harness/relocation-cost.js (18 checks)
PASS sfz-harness/resource-order.js (5 checks)
PASS sfz-harness/stored-trigger.js (10 checks)
PASS sfz-harness/svg-image-size.js (9 checks)
PASS sfz-harness/zip64.js (13 checks)
PASS capture/accept-header.js (3 checks)
PASS capture/alternative-images.js (20 checks)
PASS capture/archive-cross-origin.js (19 checks)
PASS capture/archive-failed-resources.js (12 checks)
PASS capture/cancel.js (7 checks)
PASS capture/canonical-link.js (4 checks)
PASS capture/compress-css-option.js (3 checks)
PASS capture/content-scripts-load.js (5 checks)
PASS capture/custom-stylesheet.js (10 checks)
PASS capture/deferred-content-options.js (14 checks)
PASS capture/emptied-layer-statements.js (12 checks)
PASS capture/error-status-bodies.js (10 checks)
PASS capture/escaped-identifiers.js (39 checks)
PASS capture/font-declared-values.js (9 checks)
PASS capture/font-face-selection.js (10 checks)
PASS capture/font-import-order.js (12 checks)
PASS capture/font-payload-sharing.js (15 checks)
PASS capture/font-shorthand-size.js (50 checks)
PASS capture/font-src-tech.js (10 checks)
PASS capture/font-stretch-match.js (15 checks)
PASS capture/font-supplementary-characters.js (5 checks)
PASS capture/font-weight-merge.js (17 checks)
PASS capture/font-weight-range-match.js (14 checks)
PASS capture/font-width-descriptor.js (6 checks)
PASS capture/frame-order.js (8 checks)
PASS capture/frame-progress.js (8 checks)
PASS capture/frame-src-attribute.js (8 checks)
PASS capture/generated-resources.js (12 checks)
PASS capture/image-payload-sharing.js (14 checks)
PASS capture/image-resize-targets.js (5 checks)
PASS capture/image-variables-order.js (4 checks)
PASS capture/import-cascade-context.js (19 checks)
PASS capture/import-inline-wrapping.js (12 checks)
PASS capture/import-order.js (9 checks)
PASS capture/infobar-animations.js (18 checks)
PASS capture/invoked-hidden-content.js (13 checks)
PASS capture/layer-order-model.js (29 checks)
PASS capture/live-stylesheet-fallback.js (19 checks)
PASS capture/maff-metadata.js (15 checks)
PASS capture/manifest.js (26 checks)
PASS capture/manual-slot-assignment.js (10 checks)
PASS capture/model-element.js (14 checks)
PASS capture/namespaced-selectors.js (15 checks)
PASS capture/nested-declarations-order.js (12 checks)
PASS capture/nested-rule-walks.js (41 checks)
PASS capture/nesting-repair.js (35 checks)
PASS capture/nesting-selector-lists.js (35 checks)
PASS capture/progress-listener.js (8 checks)
PASS capture/raw-text-escaping.js (9 checks)
PASS capture/referrer-meta.js (3 checks)
PASS capture/referrer-policy.js (17 checks)
PASS capture/resource-bom.js (5 checks)
PASS capture/resource-cap.js (9 checks)
PASS capture/revert-layer-declarations.js (30 checks)
PASS capture/scope-cascade.js (14 checks)
PASS capture/scope-relative-selectors.js (9 checks)
PASS capture/scope-root-matching.js (47 checks)
PASS capture/script-uri-sanitization.js (15 checks)
PASS capture/selector-specificity.js (69 checks)
PASS capture/sibling-positions.js (15 checks)
PASS capture/starting-style-rules.js (7 checks)
PASS capture/state-dependent-ancestors.js (18 checks)
PASS capture/stylesheet-dedup.js (74 checks)
PASS capture/stylesheet-referrer.js (18 checks)
PASS capture/unknown-at-rules.js (6 checks)
PASS capture/unsupported-selector-rules.js (9 checks)
PASS capture/value-validity.js (37 checks)
PASS capture/video-posters.js (4 checks)

99 suites, 1765 checks, 7 files skipped as tools or helpers
all suites passed

exec
/run/current-system/sw/bin/zsh -lc "rg -n 'compression\\.display|archive\\.display|\\.display\\(document|single-file-hooks-frames|single-file-frames.js' ../SingleFile/src ../SingleFile/manifest* 2>/dev/null | head -100; command -v python3 chromedriver geckodriver; node -v; cat single-file-hooks-frames.js; sed -n '170,245p' processors/hooks/content/content-hooks-frames-web.js; sed -n '1,180p' processors/hooks/content/content-hooks-frames.js" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
../SingleFile/manifest.json:22:				"lib/single-file-frames.js",
../SingleFile/manifest.json:35:				"lib/single-file-hooks-frames.js"
../SingleFile/src/ui/content/content-ui-editor-web.js:352:				await singlefile.helper.display(document, docContent, { disableFramePointerEvents: true });
../SingleFile/src/lib/single-file/core/bg/scripts.js:36:	"lib/single-file-frames.js"
../SingleFile/src/ui/bg/ui-viewer.js:42:				await singlefile.helper.display(document, docContent);
/run/current-system/sw/bin/python3
v26.11.1
/*
 * Copyright 2010-2022 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

import "./processors/hooks/content/content-hooks-frames-web.js";		const method = target[methodName];
		if (typeof method == "function") {
			target[methodName] = function () {
				try {
					return hook.call(this, method, arguments);
				} catch (error) {
					error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
					throw error;
				}
			};
			target[methodName].toString = function () { return "function " + methodName + "() { [native code] }"; };
			setFunctionName(target[methodName], methodName);
			Object.defineProperty(target[methodName], "length", { value: method.length, configurable: true });
		}
	}

	function onLoadDeferredContentStart(event) {
		loadDeferredContentStart(false, getMinZoomFactor(event));
	}

	function onLoadDeferredContentKeepZoomLevelStart(event) {
		loadDeferredContentStart(true, getMinZoomFactor(event));
	}

	function getMinZoomFactor(event) {
		try {
			const { minZoomFactor } = JSON.parse(event.detail);
			return minZoomFactor > 0 && minZoomFactor <= 1 ? minZoomFactor : 0;
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			return 0;
		}
	}

	function onLoadDeferredContentEnd() {
		loadDeferredContentEnd();
	}

	function onLoadDeferredContentKeepZoomLevelEnd() {
		loadDeferredContentEnd(true);
	}

	function onLoadDeferredContentResetZoomLevel() {
		const transform = document.documentElement.style.getPropertyValue("-sf-transform");
		const transformPriority = document.documentElement.style.getPropertyPriority("-sf-transform");
		const transformOrigin = document.documentElement.style.getPropertyValue("-sf-transform-origin");
		const transformOriginPriority = document.documentElement.style.getPropertyPriority("-sf-transform-origin");
		const minHeight = document.documentElement.style.getPropertyValue("-sf-min-height");
		const minHeightPriority = document.documentElement.style.getPropertyPriority("-sf-min-height");
		document.documentElement.style.setProperty("transform", transform, transformPriority);
		document.documentElement.style.setProperty("transform-origin", transformOrigin, transformOriginPriority);
		document.documentElement.style.setProperty("min-height", minHeight, minHeightPriority);
		document.documentElement.style.removeProperty("-sf-transform");
		document.documentElement.style.removeProperty("-sf-transform-origin");
		document.documentElement.style.removeProperty("-sf-min-height");
		resetScreenSize();
	}

	function onDispatchScrollStart() {
		dispatchScrollEvent = true;
	}

	function onDispatchScrollEnd() {
		dispatchScrollEvent = false;
	}

	function onBlockCookiesStart() {
		try {
			document.__defineGetter__("cookie", () => { throw new Error("document.cookie temporary blocked by SingleFile"); });
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
	}

	function onBlockCookiesEnd() {
/*
 * Copyright 2010-2022 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

const LOAD_DEFERRED_CONTENT_START_EVENT = "single-file-load-deferred-content-start";
const LOAD_DEFERRED_CONTENT_END_EVENT = "single-file-load-deferred-content-end";
const LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_START_EVENT = "single-file-load-deferred-content-keep-zoom-level-start";
const LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_END_EVENT = "single-file-load-deferred-content-keep-zoom-level-end";
const LOAD_DEFERRED_CONTENT_RESET_ZOOM_LEVEL_EVENT = "single-file-load-deferred-content-keep-zoom-level-reset";
const LOAD_DEFERRED_CONTENT_RESET_EVENT = "single-file-load-deferred-content-reset";
const BLOCK_COOKIES_START_EVENT = "single-file-block-cookies-start";
const BLOCK_COOKIES_END_EVENT = "single-file-block-cookies-end";
const DISPATCH_SCROLL_START_EVENT = "single-file-dispatch-scroll-event-start";
const DISPATCH_SCROLL_END_EVENT = "single-file-dispatch-scroll-event-end";
const BLOCK_STORAGE_START_EVENT = "single-file-block-storage-start";
const BLOCK_STORAGE_END_EVENT = "single-file-block-storage-end";
const LOAD_IMAGE_EVENT = "single-file-load-image";
const IMAGE_LOADED_EVENT = "single-file-image-loaded";
const GET_FONTS_REQUEST_EVENT = "single-file-request-get-fonts";
const GET_FONTS_RESPONSE_EVENT = "single-file-response-get-fonts";
const GET_WORKLETS_REQUEST_EVENT = "single-file-request-get-worklets";
const GET_WORKLETS_RESPONSE_EVENT = "single-file-response-get-worklets";

const CustomEvent = globalThis.CustomEvent;
const document = globalThis.document;
const JSON = globalThis.JSON;

export {
	getFontsData,
	getWorkletsData,
	loadDeferredContentStart,
	loadDeferredContentEnd,
	loadDeferredContentResetZoomLevel,
	LOAD_IMAGE_EVENT,
	IMAGE_LOADED_EVENT
};

// the fonts and the worklets are recorded in the page world of each document, which is asked for them
// only when a capture needs them, so nothing in this world has to listen to the page before
function getFontsData(doc = document) {
	return requestPageData(doc, GET_FONTS_REQUEST_EVENT, GET_FONTS_RESPONSE_EVENT);
}

function getWorkletsData(doc = document) {
	return requestPageData(doc, GET_WORKLETS_REQUEST_EVENT, GET_WORKLETS_RESPONSE_EVENT);
}

// the page world answers with objects rather than JSON, which it would build with the page's own
// prototypes, and they are copied here
function requestPageData(doc, requestEventName, responseEventName) {
	let data = [];
	if (doc && typeof doc.dispatchEvent == "function") {
		const onResponse = event => {
			try {
				data = Array.from(event.detail || [], item => Object.assign({}, item));
				// eslint-disable-next-line no-unused-vars
			} catch (error) {
				// ignored
			}
		};
		doc.addEventListener(responseEventName, onResponse);
		try {
			doc.dispatchEvent(new CustomEvent(requestEventName));
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
		doc.removeEventListener(responseEventName, onResponse);
	}
	return data;
}

function loadDeferredContentStart(options) {
	if (options.loadDeferredContentBlockCookies) {
		document.dispatchEvent(new CustomEvent(BLOCK_COOKIES_START_EVENT));
	}
	if (options.loadDeferredContentBlockStorage) {
		document.dispatchEvent(new CustomEvent(BLOCK_STORAGE_START_EVENT));
	}
	if (options.loadDeferredContentDispatchScrollEvent) {
		document.dispatchEvent(new CustomEvent(DISPATCH_SCROLL_START_EVENT));
	}
	const detail = JSON.stringify({ minZoomFactor: options.loadDeferredContentMinZoomFactor });
	if (options.loadDeferredContentKeepZoomLevel) {
		document.dispatchEvent(new CustomEvent(LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_START_EVENT, { detail }));
	} else {
		document.dispatchEvent(new CustomEvent(LOAD_DEFERRED_CONTENT_START_EVENT, { detail }));
	}
}

function loadDeferredContentEnd(options) {
	if (options.loadDeferredContentBlockCookies) {
		document.dispatchEvent(new CustomEvent(BLOCK_COOKIES_END_EVENT));
	}
	if (options.loadDeferredContentBlockStorage) {
		document.dispatchEvent(new CustomEvent(BLOCK_STORAGE_END_EVENT));
	}
	if (options.loadDeferredContentDispatchScrollEvent) {
		document.dispatchEvent(new CustomEvent(DISPATCH_SCROLL_END_EVENT));
	}
	if (options.loadDeferredContentKeepZoomLevel) {
		document.dispatchEvent(new CustomEvent(LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_END_EVENT));
	} else {
		document.dispatchEvent(new CustomEvent(LOAD_DEFERRED_CONTENT_END_EVENT));
	}
}

function loadDeferredContentResetZoomLevel(options) {
	if (options.loadDeferredContentKeepZoomLevel) {
		document.dispatchEvent(new CustomEvent(LOAD_DEFERRED_CONTENT_RESET_ZOOM_LEVEL_EVENT));
	} else {
		document.dispatchEvent(new CustomEvent(LOAD_DEFERRED_CONTENT_RESET_EVENT));
	}
}
exec
/run/current-system/sw/bin/zsh -lc "cat > /tmp/singlefile-review-browser.mjs <<'JS'
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
const profile = await mkdtemp('/tmp/singlefile-review-');
const chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=0',"'`--user-data-dir=${profile}`,'"'about:blank'],{stdio:['ignore','ignore','pipe']});
let stderr='';
const wsurl=await new Promise((resolve,reject)=>{chrome.stderr.on('data',d=>{stderr+=d;const m=stderr.match(/DevTools listening on (ws:\\/\\/["'^'"\\s]+)/);if(m)resolve(m[1]);});chrome.on('exit',()=>reject(new Error(stderr)));});
const ws=new WebSocket(wsurl);await new Promise(r=>ws.onopen=r);
let id=0;const pending=new Map();ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);if(m.error)reject(m.error);else resolve(m.result);}};
const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params,sessionId}));});
const page=async()=>{const {targetId}=await send('Target.createTarget',{url:'about:blank'});const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});return {send:(m,p)=>send(m,p,sessionId),eval:async(expression,contextId)=>{const r=await send('Runtime.evaluate',{expression,contextId,returnByValue:true,awaitPromise:true},sessionId);return r.exceptionDetails||r.result.value;},close:()=>send('Target.closeTarget',{targetId})};};
const hook=await readFile('/home/at/code/chrome/single-file-core/processors/hooks/content/content-hooks-frames-web.js','utf8');
const baseHook=execFileSync('git',['show','b910278:processors/hooks/content/content-hooks-frames-web.js'],{cwd:'/home/at/code/chrome/single-file-core',encoding:'utf8'});
const probe="'`(()=>{let answered=false;const listener=()=>answered=true;document.addEventListener('"'single-file-response-fetch-supported',listener);document.dispatchEvent(new CustomEvent('single-file-request-fetch-supported'));document.removeEventListener('single-file-response-fetch-supported',listener);return answered})()"'`;
try {
 for (const [version,source] of [['"'base',baseHook],['head',hook]]) {
  const p=await page();await p.eval(source);console.log(version,'initial',await p.eval(probe));
  console.log(version,'open',await p.eval("'`(async()=>{document.open();document.write('"'<p>new page</p>');document.close();await new Promise(r=>setTimeout(r));return "'${probe}})()`));
  const {frameTree}=await p.send('"'Page.getFrameTree');const {executionContextId}=await p.send('Page.createIsolatedWorld',{frameId:frameTree.frame.id,worldName:'test'});
  console.log(version,'isolated doc open',await p.eval("'`(async()=>{document.open();document.write('"'<p>isolated new page</p>');document.close();await new Promise(r=>setTimeout(r));return true})()"'`,executionContextId));
  console.log(version,'"'after isolated open',await p.eval(probe));
  await p.close();
 }
} finally {ws.close();chrome.kill();await new Promise(r=>chrome.on('exit',r));await rm(profile,{recursive:true,force:true});}
JS
node /tmp/singlefile-review-browser.mjs" in /home/at/code/chrome/single-file-core
 succeeded in 97ms:
base initial true
base open true
base isolated doc open true
base after isolated open true
head initial true
head open true
head isolated doc open true
head after isolated open false

exec
/run/current-system/sw/bin/zsh -lc "cat ../SingleFile/src/ui/bg/ui-viewer.js; cat ../SingleFile/manifest.json | head -65; sed -n '280,385p' ../SingleFile/src/ui/content/content-ui-editor-web.js; rg -n 'initUserScriptHandler|document\\.open\\(|document\\.write\\(' ../SingleFile/src | head -60; sed -n '160,210p' core/index.js; sed -n '310,405p' processors/frame-tree/content/content-frame-tree.js" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
/*
 * Copyright 2010-2020 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

/* global browser, document, location, singlefile, fetch, URLSearchParams, prompt */

import * as zip from "../../../lib/single-file-zip.js";
import { onError, setLabels } from "./../common/common-content-ui.js";

globalThis.zip = zip;
zip.configure({ workerURI: "/lib/single-file-z-worker.js", workerStartupTimeout: 2000 });
setLabels({ ERROR_TITLE_MESSAGE: browser.i18n.getMessage("topPanelError") });
globalThis.onload = async () => {
	try {
		const params = new URLSearchParams(location.search);
		const blobURI = params.get("blobURI");
		if (blobURI.startsWith("blob:")) {
			const compressed = params.has("compressed");
			const response = await fetch(blobURI);
			if (compressed) {
				const blob = await response.blob();
				const { docContent } = await singlefile.helper.extract(blob, { prompt });
				await singlefile.helper.display(document, docContent);
			} else {
				const text = await response.text();
				document.write(text);
				document.close();
			}
		}
	} catch (error) {
		onError(error && (error.message || error.toString()));
	}
};{
	"name": "SingleFile",
	"author": "Gildas Lormeau",
	"homepage_url": "https://www.getsinglefile.com",
	"icons": {
		"16": "src/ui/resources/icon_16.png",
		"32": "src/ui/resources/icon_32.png",
		"48": "src/ui/resources/icon_48.png",
		"64": "src/ui/resources/icon_64.png",
		"128": "src/ui/resources/icon_128.png"
	},
	"version": "1.29.0",
	"description": "__MSG_extensionDescription__",
	"content_scripts": [
		{
			"matches": [
				"<all_urls>"
			],
			"run_at": "document_start",
			"js": [
				"lib/chrome-browser-polyfill.js",
				"lib/single-file-frames.js",
				"lib/single-file-extension-frames.js"
			],
			"all_frames": true,
			"match_about_blank": true,
			"match_origin_as_fallback": true
		},
		{
			"matches": [
				"<all_urls>"
			],
			"run_at": "document_start",
			"js": [
				"lib/single-file-hooks-frames.js"
			],
			"all_frames": true,
			"match_about_blank": true,
			"match_origin_as_fallback": true,
			"world": "MAIN"
		},
		{
			"matches": [
				"<all_urls>"
			],
			"run_at": "document_start",
			"js": [
				"lib/web-stream.js",
				"lib/chrome-browser-polyfill.js",
				"lib/single-file-bootstrap.js",
				"lib/single-file-extension-bootstrap.js",
				"lib/single-file-infobar.js"
			]
		}
	],
	"background": {
		"page": "src/core/bg/background.html"
	},
	"sidebar_action": {
		"browser_style": true,
		"default_title": "SingleFile",
		"default_panel": "src/ui/pages/panel.html",
		"default_icon": "src/ui/resources/icon_128.png",
		"open_at_install": false
	},
					method: "displayInfobar",
					content
				}), "*");
			}
			if (message.method == "download") {
				try {
					await downloadPageForeground({
						content: message.content,
						filename: message.filename,
						mimeType: message.mimeType
					}, { sharePage: message.sharePage });
				} catch (error) {
					console.log(error); // eslint-disable-line no-console
					window.parent.postMessage(JSON.stringify({ method: "onError", error: error.message }), "*");
				}
			}
		};
		window.onresize = reflowNotes;
		document.ondragover = event => event.preventDefault();
		document.ondrop = async event => {
			if (event.dataTransfer.files && event.dataTransfer.files[0]) {
				const file = event.dataTransfer.files[0];
				event.preventDefault();
				let content = new TextDecoder().decode(await file.arrayBuffer());
				const compressContent = /<html[^>]* data-sfz[^>]*>/i.test(content);
				if (compressContent) {
					await init({ content: file, compressContent }, { filename: file.name });
					droppedArchiveContent = Array.from(new Uint8Array(await file.arrayBuffer()));
				} else {
					const isMHTML = /\.mhtml?$|\.mht$/i.test(file.name);
					let filename = file.name || "Untitled.html";
					filename = filename.replace(/(\.mhtml|\.mht)$/i, ".html");
					if (!filename.endsWith(".html")) {
						filename += ".html";
					}
					if (isMHTML) {
						const { data } = await convert(content, { DOMParser: globalThis.DOMParser });
						content = data;
					}
					await init({ content }, { filename, isMHTML });
				}
			}
		};
	}

	async function init({ content, password, compressContent, url, pagePath }, { filename, reset, isMHTML } = {}) {
		await initConstants();
		if (compressContent) {
			const zipOptions = {
				useWebWorkers: false
			};
			if (pagePath === undefined) {
				resetArchive();
				if (await initArchive(content, password, zipOptions, filename)) {
					return;
				}
			}
			const { docContent, origDocContent, resources, url } = await singlefile.helper.extract(content, {
				password,
				prompt,
				zipOptions,
				pagePath,
				excludedPaths: archivePages && !pagePath ? [PAGES_PREFIX, RESERVED_FILES_PREFIX] : undefined,
				aliases: archivePages && pagePath !== undefined ? archiveManifest.aliases : undefined
			});
			pageResources = resources;
			pageUrl = url;
			pageCompressContent = true;
			const contentDocument = (new DOMParser()).parseFromString(docContent, "text/html");
			if (detectSavedPage(contentDocument)) {
				const { saveUrl } = singlefile.helper.extractInfobarData(contentDocument);
				pageUrl = saveUrl;
				await singlefile.helper.display(document, docContent, { disableFramePointerEvents: true });
				const infobarElement = document.querySelector(singlefile.helper.INFOBAR_TAGNAME);
				if (infobarElement) {
					infobarElement.remove();
				}
				initPage();
				if (!archivePages) {
					let icon;
					const origContentDocument = (new DOMParser()).parseFromString(origDocContent, "text/html");
					const iconElement = origContentDocument.querySelector("link[rel*=icon]");
					if (iconElement) {
						const iconResource = resources.find(resource => resource.filename == iconElement.getAttribute("href"));
						if (iconResource && iconResource.content) {
							icon = await getDataURI(await (await fetch(iconResource.content)).blob());
						} else {
							icon = iconElement.href;
						}
					}
					window.parent.postMessage(JSON.stringify({
						method: "onInit",
						title: document.title,
						icon,
						filename,
						reset,
						formatPageEnabled: isProbablyReaderable(document)
					}), "*");
				}
			}
		} else {
			const contentDocument = (new DOMParser()).parseFromString(content, "text/html");
			if (detectSavedPage(contentDocument) || isMHTML) {
				resetArchive();
				pageCompressContent = false;
				droppedArchiveContent = undefined;
../SingleFile/src/ui/bg/ui-editor.js:507:	// frame document was rewritten with document.write(), so the frame is
../SingleFile/src/ui/bg/ui-viewer.js:45:				document.write(text);
		{ action: "insertVariables" },
		{ action: "removeEmptyMediaAutoplay" },
		{ option: "compressHTML", action: "compressHTML" },
		{ action: "cleanupPage" }
	],
	parallel: [
		{ option: "readMaffMetadata", action: "readMAFFMetaData" },
		{ action: "setDocInfo" }
	]
}, {
	sequential: [
		{ action: "loadOptionsFromPage" },
		{ option: "saveFilenameTemplateData", action: "saveFilenameTemplateData" },
	]
}];

class Runner {
	constructor(options, processorHelper, root) {
		const rootDocDefined = root && options.doc;
		this.root = root;
		this.options = options;
		this.options.url = this.options.url || (rootDocDefined && this.options.doc.documentURI);
		const matchResourceReferrer = this.options.url.match(/^.*\//);
		this.options.resourceReferrer = this.options.passReferrerOnError && matchResourceReferrer && matchResourceReferrer[0];
		this.options.baseURI = rootDocDefined && (testValidURL(this.options.doc.baseURI) ? this.options.doc.baseURI : this.options.url);
		this.options.rootDocument = root;
		this.options.updatedResources = this.options.updatedResources || {};
		this.options.fontTests = new Map();
		this.options.stylesheetReferrers = new Map();
		if (root && !this.options.saveFilenameTemplateData && (this.options.openEditor || /{digest-sha-\d/.test(this.options.filenameTemplate))) {
			this.options.saveFilenameTemplateData = true;
			this.options.omitReferrerInTemplateData = !/{url-referrer/.test(this.options.filenameTemplate);
		}
		this.batchRequest = new BatchRequest();
		this.processor = new Processor(options, processorHelper, this.batchRequest);
		if (rootDocDefined) {
			const docData = util.preProcessDoc(this.options.doc, this.options.win, this.options);
			this.options.canvases = docData.canvases;
			this.options.fonts = docData.fonts;
			this.options.worklets = docData.worklets;
			this.options.stylesheets = docData.stylesheets;
			this.options.linkStylesheets = docData.linkStylesheets;
			this.options.images = docData.images;
			this.options.posters = docData.posters;
			this.options.videos = docData.videos;
			this.options.usedFonts = docData.usedFonts;
			this.options.usedFontsCharacters = docData.usedFontsCharacters;
			this.options.shadowRoots = docData.shadowRoots;
			this.options.referrer = docData.referrer;
			this.options.adoptedStyleSheets = docData.adoptedStyleSheets;
			this.options.manifestData = docData.manifestData;
			frameDoc = frameElement.contentDocument;
			frameWindow = frameElement.contentWindow;
			frameWindow.stop();
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
		if (frameDoc) {
			try {
				clearFrameTimeout("requestTimeouts", sessionId, windowId);
				processFrames(frameDoc, options, windowId, sessionId, waitForFrames);
				frames.push(getFrameData(frameDoc, frameWindow, windowId, options, frameElement.scrolling));
				// eslint-disable-next-line no-unused-vars
			} catch (error) {
				frames.push({ windowId, processed: true });
			}
		} else if (!waitForFrames) {
			// the frame is cross-origin or sandboxed, so its document is out of reach. Re-parsing
			// srcdoc is the only source left here, and it is markup only: no script has run and
			// nothing is rendered. When there is time to wait, the fallback is kept for the frames
			// that never answer instead, so a frame that does answer wins with its rendered data
			const fallbackFrameData = getFrameFallback(sessionId, windowId);
			if (fallbackFrameData) {
				clearFrameTimeout("requestTimeouts", sessionId, windowId);
				frames.push(fallbackFrameData);
			}
		}
	});
	sendInitResponse({ frames, sessionId, requestedFrameId: doc.documentElement.dataset.requestedFrameId && parentWindowId });
	delete doc.documentElement.dataset.requestedFrameId;
}

function clearFrameTimeout(type, sessionId, windowId) {
	const session = sessions.get(sessionId);
	if (session && session[type]) {
		const timeout = session[type][windowId];
		if (timeout) {
			globalThis.clearTimeout(timeout);
			delete session[type][windowId];
		}
	}
}

function createFrameResponseTimeout(sessionId, windowId) {
	const session = sessions.get(sessionId);
	if (session && session.responseTimeouts) {
		session.responseTimeouts[windowId] = globalThis.setTimeout(() => sendInitResponse({ frames: [getFrameFallback(sessionId, windowId) || { windowId, processed: true }], sessionId: sessionId }), TIMEOUT_INIT_RESPONSE_MESSAGE);
	}
}

function setFrameFallback(sessionId, windowId, getFallbackFrameData) {
	const session = sessions.get(sessionId);
	if (session) {
		if (!session.frameFallbacks) {
			session.frameFallbacks = {};
		}
		session.frameFallbacks[windowId] = getFallbackFrameData;
	}
}

function getFrameFallback(sessionId, windowId) {
	const session = sessions.get(sessionId);
	const getFallbackFrameData = session && session.frameFallbacks && session.frameFallbacks[windowId];
	if (getFallbackFrameData) {
		return getFallbackFrameData();
	}
}

function getSrcdocFrameData(frameElement, windowId, options, sessionId) {
	const srcdoc = frameElement.getAttribute("srcdoc");
	if (srcdoc) {
		try {
			const frameDoc = new DOMParser().parseFromString(srcdoc, "text/html");
			processFrames(frameDoc, options, windowId, sessionId, false);
			return getFrameData(frameDoc, globalThis, windowId, options, frameElement.scrolling);
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
	}
}

function cleanupFrames(frameElements, parentWindowId, sessionId) {
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		frameElement.removeAttribute(helper.WIN_ID_ATTRIBUTE_NAME);
		try {
			sendMessage(frameElement.contentWindow, { method: CLEANUP_REQUEST_MESSAGE, windowId, sessionId });
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
	});
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		let frameDoc;

exec
/run/current-system/sw/bin/zsh -lc "cat ../SingleFile/src/lib/single-file/core/bg/scripts.js; rg -n 'single-file-hooks|hooksFrames|hooks-frames' ../SingleFile/src --glob '*.js'; cat doc/README.md 2>/dev/null | head; find doc -type f; sed -n '1,110p' processors/hooks/content/content-hooks-web.js 2>/dev/null; cat processors/hooks/content/content-hooks.js" in /home/at/code/chrome/single-file-core
 exited 1 in 0ms:
/*
 * Copyright 2010-2020 Gildas Lormeau
 * contact : gildas.lormeau <at> gmail.com
 * 
 * This file is part of SingleFile.
 *
 *   The code in this file is free software: you can redistribute it and/or 
 *   modify it under the terms of the GNU Affero General Public License 
 *   (GNU AGPL) as published by the Free Software Foundation, either version 3
 *   of the License, or (at your option) any later version.
 * 
 *   The code in this file is distributed in the hope that it will be useful, 
 *   but WITHOUT ANY WARRANTY; without even the implied warranty of 
 *   MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero 
 *   General Public License for more details.
 *
 *   As additional permission under GNU AGPL version 3 section 7, you may 
 *   distribute UNMODIFIED VERSIONS OF THIS file without the copy of the GNU 
 *   AGPL normally required by section 4, provided you include this license 
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

/* global browser, fetch, TextDecoder */

let contentScript, frameScript;

const contentScriptFiles = [
	"lib/web-stream.js",
	"lib/chrome-browser-polyfill.js",
	"lib/single-file.js"
];

const frameScriptFiles = [
	"lib/chrome-browser-polyfill.js",
	"lib/single-file-frames.js"
];

const basePath = "../../../";

export {
	inject
};

async function inject(tabId, options) {
	await initScripts(options);
	let scriptsInjected;
	if (!options.removeFrames) {
		try {
			await browser.tabs.executeScript(tabId, { code: frameScript, allFrames: true, matchAboutBlank: true, runAt: "document_start" });
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
	}
	try {
		await browser.tabs.executeScript(tabId, { code: contentScript, allFrames: false, runAt: "document_idle" });
		scriptsInjected = true;
		// eslint-disable-next-line no-unused-vars
	} catch (error) {
		// ignored
	}
	if (scriptsInjected) {
		if (options.frameId) {
			await browser.tabs.executeScript(tabId, { code: "document.documentElement.dataset.requestedFrameId = true", frameId: options.frameId, matchAboutBlank: true, runAt: "document_start" });
		}
	}
	return scriptsInjected;
}

async function initScripts(options) {
	const extensionScriptFiles = options.extensionScriptFiles || [];
	if (!contentScript && !frameScript) {
		[contentScript, frameScript] = await Promise.all([
			getScript(contentScriptFiles.concat(extensionScriptFiles)),
			getScript(frameScriptFiles)
		]);
	}
}

async function getScript(scriptFiles) {
	const scriptsPromises = scriptFiles.map(async scriptFile => {
		if (typeof scriptFile == "function") {
			return "(" + scriptFile.toString() + ")();";
		} else {
			const scriptResource = await fetch(browser.runtime.getURL(basePath + scriptFile));
			return new TextDecoder().decode(await scriptResource.arrayBuffer());
		}
	});
	let content = "";
	for (const scriptPromise of scriptsPromises) {
		content += await scriptPromise;
	}
	return content;
}doc/assets/singlefile-archive-byte-map.svg
doc/assets/singlefile-archive-lenses.svg
doc/singlefile-archive.md
cat: processors/hooks/content/content-hooks.js: No such file or directory

exec
/run/current-system/sw/bin/zsh -lc "python3 - <<'PY'
p='/tmp/singlefile-review-browser.mjs'
s=open(p).read()
pos=s.index('try {\\n for ')
s=s[:pos]+'''const server=createServer((req,res)=>{
 const source=req.url.includes('base')?baseHook:hook;
 res.writeHead(200,{'Content-Type':'text/html'});
 res.write('<"'!DOCTYPE html><script>'"'+source+'</script><body><p id=\"old\">old page</p><script>window.announcements=0; document.addEventListener(\"single-file-document-open\",()=>window.announcements++); setTimeout(()=>{const script=document.createElement(\"script\"); script.textContent = \"window.beforeWrite={readyState:document.readyState,hasCurrentScript:"'!!document.currentScript};document.write('"\\\\\\\\\\\\\\\"<p id=rewritten>rewritten</p>\\\\\\\\\\\\\\\");document.close()\";document.body.append(script);},30);</script>');
 setTimeout(()=>res.end('</body>'),1000);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
''' + s[pos:]
pos=s.index('\\n} finally')
s=s[:pos]+'''
 for (const version of ['base','head']) {
  const p=await page();await p.send('Page.enable');await p.send('Page.navigate',{url:"'`http://127.0.0.1:${server.address().port}/${version}`});
  await new Promise(r=>setTimeout(r,250));
  console.log(version,'"'dynamic write',await p.eval("'`({beforeWrite, announcements,answered:${probe},body:document.body.outerHTML})`));
  await p.close();
 }
 await new Promise(r=>server.close(r));
'"''' + s[pos:]
open(p,'w').write(s)
PY
node /tmp/singlefile-review-browser.mjs" in /home/at/code/chrome/single-file-core
 succeeded in 1471ms:
base initial true
base open true
base isolated doc open true
base after isolated open true
head initial true
head open true
head isolated doc open true
head after isolated open false
base dynamic write {
  beforeWrite: { readyState: 'loading', hasCurrentScript: true },
  announcements: 0,
  answered: true,
  body: '<body><p id="rewritten">rewritten</p></body>'
}
head dynamic write {
  beforeWrite: { readyState: 'loading', hasCurrentScript: true },
  announcements: 0,
  answered: false,
  body: '<body><p id="rewritten">rewritten</p></body>'
}

exec
/run/current-system/sw/bin/zsh -lc "rg -n 'project_doc|fallback' /home/at/.codex/config.toml || true; nl -ba processors/hooks/content/content-hooks-frames-web.js | sed -n '104,180p'; nl -ba processors/frame-tree/content/content-frame-tree.js | sed -n '86,117p'; git diff --check b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7; git status --short" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
   104		const observersData = new WeakMap();
   105		const fontFaces = new Map();
   106		const worklets = new Map();
   107	
   108		let dispatchScrollEvent;
   109		let adoptedStylesheetsData = new WeakMap();
   110		let adoptedStylesheetsTexts = new WeakMap();
   111		const shadowRootsData = new WeakMap();
   112	
   113		init();
   114		hookDocumentOpen();
   115	
   116		function init() {
   117			document.addEventListener(LOAD_DEFERRED_CONTENT_START_EVENT, onLoadDeferredContentStart);
   118			document.addEventListener(LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_START_EVENT, onLoadDeferredContentKeepZoomLevelStart);
   119			document.addEventListener(LOAD_DEFERRED_CONTENT_END_EVENT, onLoadDeferredContentEnd);
   120			document.addEventListener(LOAD_DEFERRED_CONTENT_KEEP_ZOOM_LEVEL_END_EVENT, onLoadDeferredContentKeepZoomLevelEnd);
   121			document.addEventListener(LOAD_DEFERRED_CONTENT_RESET_EVENT, resetScreenSize);
   122			document.addEventListener(LOAD_DEFERRED_CONTENT_RESET_ZOOM_LEVEL_EVENT, onLoadDeferredContentResetZoomLevel);
   123			document.addEventListener(DISPATCH_SCROLL_START_EVENT, onDispatchScrollStart);
   124			document.addEventListener(DISPATCH_SCROLL_END_EVENT, onDispatchScrollEnd);
   125			document.addEventListener(BLOCK_COOKIES_START_EVENT, onBlockCookiesStart);
   126			document.addEventListener(BLOCK_COOKIES_END_EVENT, onBlockCookiesEnd);
   127			document.addEventListener(BLOCK_STORAGE_START_EVENT, onBlockStorageStart);
   128			document.addEventListener(BLOCK_STORAGE_END_EVENT, onBlockStorageEnd);
   129			document.addEventListener(FETCH_SUPPORTED_REQUEST_EVENT, onFetchSupportedRequest);
   130			document.addEventListener(FETCH_REQUEST_EVENT, onFetchRequest);
   131			document.addEventListener(GET_ADOPTED_STYLESHEETS_REQUEST_EVENT, getAdoptedStylesheetsListener);
   132			document.addEventListener(CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT, clearAdoptedStylesheetsCache);
   133			document.addEventListener(GET_FONTS_REQUEST_EVENT, onGetFontsRequest);
   134			document.addEventListener(GET_WORKLETS_REQUEST_EVENT, onGetWorkletsRequest);
   135			document.addEventListener(BOOTSTRAP_EVENT, onBootstrap);
   136			document.addEventListener(DOCUMENT_OPEN_EVENT, onDocumentOpen);
   137		}
   138	
   139		function onDocumentOpen() {
   140			queueMicrotask(init);
   141		}
   142	
   143		// opening a document removes every listener of the document and of the window. open() always
   144		// does it, and write() and writeln() do it when the document is not being parsed, so these calls
   145		// are announced on the document they open, to the listeners of every world, which add themselves
   146		// back once the call has returned, rather than observing the document until a capture needs them
   147		function hookDocumentOpen() {
   148			DOCUMENT_OPEN_METHOD_NAMES.forEach(methodName => {
   149				let prototype = Object.getPrototypeOf(document);
   150				while (prototype && !Object.prototype.hasOwnProperty.call(prototype, methodName)) {
   151					prototype = Object.getPrototypeOf(prototype);
   152				}
   153				if (prototype) {
   154					hookMethod(prototype, methodName, function (method, args) {
   155						if (methodName == "open" || this.readyState != "loading" || !this.currentScript) {
   156							try {
   157								this.dispatchEvent(new CustomEvent(DOCUMENT_OPEN_EVENT));
   158								// eslint-disable-next-line no-unused-vars
   159							} catch (error) {
   160								// ignored
   161							}
   162						}
   163						return method.apply(this, args);
   164					});
   165				}
   166			});
   167		}
   168	
   169		function hookMethod(target, methodName, hook) {
   170			const method = target[methodName];
   171			if (typeof method == "function") {
   172				target[methodName] = function () {
   173					try {
   174						return hook.call(this, method, arguments);
   175					} catch (error) {
   176						error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
   177						throw error;
   178					}
   179				};
   180				target[methodName].toString = function () { return "function " + methodName + "() { [native code] }"; };
    86				}
    87			});
    88		}
    89	}
    90	init();
    91	
    92	export {
    93		getAsync,
    94		getSync,
    95		cleanup,
    96		initResponse,
    97		TIMEOUT_INIT_REQUEST_MESSAGE
    98	};
    99	
   100	// reopening the document removes these listeners, and the page-world hook announces the calls that
   101	// reopen it, so they are added back once the call has returned
   102	function init() {
   103		globalThis.addEventListener("message", onMessage, true);
   104		initUserScriptHandler();
   105		if (document) {
   106			document.addEventListener(DOCUMENT_OPEN_EVENT, onDocumentOpen);
   107		}
   108	}
   109	
   110	function onDocumentOpen() {
   111		Promise.resolve().then(init);
   112	}
   113	
   114	async function onMessage(event) {
   115		if (typeof event.data == "string" && event.data.startsWith(MESSAGE_PREFIX)) {
   116			event.preventDefault();
   117			event.stopPropagation();

codex
All 99 test suites pass, but Chromium testing confirmed two listener-restoration regressions that the stub tests miss. Both leave capture functionality disconnected after supported document-replacement operations.

Full review comments:

- [P2] Announce writes from dynamically inserted scripts — /home/at/code/chrome/single-file-core/processors/hooks/content/content-hooks-frames-web.js:155-155
  While a page response is still streaming, a timer can append an inline script that calls `document.write()`. In Chromium, this call has `readyState === "loading"` and a non-null `currentScript`, but still implicitly reopens the document. This guard suppresses the announcement, so the listeners removed by the write are never restored, breaking subsequent capture requests and frame responses. Do not treat `currentScript` as proof that a write cannot reopen the document.

- [P2] Preserve recovery for document opens outside the page world — /home/at/code/chrome/single-file-core/processors/hooks/content/content-hooks-frames-web.js:113-114
  When a userscript or extension content script reopens the document from an isolated world, it uses that world's native methods rather than these page-world wrappers, so no restoration event is dispatched. Replacing the observer entirely therefore leaves the capture listeners permanently removed. Confirmed in Chromium: an isolated-world `document.open()`/`write()`/`close()` sequence leaves fetch-support requests unanswered afterward, whereas the base branch restores them. Retain a recovery mechanism that also handles calls outside the patched realm.
All 99 test suites pass, but Chromium testing confirmed two listener-restoration regressions that the stub tests miss. Both leave capture functionality disconnected after supported document-replacement operations.

Full review comments:

- [P2] Announce writes from dynamically inserted scripts — /home/at/code/chrome/single-file-core/processors/hooks/content/content-hooks-frames-web.js:155-155
  While a page response is still streaming, a timer can append an inline script that calls `document.write()`. In Chromium, this call has `readyState === "loading"` and a non-null `currentScript`, but still implicitly reopens the document. This guard suppresses the announcement, so the listeners removed by the write are never restored, breaking subsequent capture requests and frame responses. Do not treat `currentScript` as proof that a write cannot reopen the document.

- [P2] Preserve recovery for document opens outside the page world — /home/at/code/chrome/single-file-core/processors/hooks/content/content-hooks-frames-web.js:113-114
  When a userscript or extension content script reopens the document from an isolated world, it uses that world's native methods rather than these page-world wrappers, so no restoration event is dispatched. Replacing the observer entirely therefore leaves the capture listeners permanently removed. Confirmed in Chromium: an isolated-world `document.open()`/`write()`/`close()` sequence leaves fetch-support requests unanswered afterward, whereas the base branch restores them. Retain a recovery mechanism that also handles calls outside the patched realm.
