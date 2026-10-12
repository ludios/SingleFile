OpenAI Codex v0.162.0
--------
workdir: /home/at/code/chrome/single-file-core
model: gpt-6.1-sol
provider: openai
approval: never
sandbox: danger-full-access
reasoning effort: xhigh
reasoning summaries: none
session id: 01a12d87-70c3-71f1-812b-02a126176447
--------
user
changes against 'b910278'
exec
/run/current-system/sw/bin/zsh -lc 'pwd; git status --short; git diff --stat b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7; find .. -name AGENTS.md -o -name AGENTS.override.md' in /home/at/code/chrome/single-file-core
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
../SingleFile/AGENTS.md

exec
/run/current-system/sw/bin/zsh -lc 'git diff b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7' in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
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
/run/current-system/sw/bin/zsh -lc 'for d in / /home /home/at /home/at/code /home/at/code/chrome /home/at/code/chrome/single-file-core; do for f in AGENTS.override.md AGENTS.md; do if [ -f "$d/$f" ]; then echo "=== $d/$f"; cat "$d/$f"; fi; done; done; ls -la; cat package.json 2>/dev/null; cat deno.json 2>/dev/null; git diff b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7 -- processors/hooks/content/content-hooks-frames.js processors/hooks/content/content-hooks-frames-web.js' in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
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

exec
/run/current-system/sw/bin/zsh -lc 'git diff b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7 -- test/capture/content-scripts-load.js test/capture/dom.js; cat test/run.js; cat test/sfz-harness/document-open-hook.js; cat test/capture/content-scripts-load.js; cat test/capture/dom.js' in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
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
// Modules read globals when they are evaluated, so every one of them has to exist before core is
// imported: core/util.js captures DOMParser, and processors/hooks/content/content-hooks-frames.js
// captures Document, which it checks before asking the page world for the fonts and the worklets it
// recorded. There is no page world here, so it gets no answer and reports none.
// Import this module first and import single-file.js dynamically, the way common.js does.
//
// happy-dom rather than deno-dom, because core reads IDL properties and deno-dom implements almost
// none of them. Three of those gaps needed shims here, and the fourth was not noticed until it broke
// a suite: deno-dom does not reflect `.type`, so saveFilenameTemplateData() produced a
// `<script data-single-file-options>` carrying no type at all, which core's own
// `script[type="application/json"][data-single-file-options]` selector does not match. The harness
// was agreeing with itself and disagreeing with every browser. happy-dom reflects `type`, `media`,
// `rel` and `href`, resolves `href` against the base the way a browser does, keeps `xlink:href`, and
// implements both NS attribute methods, so no shim is needed for any of it.
import { Window } from "npm:happy-dom@20.14.5";

const window = new Window();

globalThis.DOMParser = window.DOMParser;
globalThis.Document = window.Document;
globalThis.Element = window.Element;
globalThis.window = globalThis;

// core/infobar.js resets the host element by enumerating its computed style, so a capture that
// includes the infobar throws without this. The element it enumerates belongs to a document parsed
// by the DOMParser above, not to this window, and happy-dom answers for it all the same.
globalThis.getComputedStyle = element => window.getComputedStyle(element);

// happy-dom has a real MutationObserver, and that is the reason not to use it: the lazy loader
// observes the document while it loads deferred content, which has nothing to do here, and the stub
// keeps it from being called once per mutation for the length of a capture.
// core reads the referrerPolicy IDL property, which a browser reflects "limited to only known values":
// matched case-insensitively, never trimmed, and "" for anything else. Measured in Chrome on
// "No-Referrer", " origin " and "bogus": "no-referrer", "", "". happy-dom returns the raw attribute
// for all three, so the reflection is redefined here the way the browser does it.
const REFERRER_POLICIES = ["no-referrer", "no-referrer-when-downgrade", "same-origin", "origin", "strict-origin", "origin-when-cross-origin", "strict-origin-when-cross-origin", "unsafe-url"];
[window.HTMLImageElement, window.HTMLLinkElement, window.HTMLScriptElement].forEach(elementClass => {
	Object.defineProperty(elementClass.prototype, "referrerPolicy", {
		configurable: true,
		get() {
			const value = (this.getAttribute("referrerpolicy") || "").toLowerCase();
			return REFERRER_POLICIES.includes(value) ? value : "";
		},
		set(value) {
			this.setAttribute("referrerpolicy", value);
		}
	});
});

globalThis.MutationObserver = class {
	observe() { }
	disconnect() { }
};

exec
/run/current-system/sw/bin/zsh -lc "cat processors/frame-tree/content/content-frame-tree.js; cat single-file-bootstrap.js; cat single-file-frames.js; cat single-file-hooks-frames.js; sed -n '80,290p' core/helper.js; command -v deno; command -v chromium; command -v firefox; find test -maxdepth 2 -type f" in /home/at/code/chrome/single-file-core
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
				}
				windowData.resolve(windowData.frames);
			}
		}
	}
}
function processFrames(doc, options, parentWindowId, sessionId, waitForFrames) {
	const frameElements = getFrames(doc);
	processFramesAsync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames);
	if (frameElements.length) {
		processFramesSync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames);
	}
}

function processFramesAsync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames) {
	const frames = [];
	let requestTimeouts;
	if (sessions.get(sessionId)) {
		requestTimeouts = sessions.get(sessionId).requestTimeouts;
	} else {
		requestTimeouts = {};
		sessions.set(sessionId, { requestTimeouts });
	}
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		frameElement.setAttribute(helper.WIN_ID_ATTRIBUTE_NAME, windowId);
		frames.push({ windowId });
	});
	sendInitResponse({ frames, sessionId, requestedFrameId: doc.documentElement.dataset.requestedFrameId && parentWindowId });
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		try {
			sendMessage(frameElement.contentWindow, { method: INIT_REQUEST_MESSAGE, windowId, sessionId, options, scrolling: frameElement.scrolling, waitForFrames });
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
		setFrameFallback(sessionId, windowId, () => getSrcdocFrameData(frameElement, windowId, options, sessionId));
		requestTimeouts[windowId] = globalThis.setTimeout(() => sendInitResponse({ frames: [getFrameFallback(sessionId, windowId) || { windowId, processed: true }], sessionId }), TIMEOUT_INIT_REQUEST_MESSAGE);
	});
	delete doc.documentElement.dataset.requestedFrameId;
}

function processFramesSync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames) {
	const frames = [];
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		let frameDoc, frameWindow;
		try {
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
		try {
			frameDoc = frameElement.contentDocument;
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
		if (frameDoc) {
			try {
				cleanupFrames(getFrames(frameDoc), windowId, sessionId);
				// eslint-disable-next-line no-unused-vars
			} catch (error) {
				// ignored
			}
		}
	});
}

function sendInitResponse(message) {
	message.method = INIT_RESPONSE_MESSAGE;
	try {
		top.singlefile.processors.frameTree.initResponse(message);
		// eslint-disable-next-line no-unused-vars
	} catch (error) {
		sendMessage(top, message, true);
	}
}

function sendMessage(targetWindow, message, useChannel) {
	if (targetWindow == top && browser && browser.runtime && browser.runtime.sendMessage) {
		browser.runtime.sendMessage(message);
	} else {
		if (useChannel) {
			const channel = new MessageChannel();
			targetWindow.postMessage(MESSAGE_PREFIX + JSON.stringify({ method: message.method, sessionId: message.sessionId }), TARGET_ORIGIN, [channel.port2]);
			channel.port1.postMessage(message);
		} else {
			targetWindow.postMessage(MESSAGE_PREFIX + JSON.stringify(message), TARGET_ORIGIN);
		}
	}
}

function getFrameData(document, win, windowId, options, scrolling) {
	const docData = helper.preProcessDoc(document, win, options);
	const content = helper.serialize(document);
	helper.postProcessDoc(document, docData.markedElements, docData.invalidElements);
	const baseURI = document.baseURI.split("#")[0];
	return {
		windowId,
		content,
		baseURI,
		url: document.documentURI,
		title: document.title,
		canvases: docData.canvases,
		fonts: docData.fonts,
		worklets: docData.worklets,
		stylesheets: docData.stylesheets,
		images: docData.images,
		posters: docData.posters,
		videos: docData.videos,
		usedFonts: docData.usedFonts,
		usedFontsCharacters: docData.usedFontsCharacters,
		shadowRoots: docData.shadowRoots,
		scrollPosition: docData.scrollPosition,
		scrolling,
		adoptedStyleSheets: docData.adoptedStyleSheets,
		manifestData: docData.manifestData,
		processed: true
	};
}

function getFrames(document) {
	let frames = Array.from(document.querySelectorAll(FRAMES_CSS_SELECTOR));
	document.querySelectorAll(ALL_ELEMENTS_CSS_SELECTOR).forEach(element => {
		const shadowRoot = helper.getShadowRoot(element);
		if (shadowRoot) {
			frames = frames.concat(...getFrames(shadowRoot));
		}
	});
	return frames;
}/*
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
};/*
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

export * from "./processors/frame-tree/content/content-frame-tree.js";/*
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

import "./processors/hooks/content/content-hooks-frames-web.js";const IGNORED_TAG_NAMES = ["SCRIPT", "NOSCRIPT", "META", "LINK", "TEMPLATE"];
const ROOT_PSEUDO_ELEMENT_NAMES = [":before", ":after"];
const BLOCK_CONTAINER_DISPLAY_VALUES = ["block", "flow-root", "list-item", "inline-block", "table-cell", "table-caption"];
const REGEXP_SIMPLE_QUOTES_STRING = /^'(.*?)'$/;
const REGEXP_DOUBLE_QUOTES_STRING = /^"(.*?)"$/;
const FONT_WEIGHTS = {
	regular: "400",
	normal: "400",
	bold: "700",
	bolder: "700",
	lighter: "100"
};
const FONT_STRETCHES = {
	"ultra-condensed": "50%",
	"extra-condensed": "62.5%",
	"condensed": "75%",
	"semi-condensed": "87.5%",
	"normal": "100%",
	"semi-expanded": "112.5%",
	"expanded": "125%",
	"extra-expanded": "150%",
	"ultra-expanded": "200%"
};
const COMMENT_HEADER_LEGACY = "Archive processed by SingleFile";
const ELEMENT_NODE_TYPE = 1;
const TEXT_NODE_TYPE = 3;
const REGEXP_QUOTED_STRING = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g;
const REGEXP_GENERATED_CONTENT_IMAGE = /(url|image-set|-webkit-image-set|linear-gradient|radial-gradient|conic-gradient)\([^)]*\)/g;
const REGEXP_BACKSLASH = /\\/;
const SINGLE_FILE_UI_ELEMENT_CLASS = "single-file-ui-element";
const INFOBAR_TAGNAME = infobar.INFOBAR_TAGNAME;
const EMPTY_RESOURCE = "data:,";
const POSTER_CONTENT_TYPES = ["image/webp", "image/jpeg"];
const POSTER_QUALITY = 0.8;
const NESTING_TRACK_ID_ATTRIBUTE_NAME = "data-sf-nesting-track-id";
const NESTING_START_MARKER = NESTING_TRACK_ID_ATTRIBUTE_NAME + "-start ";
const NESTING_END_MARKER = NESTING_TRACK_ID_ATTRIBUTE_NAME + "-end ";
const NESTING_RECREATED_ATTRIBUTE_NAME = NESTING_TRACK_ID_ATTRIBUTE_NAME + "-recreated";
const NESTING_SHADOW_ROOT_TRACK_ID_PREFIX = "s";
const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
const RAW_TEXT_TAG_NAMES = ["SCRIPT", "STYLE", "TEXTAREA", "TITLE", "XMP", "IFRAME", "NOEMBED", "NOFRAMES", "PLAINTEXT", "NOSCRIPT"];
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
/run/current-system/sw/bin/deno
/run/current-system/sw/bin/firefox
test/fixtures/multi-page.zip.html
test/fixtures/README.md
test/fixtures/classic-digest.html
test/fixtures/multi-page-dedup.zip.html
test/fixtures/generate-fixtures.sh
test/fixtures/single-page.zip.html
test/sfz-harness/pages-archive.js
test/sfz-harness/canvas-snapshot-resize.js
test/sfz-harness/check-determinism.js
test/sfz-harness/filename-characters.js
test/sfz-harness/relocation-cost.js
test/sfz-harness/zip64.js
test/sfz-harness/charset-round-trip.js
test/sfz-harness/entry-compression.js
test/sfz-harness/format-rules.js
test/sfz-harness/byte-map.js
test/sfz-harness/css-rules-minifier.js
test/sfz-harness/css-property-filter.js
test/sfz-harness/gen-e2e-page.js
test/sfz-harness/trigger-seeds.json
test/sfz-harness/filename-max-length.js
test/sfz-harness/pages-router.js
test/sfz-harness/image-quality.js
test/sfz-harness/README.md
test/sfz-harness/smoke.js
test/sfz-harness/stored-trigger.js
test/sfz-harness/css-fonts-minifier.js
test/sfz-harness/font-face-composite.js
test/sfz-harness/search-triggers.js
test/sfz-harness/image-resize-failure.js
test/sfz-harness/inlined-functions.js
test/sfz-harness/resource-order.js
test/sfz-harness/common.js
test/sfz-harness/svg-image-size.js
test/sfz-harness/option-wiring.js
test/sfz-harness/adopted-stylesheets-hook.js
test/sfz-harness/image-resize-larger.js
test/sfz-harness/extractor-locate.js
test/sfz-harness/png-length-collision.js
test/sfz-harness/dom-stub.js
test/sfz-harness/content-type-sniffing.js
test/sfz-harness/document-open-hook.js
test/sfz-harness/font-face-hook.js
test/sfz-harness/intersection-observer-hook.js
test/capture/font-payload-sharing.js
test/capture/archive-cross-origin.js
test/capture/infobar-animations.js
test/capture/README.md
test/capture/value-validity.js
test/capture/frame-order.js
test/capture/archive-failed-resources.js
test/capture/custom-stylesheet.js
test/capture/font-src-tech.js
test/capture/script-uri-sanitization.js
test/capture/import-inline-wrapping.js
test/capture/canonical-link.js
test/capture/common.js
test/capture/stylesheet-referrer.js
test/capture/referrer-policy.js
test/capture/font-face-selection.js
test/capture/state-dependent-ancestors.js
test/capture/font-declared-values.js
test/capture/compress-css-option.js
test/capture/accept-header.js
test/capture/video-posters.js
test/capture/escaped-identifiers.js
test/capture/error-status-bodies.js
test/capture/frame-progress.js
test/capture/starting-style-rules.js
test/capture/nested-rule-walks.js
test/capture/stylesheet-dedup.js
test/capture/nesting-selector-lists.js
test/capture/selector-specificity.js
test/capture/import-order.js
test/capture/alternative-images.js
test/capture/import-cascade-context.js
test/capture/nested-declarations-order.js
test/capture/font-weight-merge.js
test/capture/image-variables-order.js
test/capture/progress-listener.js
test/capture/frame-src-attribute.js
test/capture/raw-text-escaping.js
test/capture/live-stylesheet-fallback.js
test/capture/image-resize-targets.js
test/capture/font-stretch-match.js
test/capture/font-import-order.js
test/capture/font-shorthand-size.js
test/capture/scope-root-matching.js
test/capture/scope-cascade.js
test/capture/scope-relative-selectors.js
test/capture/manual-slot-assignment.js
test/capture/emptied-layer-statements.js
test/capture/maff-metadata.js
test/capture/deferred-content-options.js
test/capture/font-weight-range-match.js
test/capture/resource-cap.js
test/capture/generated-resources.js
test/capture/referrer-meta.js
test/capture/font-width-descriptor.js
test/capture/resource-bom.js
test/capture/sibling-positions.js
test/capture/unsupported-selector-rules.js
test/capture/image-payload-sharing.js
test/capture/invoked-hidden-content.js
test/capture/nesting-repair.js
test/capture/font-supplementary-characters.js
test/capture/cancel.js
test/capture/unknown-at-rules.js
test/capture/revert-layer-declarations.js
test/capture/manifest.js
test/capture/namespaced-selectors.js
test/capture/layer-order-model.js
test/capture/model-element.js
test/capture/dom.js
test/capture/content-scripts-load.js
test/run.js

exec
/run/current-system/sw/bin/zsh -lc "sed -n '1,180p' processors/hooks/content/content-hooks-frames-web.js; sed -n '1,280p' processors/hooks/content/content-hooks-frames.js; sed -n '1,190p' processors/frame-tree/content/content-frame-tree.js; rg 'initUserScriptHandler|preProcessDoc\\(' -n core processors single-file*.js; cat test/capture/common.js | head -120; ls /tmp; command -v geckodriver; ls node_modules; deno run --allow-read --allow-run test/run.js hook content-scripts-load" in /home/at/code/chrome/single-file-core
 succeeded in 24ms:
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
				prototype = Object.getPrototypeOf(prototype);
			}
			if (prototype) {
				hookMethod(prototype, methodName, function (method, args) {
					if (methodName == "open" || this.readyState != "loading" || !this.currentScript) {
						try {
							this.dispatchEvent(new CustomEvent(DOCUMENT_OPEN_EVENT));
							// eslint-disable-next-line no-unused-vars
						} catch (error) {
							// ignored
						}
					}
					return method.apply(this, args);
				});
			}
		});
	}

	function hookMethod(target, methodName, hook) {
		const method = target[methodName];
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
}/*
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
core/util.js:193:		preProcessDoc(doc, win, options) {
core/util.js:194:			return helper.preProcessDoc(doc, win, options);
core/helper.js:148:	initUserScriptHandler,
core/helper.js:245:function initUserScriptHandler() {
core/helper.js:300:function preProcessDoc(doc, win, options) {
core/index.js:196:			const docData = util.preProcessDoc(this.options.doc, this.options.win, this.options);
processors/frame-tree/content/content-frame-tree.js:35:	initUserScriptHandler
processors/frame-tree/content/content-frame-tree.js:104:	initUserScriptHandler();
processors/frame-tree/content/content-frame-tree.js:448:	const docData = helper.preProcessDoc(document, win, options);
import "./dom.js";

// the namespace rather than a destructured SingleFile: single-file.js declares it with `let` and
// assigns it inside init(), so only the live binding on the namespace is the class
const singleFile = await import("../../single-file.js");
const { init, getPageData, helper } = singleFile;

const WIN_ID_ATTRIBUTE_NAME = helper.WIN_ID_ATTRIBUTE_NAME;

// preProcessDoc fills these from the live document, and it only runs when a doc is passed. A capture
// driven from here passes none, so the arrays it would have produced have to be supplied empty:
// processWorklets and its neighbours read .length with no guard.
const EMPTY_DOC_DATA = {
	adoptedStyleSheets: [],
	canvases: [],
	fonts: [],
	images: [],
	posters: [],
	referrer: "",
	shadowRoots: [],
	stylesheets: [],
	usedFonts: [],
	usedFontsCharacters: [],
	videos: [],
	worklets: []
};

// init() builds the util instance once per process and returns early ever after, so the fetch cannot
// be swapped per capture. One dispatcher is installed here and capture() points it at the resources
// of the run in progress; captures are sequential, so nothing races.
let resources = new Map();

// A browser rejects a request whose referrerPolicy is not one of these, before it reaches the network:
// Chrome and Node's fetch both throw a TypeError for null. core once passed null for every batched
// resource without a policy, which lost them all in the field while this fetch served them anyway.
const REFERRER_POLICIES = ["", "no-referrer", "no-referrer-when-downgrade", "same-origin", "origin", "strict-origin", "origin-when-cross-origin", "strict-origin-when-cross-origin", "unsafe-url"];

const initOptions = {
	fetch: fetchResource,
	frameFetch: fetchResource
};

init(initOptions);

export {
	capture,
	capturePageData,
	captureArchive,
	createProcessor,
	frameData,
	html,
	helper,
	WIN_ID_ATTRIBUTE_NAME
};

async function capture(pageResources, options) {
	const pageData = await capturePageData(pageResources, options);
	return pageData.content;
}

// The same run as capture(), returning everything getPageData() produced next to the page: the
// manifest, the hash of --add-proof, the links. Goes through single-file.js, so what is computed
// after the processor, such as the output section of the manifest, is there too.
async function capturePageData(pageResources, options) {
	resources = pageResources instanceof Map ? pageResources : new Map(Object.entries(pageResources));
	return getPageData({ ...EMPTY_DOC_DATA, ...options }, initOptions, null, null);
}

// The archive side of the helper split. core/processor-helper.js picks the helper from
// options.compressContent, so anything in core/lib/processor-helper.js is unreachable through
// capture() above, which always takes the inline one. Driving the class directly also stops one step
// short of single-file.js, which compresses pageData and then deletes pageData.resources — the very
// map these tests need to read. Returns the whole pageData: .content is the page, .resources holds
// the separate files the archive would carry.
async function captureArchive(pageResources, options) {
	resources = pageResources instanceof Map ? pageResources : new Map(Object.entries(pageResources));
	const processor = new singleFile.SingleFile(helper.normalizeOptions({ ...EMPTY_DOC_DATA, ...options, compressContent: true }));
	await processor.run();
	return processor.getPageData();
}

// capture() resolves to the saved page, which is all a suite needs until it wants to act on the
// capture while it runs. cancel() lives on the SingleFile instance, so a suite testing it drives the
// class the way captureArchive does and calls run() itself.
function createProcessor(pageResources, options) {
	resources = pageResources instanceof Map ? pageResources : new Map(Object.entries(pageResources));
	return new singleFile.SingleFile(helper.normalizeOptions({ ...EMPTY_DOC_DATA, ...options }));
}

// A data: URL carries its own bytes, and the fetch core is given in the field — the page's in the
// extension, the browser's in the CLI — resolves one without asking the network. The map here holds
// the pages and their files, never a data: URL, so those go to the real fetch rather than to a 404.
// A resource declaring `onRequest` is handed the options core passed to the fetch, which is how a
// suite reads the headers of a request.
function fetchResource(url, fetchOptions) {
	if (fetchOptions && fetchOptions.referrerPolicy !== undefined && !REFERRER_POLICIES.includes(fetchOptions.referrerPolicy)) {
		return Promise.reject(new TypeError("The provided value '" + fetchOptions.referrerPolicy + "' is not a valid enum value of type ReferrerPolicy."));
	}
	if (url.startsWith("data:")) {
		return globalThis.fetch(url);
	}
	const resource = resources.get(url);
	if (!resource) {
		return Promise.resolve(new Response("", { status: 404 }));
	}
	if (resource.onRequest) {
		resource.onRequest(fetchOptions);
	}
	const contentType = resource.contentType || "text/html";
	const response = new Response(resource.body, {
		status: resource.status || 200,
		headers: { "content-type": contentType, ...resource.headers }
	});
	// Every other resource here answers in the same microtask, so a capture driven from this file has
	// no latency and nothing that races in the field races here. A resource declaring `delay` answers
	// late instead, which is the only way a suite can decide which of two frames finishes first.
	return resource.delay ? new Promise(resolve => setTimeout(() => resolve(response), resource.delay)) : Promise.resolve(response);
}

// A frame whose content was captured by the content script arrives as frame data keyed by the window
00ea53e3-04d5-447f-a8b3-5923319db7ca.zip
082cb5f6-ba8c-491d-a10c-36103172c6c7.zip
0ajnFETh_PnwTdpI9I2o-
0oOzdLQz6GjsciGIly3x3
1532f695-bbc8-41c6-baff-8ff030e15e5b.zip
49Mp3iIEeg5jeEcY2vEH3
4d455364-7280-4818-ab21-1b7acb744a56.zip
56tK3bST0JkqJyoBEsZAK
5AtaoPeXA6XEce0EZlpWD
64823622-ad6f-4cd2-8f7d-62cb355fc8c7.zip
7VhLIKZtvtjkfEzCLOJ_V
8GAnH5sTxW-_dk3XsPa85
9022b9bb-52df-4931-8c46-086bcb6f38b4.zip
9DiNDcwpWt_OS6RV_lH-Y
9HdLJNqpSK0w1U10juUGe
A_zbQDVjZAAyPSQQ0Go1C
BI8QudZP-0B4g1iD-q55y
CIZ-6sSJt3XJ2wO-onEhc
DNaFw0PdgVws7Auy5wWve
FaoZ5ixrKKMERX-R8mKtO
I4_NulOmGeA-Fvz9_nXPr
IGhC5J1gVRlPjvKNdlLzO
IGk56jgxXQTsqS5U-o0yP
IrE77BdpNfSxZPN4RvUxb
J_hLstPJIWCdR3xDIdEhs
J_r45dHjD4J0sJ9rVGz8Z
KernelDiagram.final.svelte
L0_Zf_n-DrXiomuACzL4L
M5DKf-5IeAfX2wKo0ivYB
Microsoft-AzureMonitor-255c27957c451162326e002eb5247c7c31918ba4918b6c049bce2ece3322ec91
MozillaUpdateLock-130124D16E5495B7
MozillaUpdateLock-90E61BCF8AD308D7
NXbQaW02KUVq5SVpS2snt
QkKT6imXqZPdIGQVVuD87
RBLxKL8MvN-i5PSQYMX-G
Temp-8d1fe949-c6dc-43f2-8fe4-51898b35ce65
TestNetworkMonitorReconnectSyncdelete3518494921
TestNetworkMonitorReconnectSyncdelete4102055720
TestNetworkMonitorReconnectSyncdelete4175039478
TestNetworkMonitorReconnectSyncdisable2135529757
TestNetworkMonitorReconnectSyncdisable2838082291
TestNetworkMonitorReconnectSyncdisable4066424528
VOjH51OVlJibT6lMxs11c
XYJp15QU-YSR4_f-AmUeD
_bfNvs5WqVwRvkz-kNSiQ
_t.ts
_uhWINtSrCxWqJ0_wGwEN
_xy6tYZ8QxqJhydQeEa2J
aboutprocesses-review-chrome
aboutprocesses-review-layout.html
aboutprocesses-review-native
aboutprocesses-review-native.cpp
added.txt
aeit155.cc
aems155.cc
aevpt155.cc
after.diff
after.json
after.png
after2.png
after2_morph.png
after2_pointer.png
after2_start.png
after3.png
after3_start.png
after_pointer.png
after_start.png
agents-msg.txt
anyio-314-build.log
anyio-4.13.0
anyio-818e4ac.patch
anyio-review.JLxy
anyio_test_tls_4.13.0.py
anyio_test_tls_master.py
anyio_test_tls_parent.py
anyio_tls_4.13.0.py
arch-extract
astra
at-code-zsh
awslc-nixphases
awslc-review-cpython-dir
awslc-review-cpython.p91qhP
awslc-review-stdlib-tests.log
awslc-src
awslc5-src
axc155.cc
azurite-3.35.0-lock.json
azurite-3.37.0-lock.json
azurite-lock.0ENa
bMBG6D3zewsSVL_Jucr43
b_oAFL5snT0q4qLhZHkE-
bat-msg.txt
bect
before.diff
before.json
before.png
before0.json
before2.json
beszel-25ff0400-build.log
beszel-25ff0400-compare.json
beszel-25ff040014ce-compare.json
beszel-44d4a700-astra.log
beszel-44d4a700-fable.log
beszel-44d4a700-opus.log
beszel-44d4a700-sol.log
beszel-5f79d919-astra.log
beszel-5f79d919-fable.log
beszel-5f79d919-opus.log
beszel-5f79d919-sol.log
beszel-browser-result.log
beszel-check-data
beszel-dbca4ea8-astra.log
beszel-dbca4ea8-fable.log
beszel-dbca4ea8-opus.log
beszel-dbca4ea8-sol.log
beszel-de0e925d-review.tsbuildinfo
beszel-density-after.png
beszel-density-before.png
beszel-density-chrome
beszel-density-chrome.log
beszel-density-compare.html
beszel-density-compose.mjs
beszel-density-final-head.png
beszel-density-final-response.md
beszel-density-final-scroll1001.png
beszel-density-final-scroll333.png
beszel-density-final-scroll778.png
beszel-density-final.png
beszel-density-fix-head.png
beszel-density-fix.png
beszel-density-followup-msg.txt
beszel-density-grid.mjs
beszel-density-grid.png
beszel-density-head-head.png
beszel-density-head.png
beszel-density-mock.mjs
beszel-density-mock28.png
beszel-density-mock32.png
beszel-density-nav-mobile.png
beszel-density-nav-msg.txt
beszel-density-nav-response.md
beszel-density-nav.mjs
beszel-density-nav1920-head.png
beszel-density-nav1920.png
beszel-density-nav400.png
beszel-density-noband1-head.png
beszel-density-noband1-scroll1001.png
beszel-density-noband1-scroll333.png
beszel-density-noband1-scroll778.png
beszel-density-noband1.25-head.png
beszel-density-noband1.25-scroll1001.png
beszel-density-noband1.25-scroll333.png
beszel-density-noband1.25-scroll778.png
beszel-density-noband1.25.png
beszel-density-noband1.png
beszel-density-pages.mjs
beszel-density-pic-after-head.png
beszel-density-pic-after.png
beszel-density-pic-before-head.png
beszel-density-pic-before.png
beszel-density-pic-card-head.png
beszel-density-pic-card.png
beszel-density-pic.mjs
beszel-density-probe-w.mjs
beszel-density-probe.mjs
beszel-density-scroll.mjs
beszel-density-tsc.log
beszel-density-vite.log
beszel-density.mjs
beszel-e92a4011-sol.log
beszel-flex-test.html
beszel-gpu-browser.log
beszel-hub-check
beszel-machines-chrome
beszel-machines-chrome.log
beszel-machines-containers.png
beszel-machines-general-open.png
beszel-machines-general.png
beszel-machines-home.png
beszel-machines-shot.mjs
beszel-machines-vite.log
beszel-navbar-before-after.png
beszel-navcard-msg.txt
beszel-pages-after-containers.png
beszel-pages-after-settings.png
beszel-pages-after-system.png
beszel-pages-before-after.png
beszel-pages-before-containers.png
beszel-pages-before-settings.png
beszel-pages-before-system.png
beszel-pages-compare.html
beszel-pages-compose.mjs
beszel-pages-fix-containers.png
beszel-pages-fix-msg.txt
beszel-pages-fix-response.md
beszel-pages-fix-settings.png
beszel-pages-fix-system.png
beszel-pages-msg.txt
beszel-pages-response.md
beszel-review-509916c3dc73.log
beszel-review-browser
beszel-review-browser.mjs
beszel-review-chrome-9289
beszel-review-chrome.log
beszel-review-firefox-9290
beszel-review-firefox.log
beszel-review-firefox.mjs
beszel-review-go.log
beszel-review-gpu.mjs
beszel-review-systems.mjs
beszel-review-table.html
beszel-review-table.png
beszel-review-tests.log
beszel-review.Ei24
beszel-review.MtjV
beszel-review.mgmS
beszel-site-node_modules.bak
beszel-site-node_modules.pnpm-0854
beszel-smart-after.png
beszel-smart-before.png
beszel-smart-chrome
beszel-smart-chrome.log
beszel-smart-commit.txt
beszel-smart-empty.png
beszel-smart-final.png
beszel-smart-phone.png
beszel-smart-shot.mjs
beszel-smart-vite.log
beszel-smoke-hub.log
beszel-systems-browser.log
beszel_health
bm
bootspec.c
box_16.png
box_32.png
box_8.png
bpctr-pages.JzZ4Vw
bpctr-probe
brotli-eval
btrfs-commit2.patch
btrfs-full.patch
btrfs-scrub-master.c
btrfs-scrub-v6.19.1.c
btrfs-scrub-v7.1.c
build-dependents.bx6i
build-pyduckdb.za0s
build-pyduckdb2.aDla
build-pyduckdb3.tHeZ
build-pyduckdb4.h6aH
build-pyduckdb5.jmoF
bun-consumers.txt
bun-fods-check.log
bun-fods-missing.txt
bun-fods-realise.log
bun-fods-valid.txt
bun-fods.txt
bun-new-fods.txt
bun-old-check-livebook.log
bun-old-check.log
bun-old-fods.txt
bun-old-wt.txt
bun-referrers.txt
bun-review-anytype-build.log
bun-review-filen-build.log
bun-review-fods.log
bun-review-more-fods.log
bun-review-old-package.nix
bun-review-omp-dryrun.log
bun-review-surrealist-arm64.log
bun-review-updated-fods.log
bun14-arm-dir.txt
bun14-arm.PidG
bun14-fodcheck-dir.txt
bun14-fodcheck.dbrB
bun14-reviews-dir.txt
bun14-reviews.99YC
c12_msg.txt
calibre-review-swNxXY
calibre-review.ZAHB
calibre-review.rZNXZC
calibre-review2.FVwV
calibre-review3.sqBJ
calibre-review4.ygQI
calibre-webp.l3NX
calrev.pUUZ
card.png
cc-probe
cc-probe-scripts
cc-socks
cc-wrapper-review-hqwoc3fr
ccsa
ccw-review
ccw.ayma7Y
ccw_harness_dir
ccw_x.c
ccw_x.o
cdp-prof
cdp-prof-mine
cdp-profile-9341
cdp-profile-9342
cdp-profile-93516
cdp-profile-93532
cdp-profile-9358
cdp-profile-9416
cdp-profile-9432
cdp-profile-9461
cdp.mjs
cdp2.mjs
cdp_dbg.mjs
cdp_row.mjs
cdp_view.mjs
cffi-probe
chdr
chdr-report.err
chdr-report.txt
chdr-review-fuzqa4
chdr2-focused-tests.log
check.log
chrome-0CMept
chrome-32Fo14
chrome-3QyFC4
chrome-4Al8GB
chrome-5fN26K
chrome-6FieKt
chrome-6h07H4
chrome-6hDS7j
chrome-6nVp8B
chrome-73DMMy
chrome-7MM6Uj
chrome-7gFUj9
chrome-8wRVR8
chrome-AHHBz7
chrome-BQxEtk
chrome-BZpcyC
chrome-CNrZIp
chrome-DEUXZd
chrome-E2PFy6
chrome-FmZEOK
chrome-Ig4YDo
chrome-Iyymcw
chrome-JHPxOu
chrome-Jer08i
chrome-Krd3EY
chrome-MYhugV
chrome-NEqbDD
chrome-NUTNQ4
chrome-PSBOjp
chrome-QprBkQ
chrome-RQYq54
chrome-SA6jD9
chrome-Thkpjz
chrome-U88SDm
chrome-WfmLXC
chrome-XFZ8Zx
chrome-YSEZAl
chrome-YX9K9A
chrome-YvJWuD
chrome-ZNHIb8
chrome-Ze4cbQ
chrome-afthfA
chrome-bJXRs1
chrome-capture-0227
chrome-capture-0227-scripts
chrome-dCtL8m
chrome-eLmHCC
chrome-event-test.err
chrome-ewuPlo
chrome-f3fFLP
chrome-fp
chrome-gL4kRT
chrome-gT4onA
chrome-gbQL6s
chrome-gdlAAO
chrome-gkbtZt
chrome-hZCZmW
chrome-iPL77K
chrome-jRCICT
chrome-jxdcwO
chrome-k7V9da
chrome-lr5SIE
chrome-m5KWIY
chrome-ns3AIr
chrome-o6xgOw
chrome-oUxEnf
chrome-ohI6Ba
chrome-review-focused-tests.log
chrome-uGZAyY
chrome-ub2EPP
chrome-vaIF0R
chrome-vg4RWM
chrome-wVPwD5
chrome-x2x0eH
chrome-xeXUul
chrome-y4l8ys
chrome-yMoSuc
chrome-yXZOc3
chrome-yl99Ed
chrome2-networking-review.log
chrome_rh_repro.py
chrome_rh_repro2.py
ci-src
cl-3.11.17.html
cl-3.12.15.html
cl-3.13.16.html
cl-3.14.8.html
clank_render_probe.ts
claude
claude-0
claude-1000
claude-check.log
claude-code-review.V1fyXU
claude-commit
claude-commit-msg.txt
claude-knip
claude-knip.txt
claude-lint.log
claude-reload-e2e.log
claude-rev-cca61fc
claude-test.log
claude-upd
claude-view-build.log
claude-waterfall
cmp-k_ide.png
cmp-k_sha.png
cmp-w_0_0.png
code-025d79e5-0947-47ec-a799-24267640a0ce
code-0434773b-3644-4667-9117-6edbabb0a6d8
code-0466a14e-7c82-4a95-b062-33735159e18b
code-069cd8be-a8ae-40ad-b390-72e6d572e1fe
code-07af623f-2e6e-4b7d-8140-25ec31b34d11
code-07ed8423-feea-498b-9ca9-2d5ef13749ac
code-08a194f5-fcf0-4d77-b2fc-87da0cca822f
code-09b9a3ef-8190-4c86-8edf-eb7f48532333
code-0b6aba9c-51d2-4cc1-9836-b502c2bead67
code-0d654e0d-17ee-4c7a-9a29-1ec3f3bc84bf
code-0e62bb9e-c5fa-4934-a7b6-e7e9a585fb4c
code-0f546d44-8853-4ce9-8b31-d7f39c0284b6
code-105fd34d-54c2-48b8-8a44-a38a852883e1
code-1858d74d-af03-4b33-80db-f581cbf6cda8
code-1866024e-0e39-4ffa-8aeb-c90d8bbe615d
code-18ed3a43-c608-4fd2-a7a2-05b666cd9dbd
code-1a9491fe-650d-42e7-a24e-c96da12195b7
code-2140b98c-343b-4716-ab21-3d8f10b936c6
code-21f74f3a-44cd-4907-bbe4-2b148bee2176
code-2336a30f-e33d-46ee-8d68-c53ef803be03
code-248049e0-3d79-41d8-baa3-6521d48ac70c
code-25088037-5ad9-4ad7-b26b-fb9a76b4f40d
code-25ab6a5b-f5c8-4330-83e4-8c45c24030a0
code-28098b9b-b85d-4d3f-8ba3-93dce80e15e6
code-290fcec0-1c4e-4b18-ad69-4814b79e20d4
code-2b91a878-6133-4779-ac23-dcd0bf7b5156
code-2c9c3bdd-1051-43bb-8845-f470977b4455
code-2f3aa52a-847a-4d37-9567-398eb8bae453
code-31a93fc5-d1be-48e5-acce-1f9d1a387aa7
code-32626837-3f91-4e37-abe5-4a9d9029a99b
code-34ceb09f-fa91-41b7-b6d5-336354bcc4b9
code-35f96ce2-a5e8-4915-849b-8a8a8b7bfdfc
code-392b1e41-2224-4402-85c9-3e1d67ecd167
code-3945a9e1-81e9-4aed-ba91-1853d51a03b8
code-39cabed4-af06-4552-b0a9-b945cf59b9c6
code-3ce112be-08b3-406a-aa39-37aa2f47e569
code-3e92d919-e51b-4182-9b2e-cc6aad41ff8c
code-402f8b08-1974-4c6a-bead-8b7db23e73e4
code-418495ce-671b-4fb6-b77e-4d6681f497f2
code-45803042-6438-4668-97af-02fa4c3e62f3
code-48605192-2aa0-4fa5-a204-c3f957812c96
code-49f1f188-8a64-433a-8075-6f67533236f0
code-4adb0693-bd64-4e76-b7f5-a10a086a17de
code-4ba68aff-b1c4-481b-b923-e9a2706e4a52
code-4dee70b9-b3e6-49fa-93d9-c5eb44dc453a
code-4f5d02c1-3dc4-4ccc-add5-d80a5ab35e24
code-504db09a-66b1-4c36-a504-d7851c423a32
code-50e40051-bb27-4781-9fe6-0fa61d77b5f1
code-51a48de6-9059-4d8a-ad2f-b714c265ea7d
code-520000c9-e945-464e-85ef-24fd6b8cbcf9
code-52a58226-0381-4150-85a0-b0bab55733c3
code-539a1dda-d3ac-403d-99e0-f7ff9e49c3dd
code-53f991bd-16a9-49ce-8871-b8b1c37ff6d4
code-545107ae-bab0-4a11-aa79-a5d27cf84cbd
code-55feed59-6e88-4939-a254-a8f7494edfab
code-5666962d-185b-4a9b-9799-0cab63449fa4
code-566d314c-1060-4980-8bf3-9cc4d5c2f75c
code-5757644a-168e-4e29-9729-8f5ac00c69cd
code-58b750c9-2fe0-4f52-a3b5-f8df27d8f46d
code-59618419-a49f-49bb-a9fb-c64933062f92
code-59f73e0f-27da-4f36-8194-1a3b173ea8c6
code-5becd971-2993-473c-aae8-2601d6968a4b
code-5cbfa433-160a-4ec2-8c15-458debe7bfca
code-5cfbe26e-c5c6-488d-9b62-8c7bcc81da0e
code-5d0caa25-4620-4d81-b982-1698aada7ce9
code-5d659054-7cd4-4493-be9d-62a94de34bc1
code-5dfeebcd-e68a-480f-9e0c-3be4c5cfc970
code-5e017b76-ce55-489f-9e40-35051a12a715
code-5f9fb61c-798e-407f-b8e8-fef271c33d98
code-6423ee37-bcf5-4848-a28e-ef4ccb4a16b4
code-657b76e8-2dfc-4998-a615-6f1eb7790828
code-6668a0c5-4309-48e2-a5cc-2e7cab8be97e
code-67e1f3ab-0b7e-458e-8542-083baf17cf9b
code-69c8ba72-2684-466f-aa4b-c6c579affb47
code-6a385a0a-2308-479e-a283-a29992daf4be
code-6ba21c92-0e15-43a8-91df-10629d24f66e
code-6c1cc908-093d-4473-90b7-797a8ae3687b
code-6c9b5af2-9b60-4cd6-a002-7f320c46f4ad
code-6e1baf01-5189-4a31-846f-e37fb4f059d0
code-6e3e08b8-40ff-4539-9473-c734335859d7
code-6ef35746-a3f9-412b-aa34-b89cffa081aa
code-71895c9a-5cdb-4369-8286-cb760e8890f8
code-71af2541-428b-414d-83a3-5fb2d2535da8
code-722dd5b8-6e23-4c3e-bb0e-18ab7fcd7f75
code-736fa292-b4e6-4bf8-95ce-e737c248ec4e
code-73a537a2-499e-4588-bd79-1292bf0a0b05
code-741b280a-e427-4a53-a71d-bd33f884ff44
code-741d4730-bd22-4b1a-8606-70e121cdae67
code-74c55fb9-30b5-4280-b555-c454308de930
code-74e1f54c-6974-4652-ae46-b0440233c91d
code-76758d12-c8d2-4ca6-874b-d6f85b026862
code-77661f0e-f8a2-46d1-9e91-3c3f9189331c
code-7860a517-c578-4184-bda7-6b6d28469aa9
code-79dd07cc-c0f5-4a84-8381-74e186ee0c05
code-79f99ee3-f9b4-4909-8cbc-0e015a552b87
code-7af9bba2-eeea-4800-bda7-0a7d6e5ec298
code-7c71f977-bf43-43d4-8f2a-2296cfae288c
code-7f17d776-35f9-44c3-8141-d66aa9ca23d3
code-8022dde0-16c4-4485-a48d-7b40b851102a
code-811d236b-eced-489d-8c60-2a0847409293
code-82a8485f-6a47-4482-9913-aaa9d041c263
code-843c7cca-b17b-45df-8dc6-a4fcffacf69a
code-857cf95b-a4d5-4e5c-9879-c148bd2c9bb5
code-8784cd1c-7e30-47a1-bfc4-a5feea2c7cbd
code-87cc204f-104e-44d3-9032-089e33efc6fd
code-897b965a-8860-4479-bb09-f11b682dad6d
code-89910e44-f62f-4d07-a79f-bb3f02d5b059
code-8eab9c6a-0154-423d-96d1-9a84103367d0
code-8ebe1dbe-a32b-4ca9-88b7-574b98db782d
code-94fec6c2-5cb4-4d12-a77b-af1fef02155d
code-95b972b6-64a0-4dea-a400-2e65ab20b560
code-963edce3-c437-4ab4-a61a-aa272349d6e9
code-9837e392-58b3-4e4d-a29b-3b6b9d49b24a
code-9a09d82d-1c8e-48e0-84c7-f348d58c4627
code-9a8a041c-cec9-4aa4-a805-eddc2b325e2d
code-9b13beff-f6f7-478a-944b-4acdb29fd737
code-9bd557ed-0c65-44aa-9dfc-49daf18e0bb6
code-9c3a6be1-4a89-48c1-890c-a557fff40c7b
code-9cf5d352-bd68-42c8-b880-0b0e5c7df831
code-9e6be758-d09a-4742-ac77-aa1d49dd5966
code-9eb30c2d-abdb-4f50-9139-c833a8f06ea9
code-a033dfad-071e-4460-a510-7dbabc745625
code-a1324e87-4132-49b7-9b71-7407fa4998f5
code-a1537f87-006b-4efa-9e23-1d402c04cc54
code-a15f631b-3f53-4ab2-b612-d042d020beb7
code-a2072006-36d1-461f-bd59-7b59f524d0ae
code-a2b564be-25a1-4245-93f1-450a4c82045c
code-a2cca643-9a18-4c8d-89d8-4d1e14409dc6
code-a68e9f7f-f25c-4657-bbf4-fa756e1c23bf
code-a6a7a3a7-6faa-4ed3-9edb-1717388a5bb4
code-a73dfdfd-6ac9-4105-a62e-796985a11555
code-a7901fa5-11be-46a4-af7e-77dda7a0f0d3
code-a7dc751a-00fa-4130-b6f9-5037efc7e934
code-a8893508-9a52-46fc-bcd1-aeb35c87b44a
code-a89ec682-685f-4c1c-b245-c9d6dd02df5c
code-aa01c153-3106-4b27-bca7-b5d9584394a4
code-aac538bd-19f8-4533-b030-5823f14ae50d
code-aac55dff-86d1-4aa4-9fdd-058d87da7672
code-ac084d8a-4c48-47e0-8e8f-a019e6546c86
code-b01fef82-383b-43ac-b0d8-9e0bdb27447f
code-b1b7539b-8a9a-43e9-8fa6-b50027087c1e
code-b1f1ea08-d6b3-4733-9f0a-e76af2f63928
code-b24d2873-1867-47d3-abd0-1cb4b1cbb198
code-b2a3be69-c3ff-4f46-a828-7f8ff8ee293e
code-b4548638-9b62-4f0e-9184-a66b7a41a1e5
code-b51c5398-7c21-415f-926b-2eaadb623dae
code-b5f0b7b6-7c28-4c29-a88e-870791be499d
code-b6b8d041-6594-4515-9fa5-51e6624db905
code-b75d4705-9502-4b36-bf00-4af1ebe284c3
code-b78d1ffd-980d-406c-8c12-45917278c4d6
code-b9685009-034b-45ce-ac6e-8459e404c1ae
code-b9b237ac-daad-43df-8dde-bc41ce7ca5fd
code-b9b4fbee-0f6d-4539-813a-5d0ad66eb328
code-ba2873ca-4632-4b9f-8044-87e8c5f4a4fc
code-bb5fe257-2ae7-4a1c-9a1a-7c78f23ad829
code-bb76c00a-3a6c-4355-a3f7-eb5c62d9788d
code-bd05bbde-947b-484f-b384-1b7e51d11cf0
code-bd0da203-f59b-44a8-a247-c3c8af73187e
code-c0525f28-3240-42ca-97cf-d76f4413c2a5
code-c0af472c-d35c-43ee-b9bb-add69b3bcdbb
code-c16f454c-e40a-4df1-aa8c-8c3f3b9986f1
code-c183ea99-e7d3-413d-bda2-6a014680cb31
code-c24edb88-01a3-4544-bc32-2599b807de97
code-c47a3534-13b0-43f6-b467-b3b60c54c940
code-c69f4c2b-0ac2-4112-bce5-0bf716bfb8f9
code-c6b36713-41eb-4d98-a21a-448b8a56afee
code-c88a7aa3-84e0-4d30-b2da-654942aedfaa
code-c97677d9-608e-4037-be26-9ef38c33885b
code-c9a8789e-64ea-429d-b40a-85d0387e3813
code-c9f4684d-ce82-4db8-b317-b832cc4a7767
code-ca325888-54b7-4636-885a-c114ab2d66a8
code-ca35d7cb-8bc7-4b55-b82c-530903bbf7e1
code-cbf2ae6b-1889-427c-a7d3-4979e88d499f
code-cc516dcf-6b89-4bd4-a5b0-603673a9710d
code-ccab783e-9920-4452-8f96-3db7ab16a73b
code-ce0dc2cb-6fa7-4eb4-8de9-f98f6bdbe388
code-ce725191-fc65-4476-8aa3-d0f678fdb680
code-d0329c7d-15d1-4fbc-8458-52852da655cb
code-d1da81f3-dd2d-43d4-8475-f7086f212436
code-d5708f56-c4ef-4147-a0e2-8fd09a7b996e
code-d6a5226b-612d-411a-9547-0882511e5c40
code-d718a6c6-4887-4e4e-bbea-240e3c757106
code-d911c598-d613-44f4-8055-a7c51b3c9dee
code-d965f77a-6902-4b6d-826a-53cd04abeeef
code-da1ebb48-3cf8-4a18-9dce-bd3f8ed826e2
code-da376167-1b1c-4ad9-953d-04675bc8a4d1
code-dae2c42e-cb62-44d4-a8c7-d3ea046a1369
code-dd9c5c9b-51d8-4ec4-baa2-525fd15c2421
code-ddbff51e-f7f5-489b-9172-40789ccfeb6c
code-df880f4a-5bcb-47ba-9abe-a5b418608a79
code-dfa34089-171b-417e-b605-9d9f7353311b
code-e104a04c-e655-49aa-824f-01abf888a867
code-e3881073-ec8a-481c-a14f-3629893bea82
code-e42c1ce3-d7c4-4e6d-89b1-029743fe8838
code-e5b52e7b-dd7c-43ce-a903-cf3f3056ceb0
code-e64f2f3a-8690-4b32-aeef-0402df305a84
code-eb6fbd79-606f-4b0c-8a71-dc450ba6ac0a
code-ebf32463-c79d-4606-9dfe-a6aa1c364b0d
code-ec0741ba-9b43-4209-ba13-1f1ce241fb1b
code-f1a76185-34f5-49e6-9e4e-8362a5883a42
code-f30186d4-e852-41c7-8985-a78662f9be36
code-f343628c-fc57-416e-a077-9a1080b8c1f5
code-f44f4f30-7f80-4332-a141-cf76203524f6
code-f5cb3a06-9168-48fe-936c-a7f30fa71851
code-f71bb597-fa37-4ef2-9900-6d111e22852b
code-f777e77f-c362-46fc-9b97-df90d9cf17a8
code-f9889ed3-a61a-482d-89c1-efb4713c6e86
code-fb6cabaa-d7cf-4749-aa8f-ca4807f5191e
code-fd48fe79-9460-48af-8d54-66e50c537379
code-fdae6557-560e-4e67-b2c7-c97dfb8be34a
code-fdf5591d-506a-42ac-be93-6cf08b2052ea
code-ff2200d2-9de0-428a-b69d-adea57d3ecf1
codex-build.log
codex-bwrap-synthetic-mount-targets-1000
codex-cargodeps.log
codex-daemon-1000
codex-runs
codex-switch-review-2078
com.google.Chrome.080GT1
com.google.Chrome.09cS8z
com.google.Chrome.0EHkV0
com.google.Chrome.0PVb3t
com.google.Chrome.0YgF8p
com.google.Chrome.0kmLxC
com.google.Chrome.0t8IOE
com.google.Chrome.11nZng
com.google.Chrome.13KKIh
com.google.Chrome.13x8zW
com.google.Chrome.1GVu3v
com.google.Chrome.1HQmZr
com.google.Chrome.1KcSpL
com.google.Chrome.1ZiOJ0
com.google.Chrome.1eckpY
com.google.Chrome.1fDWAG
com.google.Chrome.1khyap
com.google.Chrome.1koRmd
com.google.Chrome.2fVhHt
com.google.Chrome.2lfJ4s
com.google.Chrome.2tOk74
com.google.Chrome.2v9toh
com.google.Chrome.2yJaHn
com.google.Chrome.36zdhz
com.google.Chrome.380liX
com.google.Chrome.3AZaLb
com.google.Chrome.3QQnHa
com.google.Chrome.3XzYRr
com.google.Chrome.3eCBf6
com.google.Chrome.3lbQ2A
com.google.Chrome.3mjPHp
com.google.Chrome.3wN1rb
com.google.Chrome.40ZTO4
com.google.Chrome.4NB99h
com.google.Chrome.4NqyPL
com.google.Chrome.4U9aCG
com.google.Chrome.4X0HqH
com.google.Chrome.4pjJnN
com.google.Chrome.4xViiH
com.google.Chrome.5HDjE4
com.google.Chrome.5Is2fF
com.google.Chrome.5g4xHa
com.google.Chrome.5hSb9u
com.google.Chrome.680keU
com.google.Chrome.6Ibrzf
com.google.Chrome.6lERH3
com.google.Chrome.6uMU1L
com.google.Chrome.7TSapp
com.google.Chrome.7crepj
com.google.Chrome.7gm0b2
com.google.Chrome.7kIB09
com.google.Chrome.7rzT9V
com.google.Chrome.7t6bnc
com.google.Chrome.8ASaY4
com.google.Chrome.8MzclH
com.google.Chrome.8N3Q7s
com.google.Chrome.8V13se
com.google.Chrome.8indCZ
com.google.Chrome.8retzL
com.google.Chrome.8vWEAL
com.google.Chrome.97ceba
com.google.Chrome.9Ed9dh
com.google.Chrome.9EsKTY
com.google.Chrome.9O7bcy
com.google.Chrome.9TVI6D
com.google.Chrome.A9kBHi
com.google.Chrome.AAdKRo
com.google.Chrome.AIsfbR
com.google.Chrome.APN9o9
com.google.Chrome.AavNTv
com.google.Chrome.Awrw7z
com.google.Chrome.B3OUui
com.google.Chrome.B5Zv8L
com.google.Chrome.BLFMgW
com.google.Chrome.BakwKn
com.google.Chrome.BgcpqP
com.google.Chrome.BkSsfI
com.google.Chrome.C0PV47
com.google.Chrome.C7Ly5G
com.google.Chrome.CBxv7F
com.google.Chrome.CLIBK6
com.google.Chrome.Ca3O0H
com.google.Chrome.CdWdWG
com.google.Chrome.CjujMF
com.google.Chrome.D29GTv
com.google.Chrome.D6z4j9
com.google.Chrome.DAnAK7
com.google.Chrome.DETMQD
com.google.Chrome.DPMuaB
com.google.Chrome.DfKA9S
com.google.Chrome.Dfu3U0
com.google.Chrome.DiHr4K
com.google.Chrome.Dj4j86
com.google.Chrome.DmvHr3
com.google.Chrome.DqAo2J
com.google.Chrome.Dx2cXm
com.google.Chrome.EARVXP
com.google.Chrome.EK1jsf
com.google.Chrome.EP69ix
com.google.Chrome.ERrv3H
com.google.Chrome.Ea9RQS
com.google.Chrome.EeDYfF
com.google.Chrome.EfaYUA
com.google.Chrome.EjDY6n
com.google.Chrome.EmwbKH
com.google.Chrome.F1PQVO
com.google.Chrome.F6MODA
com.google.Chrome.FswFVa
com.google.Chrome.FuPq2z
com.google.Chrome.FzfKdr
com.google.Chrome.G28rIQ
com.google.Chrome.G918tK
com.google.Chrome.GQ85jt
com.google.Chrome.GYr2jp
com.google.Chrome.Gd3aA2
com.google.Chrome.GdBMYN
com.google.Chrome.GyuG94
com.google.Chrome.GzztbC
com.google.Chrome.HAlzEf
com.google.Chrome.HLpa0c
com.google.Chrome.HYDaTg
com.google.Chrome.HoCCch
com.google.Chrome.I7dK2m
com.google.Chrome.IGzyIQ
com.google.Chrome.IMv91P
com.google.Chrome.IOBECw
com.google.Chrome.IOpgHb
com.google.Chrome.IhTTte
com.google.Chrome.IoSINu
com.google.Chrome.IrN51V
com.google.Chrome.ItIAoP
com.google.Chrome.IxKJWx
com.google.Chrome.IxpK99
com.google.Chrome.J0WHp6
com.google.Chrome.J9lZvw
com.google.Chrome.JFQyZC
com.google.Chrome.JNYzv2
com.google.Chrome.JRAaok
com.google.Chrome.JgrNw3
com.google.Chrome.JhH04J
com.google.Chrome.JqiOtz
com.google.Chrome.Jx71QM
com.google.Chrome.KJ4hHg
com.google.Chrome.KKc8ur
com.google.Chrome.Kb010u
com.google.Chrome.KdU7Ji
com.google.Chrome.Kna3b9
com.google.Chrome.LABNZw
com.google.Chrome.LBdjer
com.google.Chrome.LIYgCd
com.google.Chrome.LOvqSZ
com.google.Chrome.LSGEce
com.google.Chrome.LVoe5b
com.google.Chrome.LZlJAN
com.google.Chrome.LdnA4E
com.google.Chrome.Le0ZTj
com.google.Chrome.Lg5VFU
com.google.Chrome.LsLGPs
com.google.Chrome.LuZ0Tj
com.google.Chrome.LuwetW
com.google.Chrome.LzXbOQ
com.google.Chrome.M0IOLm
com.google.Chrome.MYGYn6
com.google.Chrome.N5Jk7v
com.google.Chrome.N8QfiM
com.google.Chrome.NEXqcy
com.google.Chrome.NKTDXK
com.google.Chrome.NRskOb
com.google.Chrome.NSaWlI
com.google.Chrome.NTx1E0
com.google.Chrome.NhIbES
com.google.Chrome.NnfuXE
com.google.Chrome.NsIE5p
com.google.Chrome.O79np9
com.google.Chrome.O9z7mi
com.google.Chrome.OG6AYK
com.google.Chrome.OHbrfc
com.google.Chrome.ONUMfw
com.google.Chrome.OTu0RC
com.google.Chrome.OWZ2B0
com.google.Chrome.P4q9I1
com.google.Chrome.PLIdpM
com.google.Chrome.PObrFC
com.google.Chrome.PQICXn
com.google.Chrome.PQPbFS
com.google.Chrome.PWINbO
com.google.Chrome.PdljPl
com.google.Chrome.Pi2ZqF
com.google.Chrome.PmAJ0g
com.google.Chrome.Ppu1Hd
com.google.Chrome.Pq9D7k
com.google.Chrome.Q1jSv6
com.google.Chrome.Q2Yuma
com.google.Chrome.Q4ma68
com.google.Chrome.Q9MsjB
com.google.Chrome.Q9q1aj
com.google.Chrome.QSqHbF
com.google.Chrome.QiafKz
com.google.Chrome.QjWqjv
com.google.Chrome.R4nuwF
com.google.Chrome.RDhA68
com.google.Chrome.RTGMo4
com.google.Chrome.Rvl9Sx
com.google.Chrome.SANpjb
com.google.Chrome.SXq6UT
com.google.Chrome.SYdygp
com.google.Chrome.SmoTv4
com.google.Chrome.T5hdg0
com.google.Chrome.TByP6j
com.google.Chrome.TMxWKn
com.google.Chrome.Tjc6go
com.google.Chrome.UFsOKW
com.google.Chrome.UHTqj7
com.google.Chrome.UIqViD
com.google.Chrome.UJm2wv
com.google.Chrome.UanrlH
com.google.Chrome.UcftD9
com.google.Chrome.Ukj5wa
com.google.Chrome.UuBiUz
com.google.Chrome.VBVv58
com.google.Chrome.VDuPYV
com.google.Chrome.VEvVmA
com.google.Chrome.VGryxJ
com.google.Chrome.VHZgbd
com.google.Chrome.VHlibx
com.google.Chrome.VIp2PE
com.google.Chrome.VL8EOK
com.google.Chrome.VNcBcd
com.google.Chrome.VSO8WC
com.google.Chrome.VX5Weg
com.google.Chrome.VbBONp
com.google.Chrome.VdOywm
com.google.Chrome.VrvA8i
com.google.Chrome.Vw9HwP
com.google.Chrome.W5OUQQ
com.google.Chrome.W674IX
com.google.Chrome.WJpiPI
com.google.Chrome.WKIhZV
com.google.Chrome.WMtBRi
com.google.Chrome.WPpgeG
com.google.Chrome.WW8p3y
com.google.Chrome.WeWivI
com.google.Chrome.WorDFe
com.google.Chrome.X4QukS
com.google.Chrome.X5Y0jy
com.google.Chrome.XCjd91
com.google.Chrome.XGMVvQ
com.google.Chrome.XKbsMI
com.google.Chrome.XWOtWf
com.google.Chrome.Xb4XLP
com.google.Chrome.Xgq3fZ
com.google.Chrome.XjQtZD
com.google.Chrome.XmLTqM
com.google.Chrome.XwfxMT
com.google.Chrome.Y3wmOs
com.google.Chrome.YHkSO4
com.google.Chrome.YQDxtn
com.google.Chrome.YSwsqe
com.google.Chrome.YbdDMV
com.google.Chrome.YqPwo0
com.google.Chrome.ZPKx99
com.google.Chrome.Zc758r
com.google.Chrome.ZdFMHs
com.google.Chrome.Zrwjnh
com.google.Chrome.a45BC4
com.google.Chrome.aH3v9V
com.google.Chrome.aRNfmV
com.google.Chrome.aag5mP
com.google.Chrome.amKFUr
com.google.Chrome.ay34kt
com.google.Chrome.ay7VVr
com.google.Chrome.bFo4dc
com.google.Chrome.bK6A3a
com.google.Chrome.bNiHNo
com.google.Chrome.bZOkfN
com.google.Chrome.ba2O7B
com.google.Chrome.bbiMmE
com.google.Chrome.bbo2XS
com.google.Chrome.bdeHDZ
com.google.Chrome.cLs9XW
com.google.Chrome.cNVw9v
com.google.Chrome.cOhYyT
com.google.Chrome.cQP0cd
com.google.Chrome.cWyseA
com.google.Chrome.chaLgV
com.google.Chrome.chrome_chrome_Unpacker_BeginUnzipping.lSlGiA
com.google.Chrome.chrome_chrome_Unpacker_BeginUnzipping.rF9Udn
com.google.Chrome.chrome_chrome_Unpacker_BeginUnzipping.y2msx5
com.google.Chrome.chrome_chrome_url_fetcher_.0EeoAs
com.google.Chrome.chrome_chrome_url_fetcher_.0KKaYH
com.google.Chrome.chrome_chrome_url_fetcher_.0MSB94
com.google.Chrome.chrome_chrome_url_fetcher_.0SlsgE
com.google.Chrome.chrome_chrome_url_fetcher_.0T6rwx
com.google.Chrome.chrome_chrome_url_fetcher_.0oSDk6
com.google.Chrome.chrome_chrome_url_fetcher_.0vcube
com.google.Chrome.chrome_chrome_url_fetcher_.15mu1V
com.google.Chrome.chrome_chrome_url_fetcher_.1IEmYR
com.google.Chrome.chrome_chrome_url_fetcher_.1LXwTt
com.google.Chrome.chrome_chrome_url_fetcher_.1UskbY
com.google.Chrome.chrome_chrome_url_fetcher_.1gxnb4
com.google.Chrome.chrome_chrome_url_fetcher_.1iizhv
com.google.Chrome.chrome_chrome_url_fetcher_.1yUdcJ
com.google.Chrome.chrome_chrome_url_fetcher_.20vLQb
com.google.Chrome.chrome_chrome_url_fetcher_.26agqt
com.google.Chrome.chrome_chrome_url_fetcher_.2KAFKP
com.google.Chrome.chrome_chrome_url_fetcher_.2Muhls
com.google.Chrome.chrome_chrome_url_fetcher_.2WBP2T
com.google.Chrome.chrome_chrome_url_fetcher_.2rJkSE
com.google.Chrome.chrome_chrome_url_fetcher_.34hlDQ
com.google.Chrome.chrome_chrome_url_fetcher_.3TBKMo
com.google.Chrome.chrome_chrome_url_fetcher_.3ZiHTI
com.google.Chrome.chrome_chrome_url_fetcher_.3jPbaf
com.google.Chrome.chrome_chrome_url_fetcher_.3ljPJO
com.google.Chrome.chrome_chrome_url_fetcher_.3q0dhN
com.google.Chrome.chrome_chrome_url_fetcher_.440lYC
com.google.Chrome.chrome_chrome_url_fetcher_.4FNVSY
com.google.Chrome.chrome_chrome_url_fetcher_.4ZJbCe
com.google.Chrome.chrome_chrome_url_fetcher_.4jp2Zd
com.google.Chrome.chrome_chrome_url_fetcher_.4p7FiJ
com.google.Chrome.chrome_chrome_url_fetcher_.5386cA
com.google.Chrome.chrome_chrome_url_fetcher_.54Ng7m
com.google.Chrome.chrome_chrome_url_fetcher_.563jr1
com.google.Chrome.chrome_chrome_url_fetcher_.5HVHwk
com.google.Chrome.chrome_chrome_url_fetcher_.5T6Uy2
com.google.Chrome.chrome_chrome_url_fetcher_.5WpUnB
com.google.Chrome.chrome_chrome_url_fetcher_.5yagFS
com.google.Chrome.chrome_chrome_url_fetcher_.6bw6fE
com.google.Chrome.chrome_chrome_url_fetcher_.75LQFe
com.google.Chrome.chrome_chrome_url_fetcher_.7RuX7I
com.google.Chrome.chrome_chrome_url_fetcher_.7exLyi
com.google.Chrome.chrome_chrome_url_fetcher_.7iLYz4
com.google.Chrome.chrome_chrome_url_fetcher_.7oMPdZ
com.google.Chrome.chrome_chrome_url_fetcher_.7wFCYB
com.google.Chrome.chrome_chrome_url_fetcher_.8B88st
com.google.Chrome.chrome_chrome_url_fetcher_.8HmpRl
com.google.Chrome.chrome_chrome_url_fetcher_.8oSEmj
com.google.Chrome.chrome_chrome_url_fetcher_.8pAV9r
com.google.Chrome.chrome_chrome_url_fetcher_.9BYxvH
com.google.Chrome.chrome_chrome_url_fetcher_.9CBM0a
com.google.Chrome.chrome_chrome_url_fetcher_.9hXIEQ
com.google.Chrome.chrome_chrome_url_fetcher_.9owQzT
com.google.Chrome.chrome_chrome_url_fetcher_.9tjKFn
com.google.Chrome.chrome_chrome_url_fetcher_.A3fdpc
com.google.Chrome.chrome_chrome_url_fetcher_.ADV1NQ
com.google.Chrome.chrome_chrome_url_fetcher_.AftNR7
com.google.Chrome.chrome_chrome_url_fetcher_.B1qT4k
com.google.Chrome.chrome_chrome_url_fetcher_.B2OJP9
com.google.Chrome.chrome_chrome_url_fetcher_.BADVEO
com.google.Chrome.chrome_chrome_url_fetcher_.BH37XW
com.google.Chrome.chrome_chrome_url_fetcher_.BS0Wam
com.google.Chrome.chrome_chrome_url_fetcher_.C3QhcF
com.google.Chrome.chrome_chrome_url_fetcher_.Cz2T77
com.google.Chrome.chrome_chrome_url_fetcher_.DGpykv
com.google.Chrome.chrome_chrome_url_fetcher_.DNzwD3
com.google.Chrome.chrome_chrome_url_fetcher_.DXlT1B
com.google.Chrome.chrome_chrome_url_fetcher_.DYGa0P
com.google.Chrome.chrome_chrome_url_fetcher_.DZCden
com.google.Chrome.chrome_chrome_url_fetcher_.Dc83R1
com.google.Chrome.chrome_chrome_url_fetcher_.DyDP3U
com.google.Chrome.chrome_chrome_url_fetcher_.E4JJgy
com.google.Chrome.chrome_chrome_url_fetcher_.E8fkBC
com.google.Chrome.chrome_chrome_url_fetcher_.EAlwOt
com.google.Chrome.chrome_chrome_url_fetcher_.EKbZmT
com.google.Chrome.chrome_chrome_url_fetcher_.EXIcyA
com.google.Chrome.chrome_chrome_url_fetcher_.ElbnXV
com.google.Chrome.chrome_chrome_url_fetcher_.EpMcSA
com.google.Chrome.chrome_chrome_url_fetcher_.ExFgLv
com.google.Chrome.chrome_chrome_url_fetcher_.FNneTN
com.google.Chrome.chrome_chrome_url_fetcher_.Fx2lGx
com.google.Chrome.chrome_chrome_url_fetcher_.G32wQr
com.google.Chrome.chrome_chrome_url_fetcher_.Gfn66Z
com.google.Chrome.chrome_chrome_url_fetcher_.GiwUTX
com.google.Chrome.chrome_chrome_url_fetcher_.H4NFba
com.google.Chrome.chrome_chrome_url_fetcher_.HM9UpU
com.google.Chrome.chrome_chrome_url_fetcher_.HShfGI
com.google.Chrome.chrome_chrome_url_fetcher_.HzONOu
com.google.Chrome.chrome_chrome_url_fetcher_.I1XpGx
com.google.Chrome.chrome_chrome_url_fetcher_.I263IO
com.google.Chrome.chrome_chrome_url_fetcher_.I2wNxO
com.google.Chrome.chrome_chrome_url_fetcher_.ILgFfg
com.google.Chrome.chrome_chrome_url_fetcher_.IXEXlu
com.google.Chrome.chrome_chrome_url_fetcher_.IYAd8u
com.google.Chrome.chrome_chrome_url_fetcher_.IZqoud
com.google.Chrome.chrome_chrome_url_fetcher_.If8yWK
com.google.Chrome.chrome_chrome_url_fetcher_.IoyhYV
com.google.Chrome.chrome_chrome_url_fetcher_.JDNrvN
com.google.Chrome.chrome_chrome_url_fetcher_.JGgYoj
com.google.Chrome.chrome_chrome_url_fetcher_.JPxkt6
com.google.Chrome.chrome_chrome_url_fetcher_.JStAi5
com.google.Chrome.chrome_chrome_url_fetcher_.JkJiW1
com.google.Chrome.chrome_chrome_url_fetcher_.Jlq4nh
com.google.Chrome.chrome_chrome_url_fetcher_.JmGijT
com.google.Chrome.chrome_chrome_url_fetcher_.JmxVTr
com.google.Chrome.chrome_chrome_url_fetcher_.JyugWF
com.google.Chrome.chrome_chrome_url_fetcher_.KWIiGg
com.google.Chrome.chrome_chrome_url_fetcher_.KawbHs
com.google.Chrome.chrome_chrome_url_fetcher_.Kc726n
com.google.Chrome.chrome_chrome_url_fetcher_.KpVpSq
com.google.Chrome.chrome_chrome_url_fetcher_.L6DQM4
com.google.Chrome.chrome_chrome_url_fetcher_.LA56Hc
com.google.Chrome.chrome_chrome_url_fetcher_.LIMGcf
com.google.Chrome.chrome_chrome_url_fetcher_.La7vYY
com.google.Chrome.chrome_chrome_url_fetcher_.Lr7S9t
com.google.Chrome.chrome_chrome_url_fetcher_.M0FLTj
com.google.Chrome.chrome_chrome_url_fetcher_.MBN4Aa
com.google.Chrome.chrome_chrome_url_fetcher_.MUfsX6
com.google.Chrome.chrome_chrome_url_fetcher_.MWPLok
com.google.Chrome.chrome_chrome_url_fetcher_.MXtWeh
com.google.Chrome.chrome_chrome_url_fetcher_.Ms7sDF
com.google.Chrome.chrome_chrome_url_fetcher_.MtOY9e
com.google.Chrome.chrome_chrome_url_fetcher_.N5bv3o
com.google.Chrome.chrome_chrome_url_fetcher_.N8zqZI
com.google.Chrome.chrome_chrome_url_fetcher_.NJb60A
com.google.Chrome.chrome_chrome_url_fetcher_.NMFtDL
com.google.Chrome.chrome_chrome_url_fetcher_.NRHYQM
com.google.Chrome.chrome_chrome_url_fetcher_.NlmjVi
com.google.Chrome.chrome_chrome_url_fetcher_.NlvS0E
com.google.Chrome.chrome_chrome_url_fetcher_.NrsvPx
com.google.Chrome.chrome_chrome_url_fetcher_.NvE8re
com.google.Chrome.chrome_chrome_url_fetcher_.O52iCy
com.google.Chrome.chrome_chrome_url_fetcher_.OHzn1Q
com.google.Chrome.chrome_chrome_url_fetcher_.OzE0ZT
com.google.Chrome.chrome_chrome_url_fetcher_.P0rwZj
com.google.Chrome.chrome_chrome_url_fetcher_.P5eZEg
com.google.Chrome.chrome_chrome_url_fetcher_.PR0v74
com.google.Chrome.chrome_chrome_url_fetcher_.PWWl3p
com.google.Chrome.chrome_chrome_url_fetcher_.Pf7VJQ
com.google.Chrome.chrome_chrome_url_fetcher_.QUyFaX
com.google.Chrome.chrome_chrome_url_fetcher_.QWcF7G
com.google.Chrome.chrome_chrome_url_fetcher_.RAQVvi
com.google.Chrome.chrome_chrome_url_fetcher_.RM9yEF
com.google.Chrome.chrome_chrome_url_fetcher_.Rbd34N
com.google.Chrome.chrome_chrome_url_fetcher_.S7m9RQ
com.google.Chrome.chrome_chrome_url_fetcher_.SG45T6
com.google.Chrome.chrome_chrome_url_fetcher_.Sl36fw
com.google.Chrome.chrome_chrome_url_fetcher_.Sy78Js
com.google.Chrome.chrome_chrome_url_fetcher_.TDbZbr
com.google.Chrome.chrome_chrome_url_fetcher_.TJd2Jf
com.google.Chrome.chrome_chrome_url_fetcher_.TP0RhU
com.google.Chrome.chrome_chrome_url_fetcher_.TwwD6u
com.google.Chrome.chrome_chrome_url_fetcher_.TxQwet
com.google.Chrome.chrome_chrome_url_fetcher_.U9EzPe
com.google.Chrome.chrome_chrome_url_fetcher_.UMiykL
com.google.Chrome.chrome_chrome_url_fetcher_.UpqPMH
com.google.Chrome.chrome_chrome_url_fetcher_.Vo06KL
com.google.Chrome.chrome_chrome_url_fetcher_.VtR1DD
com.google.Chrome.chrome_chrome_url_fetcher_.W1fd1a
com.google.Chrome.chrome_chrome_url_fetcher_.WVYcwg
com.google.Chrome.chrome_chrome_url_fetcher_.WZc7dG
com.google.Chrome.chrome_chrome_url_fetcher_.X1JUxw
com.google.Chrome.chrome_chrome_url_fetcher_.X1u40q
com.google.Chrome.chrome_chrome_url_fetcher_.X674Wt
com.google.Chrome.chrome_chrome_url_fetcher_.X9Ss3F
com.google.Chrome.chrome_chrome_url_fetcher_.XOBUSh
com.google.Chrome.chrome_chrome_url_fetcher_.XZ9Gqd
com.google.Chrome.chrome_chrome_url_fetcher_.Xd99DO
com.google.Chrome.chrome_chrome_url_fetcher_.XhnSeO
com.google.Chrome.chrome_chrome_url_fetcher_.YH7mxt
com.google.Chrome.chrome_chrome_url_fetcher_.YYSNnT
com.google.Chrome.chrome_chrome_url_fetcher_.YaJLh5
com.google.Chrome.chrome_chrome_url_fetcher_.YdLwVT
com.google.Chrome.chrome_chrome_url_fetcher_.Ynzj70
com.google.Chrome.chrome_chrome_url_fetcher_.Z2zdha
com.google.Chrome.chrome_chrome_url_fetcher_.Z3aVqf
com.google.Chrome.chrome_chrome_url_fetcher_.ZI3XVi
com.google.Chrome.chrome_chrome_url_fetcher_.ZRub2y
com.google.Chrome.chrome_chrome_url_fetcher_.ZT34IR
com.google.Chrome.chrome_chrome_url_fetcher_.ZV2FsF
com.google.Chrome.chrome_chrome_url_fetcher_.ZXb9dQ
com.google.Chrome.chrome_chrome_url_fetcher_.Zl75PK
com.google.Chrome.chrome_chrome_url_fetcher_.aAjaof
com.google.Chrome.chrome_chrome_url_fetcher_.aHxxBi
com.google.Chrome.chrome_chrome_url_fetcher_.aQxlD5
com.google.Chrome.chrome_chrome_url_fetcher_.aUIsTh
com.google.Chrome.chrome_chrome_url_fetcher_.aoE4gu
com.google.Chrome.chrome_chrome_url_fetcher_.atrgY0
com.google.Chrome.chrome_chrome_url_fetcher_.bcNqo2
com.google.Chrome.chrome_chrome_url_fetcher_.bhsgbR
com.google.Chrome.chrome_chrome_url_fetcher_.c1WnZn
com.google.Chrome.chrome_chrome_url_fetcher_.c26Vls
com.google.Chrome.chrome_chrome_url_fetcher_.c4VwiX
com.google.Chrome.chrome_chrome_url_fetcher_.cXFkwv
com.google.Chrome.chrome_chrome_url_fetcher_.cabltk
com.google.Chrome.chrome_chrome_url_fetcher_.ch3BcY
com.google.Chrome.chrome_chrome_url_fetcher_.dFRa6A
com.google.Chrome.chrome_chrome_url_fetcher_.dGpw4Z
com.google.Chrome.chrome_chrome_url_fetcher_.dSg7tw
com.google.Chrome.chrome_chrome_url_fetcher_.ddqMfh
com.google.Chrome.chrome_chrome_url_fetcher_.di6Mxu
com.google.Chrome.chrome_chrome_url_fetcher_.dl0cMu
com.google.Chrome.chrome_chrome_url_fetcher_.dxeB6h
com.google.Chrome.chrome_chrome_url_fetcher_.e3dA7j
com.google.Chrome.chrome_chrome_url_fetcher_.e7tcYg
com.google.Chrome.chrome_chrome_url_fetcher_.ePwwMA
com.google.Chrome.chrome_chrome_url_fetcher_.eojrlF
com.google.Chrome.chrome_chrome_url_fetcher_.ephhdd
com.google.Chrome.chrome_chrome_url_fetcher_.erCyI0
com.google.Chrome.chrome_chrome_url_fetcher_.ezn9C2
com.google.Chrome.chrome_chrome_url_fetcher_.f5zJKq
com.google.Chrome.chrome_chrome_url_fetcher_.f7gdu5
com.google.Chrome.chrome_chrome_url_fetcher_.fFjUMR
com.google.Chrome.chrome_chrome_url_fetcher_.fUwEya
com.google.Chrome.chrome_chrome_url_fetcher_.fVJLTX
com.google.Chrome.chrome_chrome_url_fetcher_.g32vgq
com.google.Chrome.chrome_chrome_url_fetcher_.g4SQWh
com.google.Chrome.chrome_chrome_url_fetcher_.gHyQjt
com.google.Chrome.chrome_chrome_url_fetcher_.gJitX6
com.google.Chrome.chrome_chrome_url_fetcher_.gbJNvd
com.google.Chrome.chrome_chrome_url_fetcher_.gona5q
com.google.Chrome.chrome_chrome_url_fetcher_.hBEsCN
com.google.Chrome.chrome_chrome_url_fetcher_.hJcIGe
com.google.Chrome.chrome_chrome_url_fetcher_.hM2EEt
com.google.Chrome.chrome_chrome_url_fetcher_.hO9kv3
com.google.Chrome.chrome_chrome_url_fetcher_.hOjMhS
com.google.Chrome.chrome_chrome_url_fetcher_.hQvPnB
com.google.Chrome.chrome_chrome_url_fetcher_.i212rE
com.google.Chrome.chrome_chrome_url_fetcher_.iBkrkJ
com.google.Chrome.chrome_chrome_url_fetcher_.iO2ZDV
com.google.Chrome.chrome_chrome_url_fetcher_.iuWVMm
com.google.Chrome.chrome_chrome_url_fetcher_.jHvaxb
com.google.Chrome.chrome_chrome_url_fetcher_.jVc0x2
com.google.Chrome.chrome_chrome_url_fetcher_.jlewXX
com.google.Chrome.chrome_chrome_url_fetcher_.kAy9r0
com.google.Chrome.chrome_chrome_url_fetcher_.kPxxOS
com.google.Chrome.chrome_chrome_url_fetcher_.kR1fZd
com.google.Chrome.chrome_chrome_url_fetcher_.kWhSLb
com.google.Chrome.chrome_chrome_url_fetcher_.lW9X5x
com.google.Chrome.chrome_chrome_url_fetcher_.lblJ77
com.google.Chrome.chrome_chrome_url_fetcher_.llPJt4
com.google.Chrome.chrome_chrome_url_fetcher_.mMNdqy
com.google.Chrome.chrome_chrome_url_fetcher_.mNEmb0
com.google.Chrome.chrome_chrome_url_fetcher_.mY29Ah
com.google.Chrome.chrome_chrome_url_fetcher_.mg7DGe
com.google.Chrome.chrome_chrome_url_fetcher_.ndoIqP
com.google.Chrome.chrome_chrome_url_fetcher_.nh7QJk
com.google.Chrome.chrome_chrome_url_fetcher_.nqSFmu
com.google.Chrome.chrome_chrome_url_fetcher_.nyaCJE
com.google.Chrome.chrome_chrome_url_fetcher_.o6QtGQ
com.google.Chrome.chrome_chrome_url_fetcher_.oCVOik
com.google.Chrome.chrome_chrome_url_fetcher_.oWoEMA
com.google.Chrome.chrome_chrome_url_fetcher_.oawLyJ
com.google.Chrome.chrome_chrome_url_fetcher_.oeexve
com.google.Chrome.chrome_chrome_url_fetcher_.oiw0e3
com.google.Chrome.chrome_chrome_url_fetcher_.pKlSIU
com.google.Chrome.chrome_chrome_url_fetcher_.pcRvJN
com.google.Chrome.chrome_chrome_url_fetcher_.q4ftZl
com.google.Chrome.chrome_chrome_url_fetcher_.qITCRE
com.google.Chrome.chrome_chrome_url_fetcher_.qPuG9B
com.google.Chrome.chrome_chrome_url_fetcher_.qtvCUO
com.google.Chrome.chrome_chrome_url_fetcher_.r20eHS
com.google.Chrome.chrome_chrome_url_fetcher_.rAfNFR
com.google.Chrome.chrome_chrome_url_fetcher_.rLUwJ9
com.google.Chrome.chrome_chrome_url_fetcher_.rXJq6i
com.google.Chrome.chrome_chrome_url_fetcher_.rgTMJq
com.google.Chrome.chrome_chrome_url_fetcher_.s32n2R
com.google.Chrome.chrome_chrome_url_fetcher_.s8dyX5
com.google.Chrome.chrome_chrome_url_fetcher_.sBlx9T
com.google.Chrome.chrome_chrome_url_fetcher_.sQDutT
com.google.Chrome.chrome_chrome_url_fetcher_.sXwFQi
com.google.Chrome.chrome_chrome_url_fetcher_.sexZos
com.google.Chrome.chrome_chrome_url_fetcher_.sjyUwm
com.google.Chrome.chrome_chrome_url_fetcher_.stZhBl
com.google.Chrome.chrome_chrome_url_fetcher_.tBgj8h
com.google.Chrome.chrome_chrome_url_fetcher_.tZhNDe
com.google.Chrome.chrome_chrome_url_fetcher_.tbqB5S
com.google.Chrome.chrome_chrome_url_fetcher_.u6jnos
com.google.Chrome.chrome_chrome_url_fetcher_.u8SG5M
com.google.Chrome.chrome_chrome_url_fetcher_.uV4SqT
com.google.Chrome.chrome_chrome_url_fetcher_.uxTVDF
com.google.Chrome.chrome_chrome_url_fetcher_.v6XODI
com.google.Chrome.chrome_chrome_url_fetcher_.vxei1y
com.google.Chrome.chrome_chrome_url_fetcher_.w0BazC
com.google.Chrome.chrome_chrome_url_fetcher_.wWc5Xr
com.google.Chrome.chrome_chrome_url_fetcher_.wXfvHz
com.google.Chrome.chrome_chrome_url_fetcher_.wZfh6j
com.google.Chrome.chrome_chrome_url_fetcher_.waj6tM
com.google.Chrome.chrome_chrome_url_fetcher_.wdh9lY
com.google.Chrome.chrome_chrome_url_fetcher_.wwJ3gl
com.google.Chrome.chrome_chrome_url_fetcher_.xDeG7e
com.google.Chrome.chrome_chrome_url_fetcher_.xH7o2U
com.google.Chrome.chrome_chrome_url_fetcher_.xVhKOd
com.google.Chrome.chrome_chrome_url_fetcher_.xYc40v
com.google.Chrome.chrome_chrome_url_fetcher_.xnSrQr
com.google.Chrome.chrome_chrome_url_fetcher_.ydDmed
com.google.Chrome.chrome_chrome_url_fetcher_.yiNOP4
com.google.Chrome.chrome_chrome_url_fetcher_.zAABHq
com.google.Chrome.chrome_chrome_url_fetcher_.zBl5xr
com.google.Chrome.chrome_chrome_url_fetcher_.zLf5df
com.google.Chrome.chrome_chrome_url_fetcher_.zULeUB
com.google.Chrome.chrome_chrome_url_fetcher_.zYRatW
com.google.Chrome.chrome_chrome_url_fetcher_.zzDnHt
com.google.Chrome.cm86kI
com.google.Chrome.csSayA
com.google.Chrome.d0jiDM
com.google.Chrome.d834yz
com.google.Chrome.dENP7q
com.google.Chrome.dOl9ay
com.google.Chrome.dSN2Pq
com.google.Chrome.dna3m6
com.google.Chrome.eXrHBW
com.google.Chrome.erltCQ
com.google.Chrome.fErydr
com.google.Chrome.fX9Mtn
com.google.Chrome.fbLsRY
com.google.Chrome.ffIx8L
com.google.Chrome.fuM612
com.google.Chrome.gD32S5
com.google.Chrome.gDqhBs
com.google.Chrome.gET7hB
com.google.Chrome.gKWe56
com.google.Chrome.gdGJCb
com.google.Chrome.giAKgE
com.google.Chrome.gpGZrq
com.google.Chrome.gponVo
com.google.Chrome.gy3pxI
com.google.Chrome.h0qEn2
com.google.Chrome.h1d9X5
com.google.Chrome.h5OqXU
com.google.Chrome.hNJl8C
com.google.Chrome.hNvlmH
com.google.Chrome.hRsqxJ
com.google.Chrome.hf3pEg
com.google.Chrome.hqmlCj
com.google.Chrome.i79LlM
com.google.Chrome.iCulgY
com.google.Chrome.iPZbCp
com.google.Chrome.iUETbg
com.google.Chrome.iuy89A
com.google.Chrome.j5eL2j
com.google.Chrome.jOySuk
com.google.Chrome.jTljDq
com.google.Chrome.jg9wh5
com.google.Chrome.k7HMs3
com.google.Chrome.kBoVfs
com.google.Chrome.kKfoB9
com.google.Chrome.kM37Dk
com.google.Chrome.kmouvL
com.google.Chrome.ksYpDo
com.google.Chrome.kxn5zl
com.google.Chrome.l2YcrA
com.google.Chrome.lEKj4a
com.google.Chrome.lFh5oq
com.google.Chrome.lGgwOU
com.google.Chrome.lMAoBE
com.google.Chrome.lNqsmn
com.google.Chrome.lg40jZ
com.google.Chrome.lp70r2
com.google.Chrome.m2SIru
com.google.Chrome.m3BYdh
com.google.Chrome.m65uI3
com.google.Chrome.mIyKGv
com.google.Chrome.mMyL7K
com.google.Chrome.mTQ5Q0
com.google.Chrome.mmDw65
com.google.Chrome.mmwdEX
com.google.Chrome.nKlg1W
com.google.Chrome.nRAjbv
com.google.Chrome.nd09UQ
com.google.Chrome.ng8bbt
com.google.Chrome.nm7BTx
com.google.Chrome.noyXCk
com.google.Chrome.nweqK8
com.google.Chrome.oCmO1t
com.google.Chrome.oHGnWs
com.google.Chrome.oM6pyx
com.google.Chrome.oTkFy7
com.google.Chrome.oVKHLa
com.google.Chrome.ohX6Wy
com.google.Chrome.oubVsU
com.google.Chrome.p0XxDa
com.google.Chrome.p82fpj
com.google.Chrome.pBBP06
com.google.Chrome.pIDoI5
com.google.Chrome.qEDmJt
com.google.Chrome.qUCnHl
com.google.Chrome.qbHfPU
com.google.Chrome.qeaWIs
com.google.Chrome.qjHuxf
com.google.Chrome.qlQcbo
com.google.Chrome.qooMqW
com.google.Chrome.qqpUPF
com.google.Chrome.rLI1Ca
com.google.Chrome.rT0hS5
com.google.Chrome.rVk4fR
com.google.Chrome.reoPCO
com.google.Chrome.rkjbNN
com.google.Chrome.rrqHuG
com.google.Chrome.rwU4On
com.google.Chrome.sA0pnU
com.google.Chrome.sQ7Dy7
com.google.Chrome.sYdBIg
com.google.Chrome.sYzdDb
com.google.Chrome.sh8ywk
com.google.Chrome.sjCp7S
com.google.Chrome.swCU1s
com.google.Chrome.tCnwrM
com.google.Chrome.tQ1Vcj
com.google.Chrome.tX5OyS
com.google.Chrome.te4tRT
com.google.Chrome.tel1xF
com.google.Chrome.tkah1F
com.google.Chrome.uK6k8D
com.google.Chrome.uOeyLk
com.google.Chrome.uPp1ah
com.google.Chrome.v29KYB
com.google.Chrome.v2P5zz
com.google.Chrome.vID5ny
com.google.Chrome.vbjiZh
com.google.Chrome.viOagv
com.google.Chrome.vufPer
com.google.Chrome.w06KFG
com.google.Chrome.w7BNi6
com.google.Chrome.wG2MQI
com.google.Chrome.wLBPzl
com.google.Chrome.wNTyns
com.google.Chrome.wfDOS2
com.google.Chrome.wi44cZ
com.google.Chrome.wv6NRo
com.google.Chrome.x69F40
com.google.Chrome.x9jChJ
com.google.Chrome.xBdf3k
com.google.Chrome.xKol9d
com.google.Chrome.xOWpyX
com.google.Chrome.xQAWGm
com.google.Chrome.xWy9XF
com.google.Chrome.xdHU5l
com.google.Chrome.xjyli9
com.google.Chrome.xxHjiY
com.google.Chrome.yZLwFP
com.google.Chrome.yqCumP
com.google.Chrome.ysHWpx
com.google.Chrome.yyo3Co
com.google.Chrome.zaKASo
com.google.Chrome.zhQ2c0
com.google.Chrome.zl2RAn
com.google.Chrome.zvcaGB
commit-msg-2.txt
commit-msg-3.txt
commit-msg-4.txt
commit-msg-5.txt
commit-msg.txt
commit-msg2.txt
commit_msg.txt
commit_msg2.txt
commit_msg3.txt
commitmsg.txt
commitmsg2.txt
compile.mjs
compile2.mjs
compile3.mjs
compile_page.mjs
context-review-chart
context-review-mNelS2
cookie_check
cookie_test_edit.py
coreutils-src.Uzrm
cpuflags_test.sh
cpython-src
cr-review-astra.txt
cr-review-fable.txt
cr-review-opus.txt
cr-review-sol.txt
cr1-msg.txt
cr2-msg.txt
cr3-msg.txt
cr4-msg.txt
cryptsetup-review.HQrulM
cs-286
cs-src
cs-test
d-ring-hovermid.png
d-ring-plain.png
d-ring-ring13.png
d-ring-tap13.png
d-sharpen-hovermid.png
d-sharpen-plain.png
d-sharpen-ring13.png
d-sharpen-tap13.png
d322910d-4f57-4663-ae76-85055cf05814.zip
dZH_ctSMESbEg74zar_pg
dash-iden-dark.png
dash-iden-light.png
dash-ring-dark.png
dash-ring-light.png
dash-shar-dark.png
dash-shar-light.png
dead2.py
dead_exports.py
debug_info_trigger
depcheck.sh
deployed-dashboard.html
deployed-dashboard.js
diamond-maker-review-1239df7.j3P7C8
diff.mjs
diffoscope-1e32d.patch
dlc155.cc
dm-node.log
dm-server.log
doc114.cpp
doc157.cpp
dragging-ring.png
dragging.png
duperemove-review-dir-1591532
duperemove-review-path
duperemove-review.Hw9keT
duperemove-review.Wwpg
dws114.cc
dws155.cc
e046ea1-review.tz7dkq
effection_design_probe.mjs
effection_leak_probe.mjs
effection_order_probe.mjs
effection_probe.mjs
effrepro
el155.cc
el157.cpp
ephemeralpg.0ewGwQ
ephemeralpg.26IFmn
ephemeralpg.2etHBg
ephemeralpg.2judX0
ephemeralpg.39MGs2
ephemeralpg.3lQ3vW
ephemeralpg.4iPEFl
ephemeralpg.5BfBsM
ephemeralpg.5VEWfN
ephemeralpg.5bdV1H
ephemeralpg.5u9gJO
ephemeralpg.72z2TB
ephemeralpg.7GVRkv
ephemeralpg.7ddFNZ
ephemeralpg.8CzZLg
ephemeralpg.AlF0Cs
ephemeralpg.Betz19
ephemeralpg.C9atV1
ephemeralpg.CSkhGU
ephemeralpg.D8Gd02
ephemeralpg.DCfyG9
ephemeralpg.DPLbPU
ephemeralpg.EXFUzj
ephemeralpg.EuFD2m
ephemeralpg.FRqauJ
ephemeralpg.G1ArHA
ephemeralpg.G6Fut9
ephemeralpg.HzRLib
ephemeralpg.IWjz2b
ephemeralpg.J7H8rC
ephemeralpg.KEEmg3
ephemeralpg.KbV3Yq
ephemeralpg.KmF719
ephemeralpg.L7EvOB
ephemeralpg.LnYfdq
ephemeralpg.M35XA4
ephemeralpg.Myo3dG
ephemeralpg.NIraEe
ephemeralpg.NWZC8T
ephemeralpg.NXAJZY
ephemeralpg.OVvsep
ephemeralpg.Pd50jO
ephemeralpg.PjIoJ6
ephemeralpg.PlUjID
ephemeralpg.PpIRWd
ephemeralpg.Pybtdw
ephemeralpg.QQFOlO
ephemeralpg.QZKfNO
ephemeralpg.R9xhCG
ephemeralpg.RXzxv8
ephemeralpg.Re3UGF
ephemeralpg.SndMf3
ephemeralpg.SxnIHW
ephemeralpg.TPTNtw
ephemeralpg.TY0HrL
ephemeralpg.TjElPM
ephemeralpg.UIdd9O
ephemeralpg.WbYdsj
ephemeralpg.Y71Z7X
ephemeralpg.YJILNx
ephemeralpg.Z8eljW
ephemeralpg.ZQYCMi
ephemeralpg.Zz3yT4
ephemeralpg.aPd4uZ
ephemeralpg.cO11Td
ephemeralpg.cfc6er
ephemeralpg.dqyzLZ
ephemeralpg.eLTCc5
ephemeralpg.f5EcL0
ephemeralpg.hUyYpA
ephemeralpg.iatbjf
ephemeralpg.juYE55
ephemeralpg.k8BXnx
ephemeralpg.laVr4S
ephemeralpg.mJwqJJ
ephemeralpg.mfZDP5
ephemeralpg.n7xYSF
ephemeralpg.n95H5e
ephemeralpg.nLmUdC
ephemeralpg.nhnMSZ
ephemeralpg.oMhRta
ephemeralpg.qcwutB
ephemeralpg.rG2ur4
ephemeralpg.rIfEbb
ephemeralpg.rPSFgE
ephemeralpg.sOK2ab
ephemeralpg.tLhyJg
ephemeralpg.uOAXoC
ephemeralpg.uvCJBt
ephemeralpg.xAhouO
ephemeralpg.xIRzp3
ephemeralpg.xnK2YJ
ephemeralpg.yHDiaU
ephemeralpg.zb1n8l
epipe_t
eval-altair.err
eval-duckdb.err
eval-narwhals.err
eval-plotly.err
eval-sqlglot.err
ext-event-test.Xb2UuG
ext-page-test.NiZuYy
f-new-0
f-new-1
f-new-2
f-new-5
f-old-0
f-old-1
f-old-2
f-old-5
f1-msg.txt
f2-msg.txt
f2cf682a-bd14-4786-8995-06c7fc0fa84e.zip
f3-msg.txt
f4-msg.txt
f5-msg.txt
f6-msg.txt
fade_edit.py
fadefix_edit.py
fav
fava-ledger.PHbV
fava-review-R8Mbm8
fava-review.vD6T
fava-review2-dE4pPH
fava-review3-ZC4fva
favrev
feed-smoke.KtnbRw
feed-smoke.griEoc
file_listing.json
filen-bun-review.Ja9JL0
filen-darwin-bun-review.ZwBPOh
files
final-response.md
final.json
find-bun-fods.sh
fix_align.patch
fix_align.py
fixes-slop.txt
fixes2-slop.txt
fixes3-slop.txt
fixes4-slop.txt
fixes5-slop.txt
fixes6-slop.txt
fixes7-slop.txt
fixes8-slop.txt
fixes9-slop.txt
fl.mjs
flake-msg.txt
flake.lock.bak
frame157.cpp
fs114.cc
fs155.cc
g-new-1
g-new-10
g-new-120
g-new-135
g-new-2
g-new-3
g-new-40
g-new-60
g-new-90
g-old-1
g-old-10
g-old-120
g-old-135
g-old-2
g-old-3
g-old-40
g-old-60
g-old-90
g0ufNCpl2OF5TykwsGUM_
gapfix.msg
gapfix.patch
gaptest
geckodriver
git_patch.py
gitbench
gittest_patch.py
go-build2523433696
go-test-prime.txt
go-test-prime2.txt
graph-asan-tree
grub-stop-repro.log
gwi157.cpp
h1
h2
hB
hC
hD
hE
hF1
hF2
hF3
hHEAD
ha-review.7EKd
ha-review.7EKd-unit-result
har-eval-dir.txt
har-eval.gdsqwh
hardening-commit
hardening-probe
headcopy
hprev
hsperfdata_at
httpd.pid
hub-check.log
hub-prime.log
hub-up.log
hub-verify.log
hwarn
idle-dark.png
idle-light.png
idle.png
idx
jeq4AHyw5AKaF2mdihrrc
jiti
jsonl_order.txt
jwa-src.15en
jwa1.4.1
jwa2.0.0
jwa201
k.c
k1.s
k2.s
k_new
k_old
kacheck
kbd.png
kbd2.png
kbd_edit.py
kbuild-ts-review.vWb2
kcmp.js
keep-audio-commit-msg.txt
keep-audio-probe.bsI4
keep_commit_msg.txt
keep_commit_msg2.txt
keepaudio-commit-msg.txt
keepaudio.An1q
keepaudio.Jy7X
kern
kern_rgb.py
kernel_patch.py
kfreq.mjs
kheaders-6.18.55
lanza
lcp157.cpp
leaktest
left.txt
less-04a6a8b-compare.json
less-04a6a8b-tests.log
less-after
less-after-plain
less-before-plain
less-build-done.log
less-check-trial.log
less-check-trial2.log
less-commit.3fIR
less-dde642-compare.json
less-final
less-final-lt
less-final-plain
less-fixrev-build.log
less-fixrev-check.log
less-fixrev-tests.log
less-head-lt
less-head-plain
less-lt
less-new-build.log
less-review-04a6-compare.json
less-review-04a6-old-package.nix
less-review-281833b-path
less-review-281833b.MPy4zW
less-review-281833b.pK3ENs
less-review-3f472b3-path
less-review-base-3f472b3-path
less-review-base-LnbFoV
less-review-build-UxTiQo
less-review.HlXv
less-reviews.2tKSL9
lessrepro.c69s
lint.log
lint.out
linux-review-eval.log
linux-review-jobs.json
lshw-build-2077576.log
lshw-review-Pj0htz
lshw-review.UObIsE
lshw-reviews.VoR6
lt
lt-after
lt-before
lt-fail
luks-rev
m2.html
mac-review-eval.log
mac-review-jobs.json
macjobs.X2O4
macreviews.jPDi
main_patch.py
march-test.Maxl
march-test3.xLBE
master-bun.txt
mctfF3xb_VRhNsIlD1yb2
me114.cc
me155.cc
measure.html
mfsM1wAS6Xja943czF0qr
mid_edit.py
middle-dark.png
middle-light.png
mine.patch
mouse_edit.py
msg1.txt
msg10.txt
msg11.txt
msg12.txt
msg13.txt
msg14.txt
msg15.txt
msg16.txt
msg17.txt
msg18.txt
msg19.txt
msg2.txt
msg20.txt
msg21.txt
msg22.txt
msg23.txt
msg24.txt
msg25.txt
msg26.txt
msg27.txt
msg28.txt
msg29.txt
msg3.txt
msg30.txt
msg31.txt
msg32.txt
msg33.txt
msg34.txt
msg4.txt
msg5.txt
msg6.txt
msg7.txt
msg8.txt
msg9.txt
mt.33e63913f91a
mt.3d518e41e570
mt.55eaba6d0ac7
mt.ce2bbe0bf087
mt.eae78fa1b5b4
mtune-cmp.Gmij
nats-build.4060067.log
nats-gomod-rebuild.log
nats-review.NYj4jd
nats-reviews.Oobuwp
natspy-build.50518.log
natstest-build.50522.log
new.txt
next
nginx_out
nginx_src
ngxsrc
ngxtest
nix-build-1479120-1704961049
nix-develop-1197654-3375434845
nix-develop-1453349-62073589
nix-develop-1453928-1795226326
nix-develop-1749227-3418683392
nix-develop-1749470-700894860
nix-develop-2760707-1324605366
nix-develop-2771069-2215347981
nix-shell.6ks6fK
nix-shell.XLVKnc
nix-shell.ZpKJrF
nix-shell.jvMXul
nix-shell.n6KvzI
nix-shell.qtdwYU
nix-shell.xTHnFy
nixpkgs-7e0e92-review.4rtZwZ
nixpkgs-bun-review-build.log
nixpkgs-bun-review-extra.log
nixpkgs-march-verify.Bxlt
nixpkgs-review-7e0e92e-path
nixpkgs-review-7e0e92e.3Xoz0G
nixpkgs-review-base-jobs.json
nixpkgs-review-base-jobs.nix
nixpkgs-review-changed-deps.log
nixpkgs-review-convertx-deps.nix
nixpkgs-review-extra-deps.log
nixpkgs-review-filen-deps.nix
nixpkgs-review-filen-old-arm.log
nixpkgs-review-filen-platform.log
nixpkgs-review-last-deps.log
nixpkgs-review-linux-jobs.json
nixpkgs-review-mac-jobs.json
nixpkgs-review-old-bun.nix
nixpkgs-review-surreal-arm.log
nmkaSJDUkzIfjCgBUbiHm
node-compile-cache
node-jiti
now.diff
old-strings.txt
old.txt
old_cookies_check.py
old_js.js
old_shader.frag
once_test.mjs
onkey_edit.py
opencode
opencode-build.log
opus-simplify-commit.txt
opus-simplify-commit2.txt
opus-simplify-reviews
outer-err
over-dark.png
over-light.png
over_edit.py
p6Rcf67d8zF1UJW18yeY3
page_a7d.svelte
page_client.js
page_client_new.js
page_head.svelte
page_prev.svelte
page_server.js
page_server_new.js
page_work_before.svelte
pair1.png
pair2.png
pb_test_1127701698
pb_test_1177144488
pb_test_149367053
pb_test_1592227984
pb_test_1662988995
pb_test_1815088817
pb_test_1917047259
pb_test_1937430355
pb_test_2059389626
pb_test_2213700885
pb_test_2444311204
pb_test_2499514235
pb_test_2636791312
pb_test_2842094406
pb_test_2889917873
pb_test_3100938776
pb_test_3156808315
pb_test_3177874996
pb_test_3289318122
pb_test_3320639929
pb_test_3461467735
pb_test_3484670546
pb_test_350090783
pb_test_3718723577
pb_test_3792035284
pb_test_4160118488
pb_test_4235190110
pb_test_4252146127
pb_test_468024394
pb_test_468551048
pb_test_500867884
pb_test_673264340
pb_test_855527090
pb_test_898779855
pdfwkhbJkYW_t6ZLbnOC5
peak.py
peak2.py
per-test.sh
ph-reviews
pmt157.cpp
pmt157.h
pnpm-verify-deps-install-locks-1000
pointer.png
pr13515
pr550361.B3vs
presets
prime-bun.txt
prime-squash.d5Ol
probe.test.ts
probe_devices.py
probe_xfail.py
proc-macro-srv10aba0-0
proc-macro-srv10aba8-0
proc-macro-srv10b16d-0
proc-macro-srv10b1ac-0
proc-macro-srv10b7e9-0
proc-macro-srv10b7ec-0
proc-macro-srv11a69-0
proc-macro-srv11a6a-0
proc-macro-srv11ae1d-0
proc-macro-srv11ae1e-0
proc-macro-srv11b152-0
proc-macro-srv11b17b-0
proc-macro-srv11bbd7-0
proc-macro-srv11bbda-0
proc-macro-srv11be79-0
proc-macro-srv11be7b-0
proc-macro-srv11ccf2-0
proc-macro-srv11ccf3-0
proc-macro-srv11e503-0
proc-macro-srv11e518-0
proc-macro-srv11e6f7-0
proc-macro-srv11e70d-0
proc-macro-srv1469b-0
proc-macro-srv1469c-0
proc-macro-srv15179-0
proc-macro-srv1517a-0
proc-macro-srv16149-0
proc-macro-srv1614a-0
proc-macro-srv1620-0
proc-macro-srv1621-0
proc-macro-srv1816b-0
proc-macro-srv1816c-0
proc-macro-srv19356-0
proc-macro-srv19358-0
proc-macro-srv1a3b4-0
proc-macro-srv1a3b5-0
proc-macro-srv2040-0
proc-macro-srv2044-0
proc-macro-srv207a-0
proc-macro-srv207b-0
proc-macro-srv2196-0
proc-macro-srv2197-0
proc-macro-srv24f2-0
proc-macro-srv24f8-0
proc-macro-srv2600c-0
proc-macro-srv26011-0
proc-macro-srv2632c-0
proc-macro-srv26335-0
proc-macro-srv272b-0
proc-macro-srv272c-0
proc-macro-srv27311-0
proc-macro-srv27312-0
proc-macro-srv2a0703-0
proc-macro-srv2a0705-0
proc-macro-srv2a1396-0
proc-macro-srv2a1397-0
proc-macro-srv2a15f7-0
proc-macro-srv2a15f9-0
proc-macro-srv2a29a5-0
proc-macro-srv2a29a8-0
proc-macro-srv2b6f28-0
proc-macro-srv2b6f29-0
proc-macro-srv2de4-0
proc-macro-srv2de9-0
proc-macro-srv2df7-0
proc-macro-srv2df8-0
proc-macro-srv324f-0
proc-macro-srv3252-0
proc-macro-srv32b4-0
proc-macro-srv32b8-0
proc-macro-srv34bf-0
proc-macro-srv34c1-0
proc-macro-srv35e4-0
proc-macro-srv35e7-0
proc-macro-srv375754-0
proc-macro-srv375755-0
proc-macro-srv375756-0
proc-macro-srv375758-0
proc-macro-srv376089-0
proc-macro-srv37608a-0
proc-macro-srv3ebc0a-0
proc-macro-srv3ebc0b-0
proc-macro-srv3f6639-0
proc-macro-srv3f663a-0
proc-macro-srv43d6-0
proc-macro-srv43e4-0
proc-macro-srv4cedc-0
proc-macro-srv4cee2-0
proc-macro-srv4dc1d-0
proc-macro-srv4dc1e-0
proc-macro-srv4e2b9-0
proc-macro-srv4e2ba-0
project_patch.py
prompt-afk.txt
prompt-afk2.txt
prompt-dash.txt
prompt-fade.txt
prompt-history-review-J6ZL5t
prompt-layout.txt
prompt-mid.txt
prompt-mid2.txt
prompt-order.txt
prompt-ui.txt
prompt-view.txt
prompt-zero.txt
prompt-zero2.txt
prompt.txt
ps157.cpp
pt-prime-alerts.txt
pt-prime-hub.txt
pt-up-alerts.txt
pt-up-hub.txt
pwm-review-dir
pwm-review.jAdkp0
pwu-audit
py27-patch.WUlJ
py27-review-build.log
py27review.8fJxPr
pyright-183146-8Ee5FlqQgb3P
pyright-3630728-Z6iO6CYbv1u8
pyright-3631500-k4kIEurGoPb2
pyright-3634612-QZ0POWsXWU57
pyright-3634845-21xs0oxtqLbT
pyright-3635003-1MRZAWdcwTpl
pyright-3635183-kknBnFVKbkVA
pyright-3635258-rEWSijvKOgEl
pyright-3635459-4Egpv17peZLz
pyright-3635966-s8AXsWy5ikx1
pyright-3636614-ebvY9bLgumAO
pyright-4111269-uHg37XKuEjg5
pyright-4164801-9a4yi2Nj29dm
pyright-812997-coNerAlnB1xB
pytest-of-at
python-languageserver-cancellation
python27-9ee8-review-build.log
python27-hashlib-review-dir
python27-hashlib-review.ufgSd3
qeayUX7CATk-N0N9gTWEU
qput-followup-commit-msg.txt
qput-reviews-9187892
qput_entry.diff
qqqpBfEfALtCOqfTIwoyH
r-g-b-review-2ce7573.9dUIRb
r-g-b-review-chrome.2sS4if
r.out
r.test.ts
r.ts
rPB_A3S1E9FezXjE6gdvc
r_base
r_g_b-review-a7d01cc-Huh2Da
r_g_b-review-after-3ae879a
r_g_b-review-before-3ae879a
r_g_b_final.md
r_g_b_final2.md
r_g_b_final3.md
r_g_b_msg.txt
r_g_b_msg2.txt
r_g_b_msg3.txt
r_g_b_msg4.txt
r_g_b_msg5.txt
r_g_b_orig.html
r_g_b_review2_astra.txt
r_g_b_review2_fable.txt
r_g_b_review2_opus.txt
r_g_b_review2_sol.txt
r_g_b_review_astra.txt
r_g_b_review_fable.txt
r_g_b_review_opus.txt
r_g_b_review_sol.txt
r_up
race
race_build.log
race_cookie
race_pg_url
race_schema.log
race_view.log
rb
readme-check
readme-keep-audio-check.md
readme-keep-audio.diff
readme.diff
reboop-64
reboop-cargo-test.log
reboop-commit-1.txt
reboop-commit-2.txt
reboop-commit-3.txt
reboop-commit-a.txt
reboop-commit-b.txt
reboop-commit-msg-2.txt
reboop-commit-msg.txt
reboop-commit-msg2.txt
reboop-fix-msg.txt
reboop-fix-response.md
reboop-fullreview
reboop-khc
reboop-luks-compat.Y8ZO33
reboop-luks-token-check.U9ZKHQ
reboop-probe-cHgX
reboop-review-7c9225e-cargo-test.log
reboop-review-7c9225e-cryptsetup.c
reboop-review-7c9225e-utils_luks.c
reboop-review-astra.txt
reboop-review-atacmds.cpp
reboop-review-ataprint.cpp
reboop-review-c0b84a2.nB5CRU
reboop-review-clippy
reboop-review-drivedb.h
reboop-review-e046ea1-j3ViRk
reboop-review-e046ea1-test.log
reboop-review-e78f385
reboop-review-e78f385-boot-systemd.c
reboop-review-e78f385-bootspec-v260.c
reboop-review-e78f385-bootspec.c
reboop-review-e78f385-esp.zMNHIn
reboop-review-e78f385-find-esp.c
reboop-review-e78f385-systemd-stub.xml
reboop-review-fable.txt
reboop-review-jnnl_541
reboop-review-m33qkmr1
reboop-review-nvmeprint.cpp
reboop-review-opus.txt
reboop-review-os-linux.cpp
reboop-review-parent-lFESYh
reboop-review-parser
reboop-review-parser.rs
reboop-review-smartctl.cpp
reboop-review-sol.txt
reboop-reviews-7c9225e
reboop-slop-final.md
reboop-smart-vmtest.log
reboop-smart-vmtest2.log
reboop-smart-vmtest3.log
reboop-smart-vmtest4.log
reboop-smartctl-kill-msg.txt
reboop-smartctl-kill-msg2.txt
reboop-smartctl-kill-msg3.txt
reboop-smartctl-kill-reviews
reboop-smartctl-kill-slop.md
reboop-smartctl-kill-test.log
reboop-smartctl-kill-test2.log
reboop-smartctl-kill-test3.log
reboop-stop-test.log
reboop-strict-commit-msg.txt
reboop-strict-review-astra.md
reboop-strict-review-fable.md
reboop-strict-review-opus.md
reboop-strict-review-sol56.md
reboop-strict-review-sol61.md
reboop-strict-slop.md
reboop-strict-test.log
reboop-test-1.log
reboop-test.log
reboop-test2.log
reboop-verify-target
recent.json
remote-settings-startup-bundle-
removed.txt
repart-ZNjsan
repro
requests-semantic.diff
rev-1ec24bd
rev-a87d840
rev-pkgsstatic.HiDiW2
rev-sanitize
rev0a351c3
rev6b
review-67f503f-astra.log
review-67f503f-fable.log
review-67f503f-opus.log
review-67f503f-sol.log
review-6b2709d
review-792bcd9a
review-a16-diff.txt
review-a16-drain.py
review-astra.log
review-astra.md
review-astra.txt
review-fable.log
review-fable.md
review-fable.txt
review-ff7e2d5.mjs
review-march.w6XQ
review-march2.QlGs
review-opus.log
review-opus.md
review-opus.txt
review-pkgsstatic.Z5Vg
review-py27-hash.uptPOd
review-sim-origsubs
review-sol.log
review-sol.md
review-sol.txt
review-sol56.txt
review-sol61.txt
review-squash.aPMR
review-syncthing.c87r
review2-astra.md
review2-astra.txt
review2-fable.md
review2-fable.txt
review2-opus.md
review2-opus.txt
review2-sol.md
review2-sol.txt
review2_astra.txt
review2_fable.txt
review2_opus.txt
review2_sol.txt
review3-astra.md
review3-astra.txt
review3-fable.md
review3-fable.txt
review3-opus.md
review3-opus.txt
review3-sol.md
review3-sol.txt
review4-astra.txt
review4-fable.txt
review4-opus.txt
review4-sol.txt
review5-astra.txt
review5-fable.txt
review5-opus.txt
review5-sol.txt
review6-astra.txt
review6-fable.txt
review6-opus.txt
review6-sol.txt
review7-astra.txt
review7-fable.txt
review7-opus.txt
review7-sol.txt
review8-astra.txt
review8-fable.txt
review8-opus.txt
review8-sol.txt
review_71f2ea8_astra.log
review_71f2ea8_fable.log
review_71f2ea8_opus.log
review_71f2ea8_sol.log
review_7ab2dc8_claude_fable.log
review_7ab2dc8_claude_opus.log
review_7ab2dc8_codex_astra.log
review_7ab2dc8_codex_sol.log
review_astra.txt
review_claude_fable.log
review_claude_opus.log
review_codex_astra.log
review_codex_sol.log
review_fable.txt
review_opus.txt
review_sol.txt
reviews
reviews-azurite.8AXZ
reviews-b2c15ee
reviews-duckdb.nsT9
reviews-py27.IamI
reviews.md
reviews.txt
reviews2.txt
reviews3.txt
reviews4.txt
reviews5.txt
reviews6.txt
reviews7.txt
reviews8.txt
rfr-readme
rgb-a
rgb-all.patch
rgb-astra-last.md
rgb-astra-log.txt
rgb-astra-prompt.txt
rgb-astra.diff
rgb-b
rgb-chrome-17BjDR
rgb-chrome-2BrZgZ
rgb-chrome-5aQ38U
rgb-chrome-6WYASD
rgb-chrome-7y747g
rgb-chrome-8QPQ16
rgb-chrome-8UWCNP
rgb-chrome-8UcsLZ
rgb-chrome-B7CuHu
rgb-chrome-BkajG6
rgb-chrome-E44xpb
rgb-chrome-EjbJmH
rgb-chrome-F6ZdlV
rgb-chrome-Jl5gto
rgb-chrome-KQT97n
rgb-chrome-LQ9srP
rgb-chrome-OZBo3Q
rgb-chrome-OZPZV7
rgb-chrome-OnffqT
rgb-chrome-RNRYEG
rgb-chrome-RXmseU
rgb-chrome-SbCSJc
rgb-chrome-TAwdzl
rgb-chrome-X9DaV7
rgb-chrome-XiH2CZ
rgb-chrome-ZwWTMr
rgb-chrome-cr4VMk
rgb-chrome-fy0hxM
rgb-chrome-gDGchQ
rgb-chrome-jdBZln
rgb-chrome-koh1LE
rgb-chrome-mGbeIu
rgb-chrome-mJk39p
rgb-chrome-mvPIwR
rgb-chrome-nXlz3r
rgb-chrome-nYJJVU
rgb-chrome-p3zlfy
rgb-chrome-qGniL2
rgb-chrome-rZLxyw
rgb-chrome-xBcdpS
rgb-chrome-yPwdZj
rgb-chrome-z8W7bV
rgb-click.png
rgb-cmp.png
rgb-commit
rgb-commit-msg.txt
rgb-commit-msg2.txt
rgb-css.patch
rgb-dev.log
rgb-final.md
rgb-final2.md
rgb-first-slop.txt
rgb-full.png
rgb-full2.png
rgb-grid.png
rgb-hunk-notes.patch
rgb-hunk1.patch
rgb-ideas
rgb-kernel-wip.ts
rgb-m1.txt
rgb-m2.txt
rgb-m3.txt
rgb-measure.html
rgb-measure2.html
rgb-msg-A.txt
rgb-msg-B.txt
rgb-msg-C.txt
rgb-msg-D.txt
rgb-msg-E1.txt
rgb-msg-E2.txt
rgb-msg-E3.txt
rgb-msg-F1.txt
rgb-msg-F2.txt
rgb-msg-F3.txt
rgb-msg1.txt
rgb-msg2.txt
rgb-msg3.txt
rgb-msg4.txt
rgb-msg5.txt
rgb-p1.patch
rgb-p2.patch
rgb-page-full.svelte
rgb-proto
rgb-rest.patch
rgb-rev
rgb-rev-astra.txt
rgb-rev-fable.txt
rgb-rev-opus.txt
rgb-rev-sol.txt
rgb-rev2-astra.txt
rgb-rev2-fable.txt
rgb-rev2-opus.txt
rgb-rev2-sol.txt
rgb-review
rgb-review-0ad9a37.JTyK1v
rgb-review-3ae879a-Bvy4KZ
rgb-review-4cb45ef-snapshots
rgb-review-a09d605
rgb-review-a09d605-150-a
rgb-review-a09d605-150-b
rgb-review-a09d605-full
rgb-review-a09d605-full-repeat
rgb-review-a09d605-snap
rgb-review-a09d605-snap-repeat
rgb-review-actions.mjs
rgb-review-after-9831
rgb-review-astra.txt
rgb-review-before-9831
rgb-review-browser.mjs
rgb-review-cdp-9451
rgb-review-cdp.mjs
rgb-review-chrome
rgb-review-chrome-V6xS2K
rgb-review-chrome-Z9p9tf
rgb-review-chrome-xBaX87
rgb-review-chrome.Yi4Lzq
rgb-review-chrome.gz4ovU
rgb-review-chrome.hgfuTB
rgb-review-chrome.log
rgb-review-chrome.mood9p
rgb-review-chrome.qtZH5E
rgb-review-context
rgb-review-debug.mjs
rgb-review-fable.txt
rgb-review-flows.mjs
rgb-review-install.P7vMbV
rgb-review-install.PhwPYW
rgb-review-morph.mjs
rgb-review-opus.txt
rgb-review-same.mjs
rgb-review-snaps-4cb45ef
rgb-review-snapshot
rgb-review-sol.txt
rgb-review.mjs
rgb-review.pe28mn
rgb-review2-astra.txt
rgb-review2-fable.txt
rgb-review2-opus.txt
rgb-review2-sol.txt
rgb-reviews
rgb-reviews.txt
rgb-reviews2
rgb-reviews2.txt
rgb-slop.md
rgb-slop2.md
rgb-slop3.md
rgb-snap
rgb-snap-a
rgb-snap-b
rgb-snap-c
rgb-snap-d
rgb-snap-e
rgb-snap-f
rgb-snap-g
rgb-snap-h
rgb-snap-i
rgb-snap-j
rgb-snap-k
rgb-snap-l
rgb-snap-m
rgb-snap-n
rgb-staged.patch
rgb-test
rgb-tools
rgb-turns-head.txt
rgb-vite.log
rgb-words
rgb.html
rgb.pid
rgb186
rgb_after.png
rgb_after_crop.png
rgb_before.png
rgb_body.txt
rgb_c1
rgb_c2
rgb_cdp.mjs
rgb_cdp_last.png
rgb_chrome
rgb_cmp.py
rgb_commit_fix.sh
rgb_comp
rgb_count
rgb_dev.log
rgb_fix.png
rgb_fix_crop.png
rgb_head_vite
rgb_ideas
rgb_k_comp
rgb_k_new
rgb_k_old
rgb_msg.txt
rgb_new
rgb_new.log
rgb_new2
rgb_new_snap
rgb_old
rgb_old.log
rgb_old4
rgb_old_new
rgb_old_oldharness
rgb_old_snap
rgb_preview.log
rgb_preview_old.log
rgb_probe.test.ts
rgb_prompt.md
rgb_rev
rgb_review_a
rgb_review_astra.txt
rgb_review_checks.log
rgb_review_chrome
rgb_review_dist
rgb_review_fable.txt
rgb_review_opus.txt
rgb_review_sol.txt
rgb_reviews.md
rgb_shot
rgb_snap_new
rgb_snap_old
rgb_t1
rgb_t2
rgb_t3
rgb_t4
rgb_view.png
rgb_view_section.png
rgb_vite.log
rgb_vite.pid
rgb_wt_vite.log
rgbm
rgbreview
ring.png
ring2.png
row.png
row0.png
row1.png
row2.png
row3.png
rows.png
rt_16.png
rt_32.png
rt_8.png
ruff-0.17-result
ruff-097-build.il2lGF.log
ruff-cargo-build.done
ruff-cargo-build.log
ruff-full-build.done
ruff-full-build.log
ruff-review-1e285bf
ruff-review-build-1e285bf.log
ruff-review.RI4egW
ruff-review.wsts
ruff-src-build.done
ruff-src-build.log
ruff-td.MHoE
ruff01514-LPH3zC
ruff017-kRVg0O
ruffcons-kElPdS
ruffmaster-yB4won
ruffprime-uCKPgY
run1.mjs
run10.mjs
run11.mjs
run12.mjs
run13.mjs
run14.mjs
run15.mjs
run16.mjs
run17.mjs
run18.mjs
run19.mjs
run2.mjs
run20.mjs
run21.mjs
run22.mjs
run23.mjs
run24.mjs
run25.mjs
run26.mjs
run27.mjs
run28.mjs
run29.mjs
run3.mjs
run30.mjs
run31.mjs
run32.mjs
run33.mjs
run4.mjs
run5.mjs
run6.mjs
run7.mjs
run8.mjs
run9.mjs
rust-analyzer11bdc9-0
rust-analyzer11bdc9-1
rust-s3-prime
rustix_test_can_compile
rv
rv-cs
rv-dlerr
rv-e78f385
rv-luks
rv2d9e
rv_shim.c
rv_shim.so
rv_t.txt
s09-scratch
s09-verify.laY4
s09-verify2.lXID
s09-verify3.5KQZ
s118
s186
sc-msg.txt
scf157.cpp
scoped_dir0lnbWv
scoped_dir1PRpoW
scoped_dir53o7NE
scoped_dir5s4hSH
scoped_dir9NMlG4
scoped_dirBaDkut
scoped_dirBh1jCU
scoped_dirELNqI2
scoped_dirEnmxvH
scoped_dirHE1Nq4
scoped_dirIOgqKz
scoped_dirIahKLs
scoped_dirK94S0I
scoped_dirMWeY1S
scoped_dirN56b6u
scoped_dirNMNmIU
scoped_dirNTjkAW
scoped_dirNcjnUX
scoped_dirOvF4CG
scoped_dirREsy9H
scoped_dirRPVyDo
scoped_dirRmqB5U
scoped_dirSKZhHa
scoped_dirVk3qEU
scoped_dirY0uMp7
scoped_dirZiuxbc
scoped_diraHczNg
scoped_dirbHGodr
scoped_dirbRTHZH
scoped_dirc0Hgry
scoped_dirc8hOjT
scoped_dirg0t6WS
scoped_dirgP1fTg
scoped_dirgV7X9O
scoped_dirhJWDcl
scoped_dirhveJlH
scoped_dirjBYopK
scoped_dirlHuqCv
scoped_diroOaHOt
scoped_dirpAjK2s
scoped_dirpIEsfk
scoped_dirpNIRrk
scoped_dirq2T38A
scoped_dirqsoI6c
scoped_dirtQLp2K
scoped_dirumDsRG
scoped_dirxoFPp0
scrub-6.19.1.c
scrub.c
sdboot
se.txt
sedtest.py
sedtest2.py
seed-out.json
selected-dark.png
selected-light.png
selected.png
semver_order.txt
sf-build-ext.log
sf-commit
sf-e2e-compare.txt
sf-headlib
sf-lazy
sf-newlib
sf-ref
sf-reviews
sf-size
sfcore-mo
sfcore-tests-prime.txt
sfmo-exp
sfmo-site
shot.png
si-amend.txt
si-msg.txt
si-msg2.txt
sim.orig.frag
sim.texelfetch.frag
single-file-core-review.iXcFFV
singlefile-browser-review
singlefile-core-review
singlefile-review
singlefile-review-chrome-new
singlefile-review-chrome-new2
singlefile-review-chrome-new3
singlefile-review.diff
slop-2a.md
slop-2b.md
slop-c10.md
slop-c11.md
slop-c3.md
slop-c4a.md
slop-c4b.md
slop-c5.md
slop-c6.md
slop-c7.md
slop-c8.md
slop-c9.md
slop-e2e.md
slop-final.txt
slop-keys.txt
slop.txt
smart-commit-a67ee4c-review.FAzLoO
smart-commit-msg.txt
smart-fix-msg.txt
smart.rs
smartmontools-review-4103455
smartmontools-src
smartmontools-src.6ntq
smartmontools-tar
smrNkjf25Cp93R3ousM-Z
smtsrc-review
snap
snap-head
snap-new
snap-newA
snap-newAB
snap-newABCDE
snap-newAC
snap-newAD
snap-newAE
snap-newAg
snap-newB
snap-newC
snap-newD
snap-newE
snap-old
snap-old-150
snap-old-152
snap-oldG
snap.mjs
snap2.py
snap_after
snapshot.py
snapshot_log.py
snh155.cc
so.txt
soCQ8xov7K6S4YHFbiQoO
sophon-6b2709d-review-check.log
sophon-6b2709d-review-lint.log
sophon-6b2709d-review-test.log
sophon-dep-review.SyKx1L
sophon-dependency-review-path
sophon-dependency-review.c5GIRj
sophon-favicon-review-4neq8lrz
sophon-favicon-review-fricz7da
sophon-favicon-review-path
sophon-page
sophon-review-6b2709d-build-env.log
sophon-review-6b2709d-build.log
sophon-review-6b2709d-check.log
sophon-review-6b2709d-lint.log
sophon-review-6b2709d-test.log
sophon-review-deps.5b4q5o
sophon-review-edf185e-logs
sophon-verify
sophon_logout_commit.txt
sqtBvelguDNUGcdvBgrJS
sr_test.py
ssh.rs.strict
ssh_keys_1181574107.txt
ssh_keys_2512808258.txt
ssh_keys_2515022402.txt
ssh_keys_2624256632.txt
ssh_keys_2737579890.txt
ssh_keys_2943691752.txt
ssh_keys_3028417844.txt
ssh_keys_3386825462.txt
ssh_keys_3631574614.txt
ssl-3.11.17.py
ssl-3.12.14.py
ssl-3.12.15.py
ssl-3.13.16.py
st_head.tsx
st_new.tsx
st_targets.txt
stall-verify-dir
stall-verify.T7sb
stall.py
stc-review.HZuw4Q
stc-reviews.A7YL
stc-switchtest.log
stc-wt2.2q2F
surrealist-bun-review.QqXZn5
svc.mjs
svrepro
symfony-cache
syncthing-review-3ed1203b-compare.json
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-beesd@root.service-PzStB0
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-beszel-agent.service-toI7os
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-chronyd.service-VIafmj
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-dbus-broker.service-Ig1DVS
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-irqbalance.service-xc4MkZ
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-nats.service-wO2j2O
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-nscd.service-pkCgm9
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-polkit.service-2XGt0w
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-postgresql.service-ouy9gU
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-prometheus-node-exporter.service-DrB8wi
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-questdb.service-OGD1m1
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-syncthing.service-nf7fDm
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-systemd-logind.service-LcL1Vb
systemd-private-a0e9af8afce04626b8f8a77c04ef715f-upower.service-BrOi9F
systemd-src
t.svelte
t14jkEPpaDPh4UKns9L54
tIvjf6gNOjgUvejPc4jvT
t_march.c
t_mcpu-b7e03d
t_mcpu-c11c3c
t_mcpu.c
tagscript.vV83
tb_base.mjs
tb_up.mjs
tc157.cpp
td-5.2.17.py
td-6.0.8.py
test.log
test_patch.py
tgn_6fGkyYPCtoqAjuDpp
three-new
time_loop.sh
tls-fingerprint-lvjklgln
tm114.cpp
tm157.cpp
tmp-1qb.xpi
tmp-2ur.xpi
tmp-4nr.xpi
tmp-511.xpi
tmp-8oy.xpi
tmp-8ur.xpi
tmp-9bn.xpi
tmp-d1y.xpi
tmp-g6a.xpi
tmp-ic8.xpi
tmp-ir7.xpi
tmp-l26.xpi
tmp-ntz.xpi
tmp-tlo.xpi
tmp-vo6.xpi
tmp-xdp.xpi
tmp-ygb.xpi
tmp.0KO2gI92UU
tmp.0OjKFP7rzc
tmp.13byBiwXXS
tmp.2POXgd12dK
tmp.2YeAMtdWS8
tmp.2bsAmxYRqp
tmp.2fH6Go8V30
tmp.2fITpDwN7K
tmp.2vebrGhUDL
tmp.33PuEzQmxv
tmp.3XmphS7jqp
tmp.3ydPtJOd50
tmp.463bkaPc3T
tmp.47ehKDHQvk
tmp.4LD4UalD2T
tmp.4YROCefUHu
tmp.4hyDHlq2wa
tmp.4zaLTadBYR
tmp.5WmCF9Zd6U
tmp.63QCkm51DO
tmp.6RZynracbp
tmp.6cvpKVD9Bx
tmp.6hXVfXwxSg
tmp.7egrESO85g
tmp.7sHafxiHib
tmp.8IXTD1kwG2
tmp.8iyf0Hs49g
tmp.93fxixWIYv
tmp.ATRSEjsaR8
tmp.AcLG9ZiG8D
tmp.BKDWrkdoXj
tmp.BrCoiLpRTU
tmp.CHgI42qCbQ
tmp.Czryea19Sd
tmp.E5lz0CpPdy
tmp.EMYQ3q1jQL
tmp.F76ERg4DWL
tmp.FrRakz4rsy
tmp.G5wsb6sKCH
tmp.GwMSdCnzU2
tmp.I4ECT8czRu
tmp.IIbWN1n67g
tmp.Imxvytp4gd
tmp.JKCpLXxIzE
tmp.JL456AHruH
tmp.JWhtmsJWKi
tmp.KBLXHotffl
tmp.KDGIA9xMzN
tmp.KUD53bdxAp
tmp.KuXLRGHEVK
tmp.KxhLqZZHyZ
tmp.L0ZPStrFhd
tmp.LHNMmpeWBQ
tmp.LHRMBQ7qHo
tmp.LbsBjJ6zot
tmp.NmSDT9rbfe
tmp.NxN4sw4ijx
tmp.P42FDWWs99
tmp.PBKIX6Cj4S
tmp.Pd8sTpLJCg
tmp.PheFOEz74g
tmp.Py0iqZbRD4
tmp.QXjoZPt6ha
tmp.RCLRD3ghX2
tmp.RR2an4PuRS
tmp.RqoVClhXlm
tmp.SDxr2hzkol
tmp.SknDAGIGur
tmp.TJTic0oBLg
tmp.TOKZF3FzN0
tmp.U8SIjs1CRj
tmp.ULkK76Wn5b
tmp.UQXBSg2jDk
tmp.UvFlqsrSUO
tmp.VCt3pyQX8L
tmp.VE0ymXFCen
tmp.VJAbFAgPOS
tmp.VJaACmYJV1
tmp.VZBjoTvUzL
tmp.VgOFnkZwmp
tmp.VgakflQnGw
tmp.VqKucO1Bfl
tmp.Vzfb22ORtD
tmp.W1yv7RBIF3
tmp.WQ1W0caMYb
tmp.WQluhGiAfl
tmp.WYRPVK12ZC
tmp.Wj2NUoVQvS
tmp.WmkcoU2hvS
tmp.WqDJ8e5WrN
tmp.X1dFYjaFsQ
tmp.XAZ0VHueTj
tmp.XEzK9IMdG6
tmp.Xe09Z9fq3W
tmp.XnCuH8tJMU
tmp.YepKTKbCp1
tmp.Z0s8AarpaX
tmp.ZJHffHoghj
tmp.a2hK5AAH6R
tmp.a8BlKfTlgI
tmp.bS7ytBhOes
tmp.cb6g3rbi0R
tmp.dHGkpmpxxf
tmp.dNo13yT5f9
tmp.dblZmEa6f3
tmp.ddAJzdMyO7
tmp.eb7MqVhJOw
tmp.fAgJ4jmlwz
tmp.fHo5hYksGl
tmp.fLUIlPsBow
tmp.fegKUaFMiJ
tmp.fq5D1BDpcg
tmp.fqoj1KM7oN
tmp.gHNpHww7wr
tmp.gaJINRFLwU
tmp.h3blrD66bh
tmp.iCNkerLxwj
tmp.ihhLCMD0Nw
tmp.iwzgvsDwwZ
tmp.j0Hd4ktm7L
tmp.j3AGQegmSb
tmp.j9qOFWvrAI
tmp.jkIUjA8GHD
tmp.jwCVvbKzhg
tmp.kig6DHqIMr
tmp.l0IwFIy4mL
tmp.lBITcOKZuq
tmp.lRGgV7otKe
tmp.lUwhAbwQo3
tmp.mFSunYrpFg
tmp.mHgDeZOztF
tmp.mQBGjHl9PA
tmp.mShGeIwl9v
tmp.nbIPtrH2yw
tmp.o72Pd6jLVP
tmp.oSirXm5sZJ
tmp.onWsxHdqu7
tmp.pr6TfbVlkt
tmp.prC7A7Do8E
tmp.pwP4jRQXpk
tmp.q9GehKRFps
tmp.qdh5gWtdJZ
tmp.qp6hMVcsOG
tmp.sJRmUZ0i0l
tmp.sKNJFRPiuy
tmp.sTHw1TDdAG
tmp.tAFQ94xSxx
tmp.tE71Bw7iVZ
tmp.tJD5A0Cybb
tmp.tf99hWS6g1
tmp.tg5YFEVGNo
tmp.trLEh0frEX
tmp.vDT07LLFJ1
tmp.vR6hV1EjZi
tmp.vmxl87aIBk
tmp.vurjdhCHJm
tmp.w2IhdA3zk5
tmp.wBdFFyejKN
tmp.wK3BxOtjnd
tmp.xExKwPr7ar
tmp.xGqp4dFcXC
tmp.xhNJ1aTKYJ
tmp.xpb4LFx1DY
tmp.xxPJJwN9BL
tmp.yCBFPxkfJa
tmp.yctZmEuYOR
tmp.zYEYjHAkfh
tmp.zi13whXwgb
tmp0_l_kxi0
tmp0b6wnln7
tmp0jl4sp9r
tmp0ka9pjyt
tmp0wtpdnrv.cookies
tmp2ilxv_wz
tmp2r8hctr_.cookies
tmp3a_v78a9
tmp4_pokq5h
tmp4amr6acy
tmp4e_npfkp.cookies
tmp4kx95nmr.cookies
tmp5exa98af
tmp5prm22du.cookies
tmp62r5k61w.cookies
tmp6a0hkczp
tmp6gh1y2lu
tmp6rm6dext
tmp759vmrqa.cookies
tmp8833xdeg.cookies
tmp89iet75e
tmp8e5nbnhn
tmp8gjd34n0
tmp97mbh3s3
tmp9a61n6hx
tmp9noiyuxq
tmp9pb1texw.cookies
tmp9z81wu2a
tmp_4_u889_
tmp_8s6t1ex
tmp_fs43w1v
tmpa8fqhz54.cookies
tmpaddon
tmpaddon-1
tmpavyge_h2.cookies
tmpawncqgl4
tmpax12y1bz.cookies
tmpax_w3n92
tmpbsfajj43
tmpcgwgeepy.cookies
tmpcqubfoz1
tmpcqwfzt9v.cookies
tmpd2ppbfjl
tmpdd05kklk
tmpdg11r_jq
tmpef_ujvwk
tmpenknkkn1
tmpeppzxpia.cookies
tmpf8ara7is
tmpfjnm212y.cookies
tmpfve85173
tmpgazzn3q8.cookies
tmpgi79orco
tmpgjuytyb0
tmpgurkj0t0
tmph1w5njll
tmphaoxft46
tmphz92sbd4
tmpim4dvwsr.cookies
tmpje3dul18.cookies
tmpjws4lax2.cookies
tmpkpwv039y.cookies
tmpkt4_uyuk
tmpl0h1m80w
tmpl4_engct
tmplpodoaj4
tmpm0x7uswr
tmpm7d3bsu9
tmpmgjyukgu
tmpmnk048os
tmpmohn9hbp
tmpmulz_kpk.cookies
tmpn9sqdwy4
tmpndvy0o4m
tmpnxjle1u4.cookies
tmpoo23tiw8
tmpozst2f1p
tmpp4on3536.cookies
tmppb2v9qvc
tmppm8eiqmr
tmppnw8_ia3
tmpprmu7ic2.cookies
tmpq24oydgl.cookies
tmpqooz8dh4.cookies
tmpr8uqsyat
tmprbcyhoc9
tmprcukcoj7.cookies
tmprf6y7ntu
tmps86a04bv.cookies
tmpsnabkztg
tmpt3aeu2lx.cookies
tmpt9pp8ury.cookies
tmpub4gww5m
tmpuzhfaqzn.cookies
tmpvf3x1xfd.cookies
tmpvfxmpe7_
tmpvuaabkpw
tmpw2ko3fr6
tmpwlryu77s.cookies
tmpwpej6fds.cookies
tmpwwje6o14.cookies
tmpx10lpnol
tmpx_xq90oq.cookies
tmpxlp4f81v
tmpxp0qunmd.cookies
tmpy7y0iu1z
tmpzbns4te9
tmpzcoi7559.cookies
tmpzf0w91pj
tmux-1000
tmux-37b-37c.diff
tmux-build-review.log
tmux-review.8wz5
tools.png
top.png
tsc-followup.txt
tsc-r5.txt
tsc-r6.txt
tsc-restore.txt
tsc-restore2.txt
tsc-restore3.txt
tsc-restore4.txt
tsc-review.txt
tsc-with-change.txt
tsx-1000
tvsamsung-commit
tvsamsung-review-20261010.en-orig.vtt
typed.png
ui.png
ui_edit.py
unused.txt
uv-3d2e490371c92c32.lock
uv-4ac0c56536961c29.lock
uv-512c80c709577fab.lock
uv-5b95b912dc8a7565.lock
uv-65b8670309faaad9.lock
uv-6987f657b2c86045.lock
uv-69969d6417d6811a.lock
uv-920465d92eba78c2.lock
uv-9968919f9be4eec9.lock
uv-a715b6cec78ae5bd.lock
uv-aa4e8774cd1fb3d5.lock
uv-bc74c977727d17cf.lock
uv-c154013de7ef64a7.lock
uv-c529aa4d5e6d3b64.lock
uv-ce8369671b4aea6f.lock
uv-f16744868a368f0c.lock
uv-setuptools-0d03e49d560d15af.lock
uv-setuptools-159cb8934e6e64d2.lock
uv-setuptools-270e211b9e6dd24c.lock
uv-setuptools-464a7192e2e6d597.lock
uv-setuptools-4e9d7e002c7eca4b.lock
uv-setuptools-66d55893acc3acb8.lock
uv-setuptools-6a5027185d23625d.lock
uv-setuptools-7b769982305cb41f.lock
uv-setuptools-7ce61f9e914c36f4.lock
uv-setuptools-8d42931c51bbd097.lock
uv-setuptools-8f1053576329f92d.lock
uv-setuptools-9b40141128551dd0.lock
uv-setuptools-9d386a5c4f9d4e53.lock
uv-setuptools-c3b9e10dcdb0da38.lock
uv-setuptools-d0571ad12ca85f41.lock
uv-setuptools-dfbd01eb9532cd46.lock
uv-setuptools-e4c995e720cb40a8.lock
uv-setuptools-e65dedac47583788.lock
uv-setuptools-e98094747d8c190d.lock
v4l-src.YEOM
v8-compile-cache-1000
v8repo
v8src_dl
v8wt_v114
v8wt_v155
vb-review-base
vb-review-full.diff
vb-review-probe
vb_hls.py
vb_scenarios.py
vendor-bump
vendor-h2
verify-deflate.djjI
view.png
view_build.log
view_lines.patch
view_lines_fix.patch
view_repro
vite.log
vls114.cc
vls155.cc
vluc.json
vluu.json
vscode-typescript1000
vvnqUzuZnpFB1WvgWBCkd
wch155.cc
wci114.cc
wci155.cc
wdiff.5V2WcE
wdiff.QJhrds
websocat.err
websocat2.err
ws114.cc
ws114.cpp
ws155.cc
ws157.cpp
wsc114.cpp
wsc157.cpp
wscc157.cpp
wscount.py
wscp157.cpp
wt-azurite-old.cu2o
wt-py27.fqYC
x5JJQNMdMstnk9AaWGDSs
yEkPas-VDwdUiZj8LJc0t
yO8lHEDD2-58OnF5lsyJ_
yauzl
yib-codex-review-prompt.txt
yib-commit.sh
yib-msg.sh
yib-msg1.txt
yib-msg2.txt
yib-prompt.txt
yib-region.rs
yib-review-claude-fable-commits.txt
yib-review-claude-opus-commits.txt
yib-review-codex-astra-commits.txt
yib-review-codex-astra-full.txt
yib-review-codex-sol-commits.txt
yib-review-codex-sol-full.txt
yib-review-target
yib-review2-claude-fable.txt
yib-review2-claude-opus.txt
yib-review2-codex-astra.txt
yib-review2-codex-sol.txt
yib-review3-claude-fable.txt
yib-review3-claude-opus.txt
yib-reword-editor.sh
yib-test.out
yt-dlp-before-claude-kun1ca0m
yt-dlp-commit
yt-dlp-main.diff
yt-dlp-origsubs-review-tests.log
yt-dlp-review-3-focused-tests.log
yt-dlp-review-7-focused.log
yt-dlp-review-7-tests.log
yt-dlp-review-OyDyOweu-PA.html
yt-dlp-review-SZJvDhaSDnc.html
yt-dlp-review-VuSU7PcEKpU.html
yt-dlp-review-base.qVTiEg
yt-dlp-review-bpctr-page.html
yt-dlp-review-cookies3
yt-dlp-review-deps
yt-dlp-review-keep-audio
yt-dlp-review-keep-audio.pids
yt-dlp-review-krfcq5pF8u8.html
yt-dlp-review-nGC3D_FkCmg.html
yt-dlp-review-outputs
yt-dlp-review-tvsamsung-out
yt-dlp-review-uv-cache
yt-dlp-review-warning-stream.png
yt-dlp-sanitize
yt-dlp-sanitize-commitmsg.txt
yt-dlp-sanitize-commitmsg2.txt
yt-dlp-sanitize-reviews
yt-dlp-vendor-bump
yt-dlp-vendor-review-tests.log
yt-dlp-vendor-review.diff
yt_kevlar.js
ytgist
ytreview_dlerr.py
ytreview_referer.py
ytsel
zero-neg.png
zero-neg2.png
zero.png
zero2_edit.py
zero3_edit.py
zero_edit.py
@eslint
eslint
happy-dom
PASS sfz-harness/adopted-stylesheets-hook.js (25 checks)
PASS sfz-harness/document-open-hook.js (22 checks)
PASS sfz-harness/font-face-hook.js (23 checks)
PASS sfz-harness/intersection-observer-hook.js (26 checks)
PASS capture/content-scripts-load.js (5 checks)

5 suites, 101 checks, 7 files skipped as tools or helpers
all suites passed

exec
/run/current-system/sw/bin/zsh -lc "rg 'initUserScriptHandler|preProcessDoc\\(' -n core processors single-file*.js; sed -n '200,325p' processors/frame-tree/content/content-frame-tree.js; rg 'preProcessDoc|options.doc|\\.doc =|new DOMParser|cloneNode' core/index.js core/*.js -n; find /opt /home/at/.cache/ms-playwright -maxdepth 3 -type f -name '*chrome*' 2>/dev/null | head; command -v google-chrome; command -v chromedriver; python -c 'import selenium; print(selenium.__version__)' 2>/dev/null; rg 'hooks-frames|document_start' ../SingleFile/src -n | head -70" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
core/helper.js:148:	initUserScriptHandler,
core/helper.js:245:function initUserScriptHandler() {
core/helper.js:300:function preProcessDoc(doc, win, options) {
core/util.js:193:		preProcessDoc(doc, win, options) {
core/util.js:194:			return helper.preProcessDoc(doc, win, options);
core/index.js:196:			const docData = util.preProcessDoc(this.options.doc, this.options.win, this.options);
processors/frame-tree/content/content-frame-tree.js:35:	initUserScriptHandler
processors/frame-tree/content/content-frame-tree.js:104:	initUserScriptHandler();
processors/frame-tree/content/content-frame-tree.js:448:	const docData = helper.preProcessDoc(document, win, options);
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
				}
				windowData.resolve(windowData.frames);
			}
		}
	}
}
function processFrames(doc, options, parentWindowId, sessionId, waitForFrames) {
	const frameElements = getFrames(doc);
	processFramesAsync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames);
	if (frameElements.length) {
		processFramesSync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames);
	}
}

function processFramesAsync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames) {
	const frames = [];
	let requestTimeouts;
	if (sessions.get(sessionId)) {
		requestTimeouts = sessions.get(sessionId).requestTimeouts;
	} else {
		requestTimeouts = {};
		sessions.set(sessionId, { requestTimeouts });
	}
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		frameElement.setAttribute(helper.WIN_ID_ATTRIBUTE_NAME, windowId);
		frames.push({ windowId });
	});
	sendInitResponse({ frames, sessionId, requestedFrameId: doc.documentElement.dataset.requestedFrameId && parentWindowId });
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		try {
			sendMessage(frameElement.contentWindow, { method: INIT_REQUEST_MESSAGE, windowId, sessionId, options, scrolling: frameElement.scrolling, waitForFrames });
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
		setFrameFallback(sessionId, windowId, () => getSrcdocFrameData(frameElement, windowId, options, sessionId));
		requestTimeouts[windowId] = globalThis.setTimeout(() => sendInitResponse({ frames: [getFrameFallback(sessionId, windowId) || { windowId, processed: true }], sessionId }), TIMEOUT_INIT_REQUEST_MESSAGE);
	});
	delete doc.documentElement.dataset.requestedFrameId;
}

function processFramesSync(doc, frameElements, options, parentWindowId, sessionId, waitForFrames) {
	const frames = [];
	frameElements.forEach((frameElement, frameIndex) => {
		const windowId = parentWindowId + WINDOW_ID_SEPARATOR + frameIndex;
		let frameDoc, frameWindow;
		try {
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
core/util.js:135:			return (new DOMParser()).parseFromString(content, "text/xml");
core/util.js:138:			const doc = (new DOMParser()).parseFromString(content, "image/svg+xml");
core/util.js:140:				return (new DOMParser()).parseFromString(content, "text/html");
core/util.js:193:		preProcessDoc(doc, win, options) {
core/util.js:194:			return helper.preProcessDoc(doc, win, options);
core/helper.js:150:	preProcessDoc,
core/helper.js:300:function preProcessDoc(doc, win, options) {
core/helper.js:1487:	const doc = (new DOMParser()).parseFromString(content, "text/html");
core/index.js:178:		const rootDocDefined = root && options.doc;
core/index.js:181:		this.options.url = this.options.url || (rootDocDefined && this.options.doc.documentURI);
core/index.js:184:		this.options.baseURI = rootDocDefined && (testValidURL(this.options.doc.baseURI) ? this.options.doc.baseURI : this.options.url);
core/index.js:196:			const docData = util.preProcessDoc(this.options.doc, this.options.win, this.options);
core/index.js:217:		this.options.content = this.options.content || (rootDocDefined ? util.serialize(this.options.doc) : null);
core/index.js:219:			util.removeNestingMarkers(this.options.doc);
core/index.js:235:		if (this.root && this.options.doc) {
core/index.js:236:			util.postProcessDoc(this.options.doc, this.markedElements, this.invalidElements);
core/index.js:267:		this.options.doc = null;
core/index.js:524:		this.doc = util.parseDocContent(pageContent, this.baseURI);
core/index.js:1050:					originalElement.childNodes.forEach(childNode => placeHolderElement.appendChild(childNode.cloneNode(true)));
core/index.js:1335:						this.options.doc.body.appendChild(temporaryVideoElement);
core/index.js:1590:										const splitSlotElement = slotElement.cloneNode(false);
core/index.js:178:		const rootDocDefined = root && options.doc;
core/index.js:181:		this.options.url = this.options.url || (rootDocDefined && this.options.doc.documentURI);
core/index.js:184:		this.options.baseURI = rootDocDefined && (testValidURL(this.options.doc.baseURI) ? this.options.doc.baseURI : this.options.url);
core/index.js:196:			const docData = util.preProcessDoc(this.options.doc, this.options.win, this.options);
core/index.js:217:		this.options.content = this.options.content || (rootDocDefined ? util.serialize(this.options.doc) : null);
core/index.js:219:			util.removeNestingMarkers(this.options.doc);
core/index.js:235:		if (this.root && this.options.doc) {
core/index.js:236:			util.postProcessDoc(this.options.doc, this.markedElements, this.invalidElements);
core/index.js:267:		this.options.doc = null;
core/index.js:524:		this.doc = util.parseDocContent(pageContent, this.baseURI);
core/index.js:1050:					originalElement.childNodes.forEach(childNode => placeHolderElement.appendChild(childNode.cloneNode(true)));
core/index.js:1335:						this.options.doc.body.appendChild(temporaryVideoElement);
core/index.js:1590:										const splitSlotElement = slotElement.cloneNode(false);
/run/current-system/sw/bin/google-chrome
../SingleFile/src/lib/single-file/core/bg/scripts.js:50:			await browser.tabs.executeScript(tabId, { code: frameScript, allFrames: true, matchAboutBlank: true, runAt: "document_start" });
../SingleFile/src/lib/single-file/core/bg/scripts.js:65:			await browser.tabs.executeScript(tabId, { code: "document.documentElement.dataset.requestedFrameId = true", frameId: options.frameId, matchAboutBlank: true, runAt: "document_start" });

exec
/run/current-system/sw/bin/zsh -lc "rg 'single-file-hooks-frames|hooksFramesWeb|hooksFrames|content-hooks-frames-web|MAIN|world|cloneInto' ../SingleFile --glob '"'!src/lib/**'"' -n | head -100; sed -n '32,94p' ../SingleFile/src/lib/single-file/core/bg/scripts.js; cat test/sfz-harness/README.md | head -50; python -c 'import websocket; print(\"websocket available\")'; node -v; google-chrome --version; deno run --allow-read --allow-run test/run.js > /tmp/codex-review-b910-tests.log 2>&1; tail -7 /tmp/codex-review-b910-tests.log" in /home/at/code/chrome/single-file-core
 succeeded in 19181ms:
../SingleFile/rollup.config.js:10:	["single-file-core/single-file-hooks-frames.js", "single-file-hooks-frames.js", "iife"],
../SingleFile/manifest.json:35:				"lib/single-file-hooks-frames.js"
../SingleFile/manifest.json:40:			"world": "MAIN"
../SingleFile/LICENSE:475:  Each contributor grants you a non-exclusive, worldwide, royalty-free
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:3:I checked three behaviours in headless Firefox against the committed `lib/single-file-hooks-frames.js`:
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:4:- **Listeners and reopen:** extension-world listeners on `document` and `window` are erased when the page calls `document.write()` after load. The page-world hook still answers afterwards. Listeners on `document.fonts` survive the reopen.
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:19:    "summary": "requestPageData returns whatever JSON.parse gives for the page-world reply without checking Array.isArray. The JSON is now built in the page world with the page's own Array.prototype, so a page that defines Array.prototype.toJSON makes fonts/worklets a string, and insertFonts / processWorklets then throw.",
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:20:    "failure_scenario": "Prototype.js 1.6.x defines Array.prototype.toJSON. JSON.stringify([]) then yields \"\\\"[]\\\"\", which parses to the string \"[]\" (length 2). core/index.js insertFonts runs `this.options.fonts.forEach` and processWorklets runs `this.options.worklets.map`. Both steps are unconditional, so every save of such a page fails with a TypeError. Confirmed in Firefox: the parsed reply is a string. Before the patch both lists were built in the isolated world and were always arrays."
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:25:    "summary": "The page-world hook now uses the page's Array.from on a Set and on Map iterators: Array.from(observers), Array.from(observer.targetElements), Array.from(fontFaces.values()) and Array.from(worklets.values()). Pages that replace Array.from get empty arrays. The old code used spread for observers, and did the font/worklet Array.from in the isolated world.",
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:31:    "summary": "With the MutationObserver gone, a frame whose document is reopened loses its extension-world frame-tree 'message' listener. The comment says frame scripts injected at save time add it back, but auto-save (content.autosave from business.js runTask, and the unload auto-save in content-bootstrap) never injects scripts.",
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:49:    "summary": "hookDocumentOpen only sees reopens that go through this realm's wrapped methods called on this realm's document. A reopen through another realm's method, or a write() that leaves documentElement null, erases the page-world listeners and never restores them.",
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:50:    "failure_scenario": "Case 1: a parent page calls `Document.prototype.write.call(iframe.contentDocument, html)` after the iframe has loaded. The parent's wrapper sees `this != document` and skips init(), and the iframe's wrapper is never called. Case 2: an earlier MAIN-world script cached the native write. Case 3: write('') or write('<!--x-->') on a document whose root was removed, so the document is reopened but null == null. In all three, deferred-content loading, page fetch, fonts and worklets get no answer in later captures. The old observer covered every case."
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-opus-5-5.md:80:    "failure_scenario": "Three hot, page-visible DOM methods are wrapped on every page, which can be detected and has the gaps listed above (other-realm calls, cached native references). Verified in Firefox: a listener on document.fonts survives document.write() after load, and document.fonts is the same object. Moving the page-world request listeners to document.fonts would remove hookDocumentOpen and its edge cases entirely."
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:51:    "failure_scenario": "A page removes its root (`document.removeChild(document.documentElement)`) and later calls `document.write('')` or `document.write('<!DOCTYPE html>')` after parsing ended. The implicit open() erases the page-world listeners, but documentElement is null both before and after, so init() is skipped. Later captures get no fetch, fonts, worklets or deferred-content answers from the page world."
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/claude-fable-5-1.md:68:    "summary": "getFontsData()/getWorkletsData() now JSON-serialize and re-parse the whole page-world font table, including base64 binary fonts, on every preProcessDoc call. The old code returned the stored objects.",
../SingleFile/ai-code-reviews/claude.md:13:**0005 — yabson** (`src/lib/yabson/yabson.js`, the transfer path — mandatory on Chromium MV3 since the SW can't fetch content-script blob URLs, see `src/core/common/download.js`): both `serialize()` and `WriteStream.append()` were quadratic (full-result realloc per chunk; full-remaining-input clone per recursion level). Now linear via subarray views + single final assembly. Byte-identical across 15 value types and 128MB payloads; **8714ms → 479ms (18.2x) at 128MB**. This is the biggest real-world win for giant pages.
../SingleFile/ai-code-reviews/0001-html-serializer-chunked-output-and-set-lookups.patch:47:+const P_END_TAG_OMISSION_TAG_NAMES = new Set(["ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DETAILS", "DIV", "DL", "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "TABLE", "UL"]);
../SingleFile/ai-code-reviews/0001-html-serializer-chunked-output-and-set-lookups.patch:60:-	{ tagName: "P", accept: next => next && ["ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "DETAILS", "DIV", "DL", "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4", "H5", "H6", "HEADER", "HR", "MAIN", "NAV", "OL", "P", "PRE", "SECTION", "TABLE", "UL"].includes(getTagName(next)) },
../SingleFile/ai-code-reviews/audit-2026-09-04/evidence/old-patches/harness-gen.js:14:	"Hello world", "a & b", "x < y > z", "nbsp here", "  multiple   spaces \n\n\n and\tnewlines  ", "plain",
../SingleFile/src/ui/bg/ui-menus.js:53:const MENU_CREATE_DOMAIN_RULE_MESSAGE = browser.i18n.getMessage("menuCreateDomainRule");
../SingleFile/src/ui/bg/ui-menus.js:223:			const title = entry.label || MENU_CREATE_DOMAIN_RULE_MESSAGE;
../SingleFile/src/ui/bg/ui-menus.js:466:					let ruleTitle = MENU_CREATE_DOMAIN_RULE_MESSAGE;
../SingleFile/src/ui/pages/help.html:865:						<p>Check this option to create a worldwide proof of the existence of the page you want to save.
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:32: lib/single-file-hooks-frames.js                    |   2 +-
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:404:document_start, in the page world and three times in the extension's
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:405:world (hooks, frame tree, user script handler), plus three more in the
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:409:The page world now adds its listeners back after the calls that can
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:412:recorded in the page world instead of being sent one event at a time to
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:413:the extension's world, which asks for them when a capture needs them, so
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:414:that world keeps no listener a capture depends on. A binary font source
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:422: .../hooks/content/content-hooks-frames-web.js | 120 ++++++++--
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:484:diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:486:--- a/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:487:+++ b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:667: .../hooks/content/content-hooks-frames-web.js | 106 ++++----
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:672:diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:674:--- a/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:675:+++ b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:844:+// When deferred content is loaded, the page-world hook calls every IntersectionObserver of the page
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:861:+const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1386:	input: ["single-file-core/single-file-hooks-frames.js"],
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1388:		file: "lib/single-file-hooks-frames.js",
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1658:+// the fonts and the worklets are recorded in the page world, which is asked for them only when a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1659:+// capture needs them, so nothing in this world has to listen to the page before
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1698:+// to document.open() removes were added back. The extension's world no longer keeps any listener a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1699:+// capture depends on before the capture: the fonts and the worklets are recorded in the page world,
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1799:patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch:25:diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1813:patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch:87:diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1877:				"lib/single-file-hooks-frames.js"
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:1882:			"world": "MAIN"
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2086:+// The page-world hook answers the extension through listeners on the document, and opening a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2097:+const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2571:+// The faces used to be sent one event at a time to the extension's world, which recorded them in a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2573:+// page world now keeps them, and the extension's world asks for them when a capture needs them, so
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2580: const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2742:/run/current-system/sw/bin/zsh -lc "git log --oneline -4; head -c 400 lib/single-file-hooks-frames.js; printf '\\n'; command -v deno; command -v nix; ls /tmp | head -30" in /home/at/code/chrome/SingleFile
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:2783:/run/current-system/sw/bin/zsh -lc "git -C /tmp/singlefile-core-review apply --check /home/at/code/chrome/SingleFile/patches/single-file-core/0001*; rg -n 'initUserScriptHandler|onInitUserScript|initDoc|waitForUserScript' /tmp/singlefile-core-review/core/helper.js; sed -n '235,320p' /tmp/singlefile-core-review/core/helper.js; sed -n '25,120p' /tmp/singlefile-core-review/processors/hooks/content/content-hooks-frames-web.js; sed -n '90,220p' /tmp/singlefile-core-review/processors/frame-tree/content/content-frame-tree.js; cat /tmp/singlefile-core-review/package.json; cat README-BUILD.md" in /home/at/code/chrome/SingleFile
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3157:/run/current-system/sw/bin/zsh -lc "git -C /tmp/singlefile-core-review apply /home/at/code/chrome/SingleFile/patches/single-file-core/0001* /home/at/code/chrome/SingleFile/patches/single-file-core/0002*; rg -n 'getFontsData|getWorkletsData|initUserScriptHandler|init\\(|onMessage|open' /tmp/singlefile-core-review/single-file*.js /tmp/singlefile-core-review/processors/frame-tree/content/content-frame-tree.js /tmp/singlefile-core-review/core/helper.js; sed -n '270,450p' /tmp/singlefile-core-review/processors/frame-tree/content/content-frame-tree.js; cat /tmp/singlefile-core-review/single-file-bootstrap.js; cat /tmp/singlefile-core-review/single-file-hooks-frames.js; sed -n '175,405p' patches/single-file-core/0002*" in /home/at/code/chrome/SingleFile
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3168:/tmp/singlefile-core-review/core/helper.js:1288:	return hooksFrames.getFontsData();
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3170:/tmp/singlefile-core-review/core/helper.js:1292:	return hooksFrames.getWorkletsData();
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3446:import "./processors/hooks/content/content-hooks-frames-web.js";+ * Copyright 2010-2026 Gildas Lormeau
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3468:+// When deferred content is loaded, the page-world hook calls every IntersectionObserver of the page
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:3485:+const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4311:/run/current-system/sw/bin/zsh -lc "sed -n '20,95p' /tmp/singlefile-core-review/processors/frame-tree/content/content-frame-tree.js; sed -n '335,365p' /tmp/singlefile-core-review/core/helper.js; sed -n '20,48p' /tmp/singlefile-core-review/processors/hooks/content/content-hooks-frames-web.js; cat /tmp/singlefile-core-review/test/run.js | head -110; sed -n '170,235p' src/core/content/content-bootstrap.js; sed -n '55,75p' src/core/content/content-bootstrap.js; git diff --numstat c349cd4a119000274428debbeca4f942277e8aec" in /home/at/code/chrome/SingleFile
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:4652:1	1	lib/single-file-hooks-frames.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5101:    87	diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5285:/run/current-system/sw/bin/zsh -lc "curl -L -s https://registry.npmjs.org/single-file-core/-/single-file-core-1.6.28.tgz >/tmp/singlefile-browser-review/core-registry.tgz; tar -xOf /tmp/singlefile-browser-review/core-registry.tgz package/processors/hooks/content/content-hooks-frames-web.js | rg -n 'MutationObserver|new MutationObserver|observedElements|Reflect.construct'; nl -ba README-BUILD.md | head -26; nl -ba build-extension.sh | head -23; nl -ba package-lock.json | sed -n '1582,1588p'; git status --short" in /home/at/code/chrome/SingleFile
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5343:/run/current-system/sw/bin/zsh -lc "tar -xOf /tmp/singlefile-browser-review/core-registry.tgz package/processors/hooks/content/content-hooks-frames-web.js | sed -n '38,72p'; git log --oneline c349cd4a119000274428debbeca4f942277e8aec -6; git show c349cd4a119000274428debbeca4f942277e8aec:lib/single-file-hooks-frames.js | grep -o 'size-adjust' | head; git -C /tmp/singlefile-core-review show --format='%s' --no-patch HEAD" in /home/at/code/chrome/SingleFile
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5398: const {executionContextId}=await client.send('Page.createIsolatedWorld',{frameId:frameTree.frame.id,worldName:'singlefile-review'});
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5404: console.log(version,'isolated-world post-reopen initialization:',result.result.value);
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5411:old isolated-world post-reopen initialization: function
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5412:new isolated-world post-reopen initialization: undefined
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5423:  If a page reopens its document before a userscript dispatches `single-file-user-script-init`, the window listener has been removed and the initialization event is lost. `_singleFile_waitForUserScript` remains unset, causing captures to skip the userscript hooks even with `userScriptEnabled`. Reinjecting the capture bundle later cannot recover that one-shot event. This reproduces in Chrome's isolated extension world; retain or restore the initialization handshake after reopening.
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6.1-sol.md:5435:  If a page reopens its document before a userscript dispatches `single-file-user-script-init`, the window listener has been removed and the initialization event is lost. `_singleFile_waitForUserScript` remains unset, causing captures to skip the userscript hooks even with `userScriptEnabled`. Reinjecting the capture bundle later cannot recover that one-shot event. This reproduces in Chrome's isolated extension world; retain or restore the initialization handshake after reopening.
../SingleFile/src/lib/s3/s3.js:36:const S3_DOMAIN = S3_SERVICE + ".amazonaws.com";
../SingleFile/src/lib/s3/s3.js:41:	constructor(region, bucket, accessKey, secretKey, domain = S3_DOMAIN) {
../SingleFile/ai-code-reviews/astra/SingleFile-code-review.md:293:**Qualification.** The probe uses a real constructed CSSStyleSheet and mimics the existing main-world adopted-sheet hook response. It does not deploy the extension hook end to end.
../SingleFile/ai-code-reviews/astra/findings.json:190:    "qualification": "The probe uses a real constructed CSSStyleSheet and mimics the existing main-world adopted-sheet hook response. It does not deploy the extension hook end to end."
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:32: lib/single-file-hooks-frames.js                    |   2 +-
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:370:+document_start, in the page world and three times in the extension's
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:371:+world (hooks, frame tree, user script handler), plus three more in the
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:375:+The page world now adds its listeners back after the calls that can
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:378:+recorded in the page world instead of being sent one event at a time to
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:379:+the extension's world, which asks for them when a capture needs them, so
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:380:+that world keeps no listener a capture depends on. A binary font source
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:388:+ .../hooks/content/content-hooks-frames-web.js | 120 ++++++++--
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:450:+diff --git a/processors/hooks/content/content-hooks-frames-web.js b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:452:+--- a/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:453:++++ b/processors/hooks/content/content-hooks-frames-web.js
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:729:++// the fonts and the worklets are recorded in the page world, which is asked for them only when a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:730:++// capture needs them, so nothing in this world has to listen to the page before
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:769:++// to document.open() removes were added back. The extension's world no longer keeps any listener a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:770:++// capture depends on before the capture: the fonts and the worklets are recorded in the page world,
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:806:+-// hook belongs to the page world and does nothing useful here; it only has to load without throwing.
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:809:++// captures Document, which it checks before asking the page world for the fonts and the worklets it
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:810:++// recorded. There is no page world here, so it gets no answer and reports none.
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:856:++// The page-world hook answers the extension through listeners on the document, and opening a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:867:++const HOOK_PATH = new URL("../../processors/hooks/content/content-hooks-frames-web.js", import.meta.url);
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:1061:++// The faces used to be sent one event at a time to the extension's world, which recorded them in a
../SingleFile/ai-code-reviews/2026-10-11-lazy-observers/codex-gpt-6-astra.md:1063:++// page world now keeps them, and the extension's world asks for them when a capture needs them, so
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
# SFZ format harness

Tests for the SingleFile archive writer in `processors/compression/`, which drive
`process()` directly with synthetic page data, so they need no browser and no network.
The format itself is specified in [`doc/singlefile-archive.md`](../../doc/singlefile-archive.md).

The directory has since taken in suites for code the archive writer does not own — the
CSS processors, the download filename helpers — because they need the same Deno-with-a-
DOM-stub setup and there was nowhere else to put them. The table says which is which.

Run them with Deno, from the repository root:

```
npm test
```

which is [`test/run.js`](../run.js), the runner for every suite under `test/`. It takes
name filters, so this directory alone is:

```
deno run --allow-read --allow-run test/run.js sfz-harness
```

or one at a time, which needs no runner:

```
deno run --allow-read test/sfz-harness/format-rules.js
```

## The suites

CI runs these. Each prints one `PASS`/`FAIL` line per check and exits non-zero if
any check failed.

| Script | What it covers |
|---|---|
| `format-rules.js` | The rules of the format: the charset declaration and the doctype cap that keeps it inside the scan window, the wrapper-tag ladder and its selection tests, the identifier, appended-data placement and declaration, password scope, the PDF and PNG faces. |
| `stored-trigger.js` | That a stored (uncompressed) entry whose bytes contain a rung's pattern moves the writer to the right rung. |
| `check-determinism.js` | That the same inputs produce the same bytes, and that the levers which should change the output do. |
| `option-wiring.js` | That every option `compression.js` reads is either declared as a caller option or classified as internal, and that `single-file.js` still builds its argument from that declaration. Guards the layer the other suites sit below. |
| `css-property-filter.js` | That the declaration filter keeps a property css-tree's dictionary does not know (`stop-color`, `flood-opacity`, anything newer than the pinned build) and still drops a genuinely invalid value. |
| `adopted-stylesheets-hook.js` | That the page-world hook answers the adopted-stylesheets request for a CLOSED shadow root, which its host does not expose. |
| `inlined-functions.js` | That a function serialized into a self-extracting archive names nothing outside itself. An import survives bundling and still reads correctly, and the archive then throws a bare `ReferenceError` and renders nothing. |
| `pages-archive.js` | That `createPagesArchive` packs several pages into one archive correctly: the first page at the root and the others in folders, the manifest, the symlink a deduplicated entry leaves behind, and the escaping of crawled titles in both tables of contents. Also that the options reaching the archive writer are derived from `PROCESS_OPTION_NAMES` rather than hand-listed — a hand copy dropped `maxAppendedDataLength` for months — and that `password` stays out of that derivation, since forwarding it would make the writer withhold the prologue's title as if the archive were encrypted while the table of contents and every entry comment still rode in that same cleartext prologue. |
| `pages-router.js` | That the router opens a multi-page archive on the page a reader expects: the table of contents when the archive stores one, the first page when it does not, and the page a route in the hash names whatever else is stored. The router is inlined into the archive as source text and only ever ran inside a saved page, so nothing drove it before; the table of contents shipped stored, routable and unreachable. |
| `content-type-sniffing.js` | That a magic-byte match beats the `Content-Type` header, and that the header survives when nothing matches. science.org serves its woff2 files as `text/plain`, which used to be trusted, so the fonts were embedded as `data:text/plain` and the SFZ writer deflated a file that is already Brotli-compressed. Two cases guard the rules themselves rather than the outcome: a video whose first byte is `G` must not be relabelled `video/mp2t`, and the generic `mif1` HEIF brand must identify nothing, because an AVIF can carry it and calling it HEIC would name a format no browser decodes. |
| `entry-compression.js` | That an entry is deflated or stored on the content type the server sent, not on the extension alone — a module served as `text/javascript` from a `.ts` URL used to go in uncompressed — and that an unrecognized `application/octet-stream` still stays stored. |
| `filename-max-length.js` | That `formatFilename` counts the ellipsis as well as the extension in the budget it truncates to, so a filename at `filenameMaxLength` stays at it, and that a limit shorter than the extension does not reach `Blob.slice` with a negative start. |
| `filename-characters.js` | That `getValidFilename` maps a full-width lookalike one character at a time — `C++` used to be saved as `C＋` — while a run of characters with no lookalike still collapses to a single replacement. |
| `zip64.js` | That the `page.pdf` record injection accounts for the zip64 end of central directory record (§5.7): all four EOCD fields left at their sentinels, the entry counts and directory size carried in the zip64 record, the directory offset pointing at the injected record, and the archive still readable. The branch runs only past 4 GiB or 65535 entries, so nothing reached it before; the suite forces zip64 through `zipWriter.options` from inside the `writeEntries` callback, with no production lever. |
Traceback (most recent call last):
  File "<string>", line 1, in <module>
ImportError: No module named websocket
v26.11.1
Google Chrome 155.0.8059.39 
PASS capture/unknown-at-rules.js (6 checks)
PASS capture/unsupported-selector-rules.js (9 checks)
PASS capture/value-validity.js (37 checks)
PASS capture/video-posters.js (4 checks)

99 suites, 1765 checks, 7 files skipped as tools or helpers
all suites passed

exec
/run/current-system/sw/bin/zsh -lc "rg 'document\\.open|\\.document\\.write|\\.document\\.open|doc\\.open|document\\.write' -n --glob '*.js' --glob '"'!vendor/*'"' --glob '"'!test/fixtures/*'"' .; sed -n '26,65p' ../SingleFile/manifest.json; sed -n '20,90p' ../SingleFile/src/lib/single-file/core/bg/scripts.js; sed -n '310,445p' processors/hooks/content/content-hooks-frames-web.js; sed -n '680,785p' processors/hooks/content/content-hooks-frames-web.js; sed -n '160,230p' core/index.js; git log -4 --oneline" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
./processors/compression/compression-display.js:54:	doc.open();
./processors/compression/compression-display.js:95:		document.open();
./processors/compression/compression-display.js:96:		document.write(getDoctypeString(doc));
./processors/compression/compression-display.js:97:		document.write(doc.documentElement.outerHTML);
./test/capture/content-scripts-load.js:4:// to document.open() removes were added back. The page-world hook now announces the calls that reopen
./test/sfz-harness/font-face-hook.js:40:// map it kept listening for, and observed the document to listen again after document.open(). The
./test/sfz-harness/document-open-hook.js:25:// document removes every listener of the document and of the window: document.open() always does it,
./test/sfz-harness/document-open-hook.js:58:	const result = document.open();
./test/sfz-harness/document-open-hook.js:68:	document.open();
./test/sfz-harness/document-open-hook.js:69:	document.open();
./test/sfz-harness/document-open-hook.js:76:	document.open();
./test/sfz-harness/document-open-hook.js:81:	document.write("<p>");
./test/sfz-harness/document-open-hook.js:82:	document.writeln("<p>");
./test/sfz-harness/document-open-hook.js:91:	document.write("<p>");
./test/sfz-harness/document-open-hook.js:95:	document.writeln("<p>");
./test/sfz-harness/document-open-hook.js:103:	document.write("<p>");
./test/sfz-harness/document-open-hook.js:125:		document.open();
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
		scrollingElement.__defineGetter__("clientHeight", () => maxScrollY);
		scrollingElement.__defineGetter__("clientWidth", () => maxScrollX);
		screen.__defineGetter__("height", () => maxScrollY);
		screen.__defineGetter__("width", () => maxScrollX);
		globalThis._singleFile_innerHeight = globalThis.innerHeight;
		globalThis._singleFile_innerWidth = globalThis.innerWidth;
		globalThis.__defineGetter__("innerHeight", () => maxScrollY);
		globalThis.__defineGetter__("innerWidth", () => maxScrollX);
		if (!keepZoomLevel) {
			if (!globalThis._singleFile_getBoundingClientRect) {
				globalThis._singleFile_getBoundingClientRect = Element.prototype.getBoundingClientRect;
				Element.prototype.getBoundingClientRect = function () {
					const boundingRect = globalThis._singleFile_getBoundingClientRect.call(this);
					if (this == scrollingElement) {
						boundingRect.__defineGetter__("height", () => maxScrollY);
						boundingRect.__defineGetter__("bottom", () => maxScrollY + boundingRect.top);
						boundingRect.__defineGetter__("width", () => maxScrollX);
						boundingRect.__defineGetter__("right", () => maxScrollX + boundingRect.left);
					}
					return boundingRect;
				};
				Element.prototype.getBoundingClientRect.toString = function () { return "function getBoundingClientRect() { [native code] }"; };
				setFunctionName(Element.prototype.getBoundingClientRect, "getBoundingClientRect");
			}
		}
		if (!globalThis._singleFileImage) {
			const NativeImage = globalThis.Image;
			globalThis._singleFileImage = NativeImage;
			const ImageWrapper = function Image() {
				const image = new NativeImage(...arguments);
				const result = new NativeImage(...arguments);
				result.__defineSetter__("src", value => {
					image.src = value;
					document.dispatchEvent(new CustomEvent(LOAD_IMAGE_EVENT, { detail: image.src }));
				});
				result.__defineGetter__("src", () => image.src);
				result.__defineSetter__("srcset", value => {
					document.dispatchEvent(new CustomEvent(LOAD_IMAGE_EVENT));
					image.srcset = value;
				});
				result.__defineGetter__("srcset", () => image.srcset);
				result.__defineGetter__("height", () => image.height);
				result.__defineGetter__("width", () => image.width);
				result.__defineGetter__("naturalHeight", () => image.naturalHeight);
				result.__defineGetter__("naturalWidth", () => image.naturalWidth);
				if (image.decode) {
					const decode = function decode() { return image.decode(); };
					decode.toString = function () { return "function decode() { [native code] }"; };
					setFunctionName(decode, "decode");
					result.__defineGetter__("decode", () => decode);
				}
				image.onload = image.onloadend = image.onerror = event => {
					document.dispatchEvent(new CustomEvent(IMAGE_LOADED_EVENT, { detail: image.src }));
					result.dispatchEvent(new Event(event.type, event));
				};
				return result;
			};
			ImageWrapper.prototype = NativeImage.prototype;
			ImageWrapper.toString = function () { return "function Image() { [native code] }"; };
			setFunctionName(ImageWrapper, "Image");
			globalThis.__defineGetter__("Image", () => ImageWrapper);
		}
		const verticalZoomFactor = clientHeight / maxScrollY;
		const horizontalZoomFactor = clientWidth / maxScrollX;
		const zoomFactor = Math.max(Math.min(verticalZoomFactor, horizontalZoomFactor), minZoomFactor || 0);
		const scrollPosition = { x: globalThis.scrollX, y: globalThis.scrollY };
		if (zoomFactor < 1) {
			const transform = document.documentElement.style.getPropertyValue("transform");
			const transformPriority = document.documentElement.style.getPropertyPriority("transform");
			const transformOrigin = document.documentElement.style.getPropertyValue("transform-origin");
			const transformOriginPriority = document.documentElement.style.getPropertyPriority("transform-origin");
			const minHeight = document.documentElement.style.getPropertyValue("min-height");
			const minHeightPriority = document.documentElement.style.getPropertyPriority("min-height");
			const horizontalOrigin = horizontalZoomFactor < 1 ? "0" : "50%";
			const translation = "translate(" + (horizontalOrigin == "0" ? scrollPosition.x : 0) + "px, " + scrollPosition.y + "px) ";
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

})();		{ action: "insertVariables" },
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
			this.markedElements = docData.markedElements;
			this.invalidElements = docData.invalidElements;
		}
		if (this.options.saveRawPage && !this.options.removeFrames) {
			this.options.frames = [];
		}
		this.options.content = this.options.content || (rootDocDefined ? util.serialize(this.options.doc) : null);
		if (rootDocDefined) {
			util.removeNestingMarkers(this.options.doc);
		}
		this.onprogress = options.onprogress || (() => { });
	}

	async loadPage() {
		await this.onprogress(new ProgressEvent(PAGE_LOADING, { pageURL: this.options.url, frame: !this.root, options: this.options, }));
		await this.processor.loadPage(this.options.content);
		await this.onprogress(new ProgressEvent(PAGE_LOADED, { pageURL: this.options.url, frame: !this.root, options: this.options }));
	}

	async initialize() {
5a4cb96 announce reopened documents and harden the page-world records
5aab563 record intersection observers without retaining them
92f9e9a stop observing the document before a capture
b910278 keep the serialised adopted stylesheet text for one capture only

exec
/run/current-system/sw/bin/zsh -lc "cat > /tmp/codex-review-b910-browser.mjs <<'EOF'
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
const root='/home/at/code/chrome/single-file-core';
const profile=mkdtempSync(tmpdir()+'/codex-b910-profile-');
const chrome=spawn('google-chrome',['--headless','--no-sandbox','--disable-gpu','--remote-allow-origins=*','--remote-debugging-port=19333','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
let ws; try {
let list; for(let i=0;i<100;i++){ try { list=await (await fetch('http://127.0.0.1:19333/json/list')).json(); break; } catch(e){ await new Promise(r=>setTimeout(r,100)); } }
ws=new WebSocket(list.find(x=>x.type==='page').webSocketDebuggerUrl); await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map(); ws.addEventListener('message',ev=>{const msg=JSON.parse(ev.data); if(msg.id){const {resolve,reject}=pending.get(msg.id);pending.delete(msg.id);msg.error?reject(msg.error):resolve(msg.result)} });
async function call(method,params={}){return new Promise((resolve,reject)=>{ const requestId=++id;pending.set(requestId,{resolve,reject}); ws.send(JSON.stringify({id:requestId,method,params})); });}
await call('Runtime.enable'); await call('Page.enable');
async function evaluate(expression,contextId){return await call('Runtime.evaluate',{expression,contextId,awaitPromise:true,returnByValue:true});}
const hook=readFileSync(root+'/processors/hooks/content/content-hooks-frames-web.js','utf8');
const bridge=readFileSync(root+'/processors/hooks/content/content-hooks-frames.js','utf8').replace(/export \\{[\\s\\S]*?\\};/,'');
const probe="'`function probe(){let data; const onResponse=e=>data=e.detail; document.addEventListener('"'single-file-response-get-fonts',onResponse); document.dispatchEvent(new CustomEvent('single-file-request-get-fonts'));document.removeEventListener('single-file-response-get-fonts',onResponse);return data}"'`;
console.log('"'install hook',await evaluate(hook+'\\n'+probe));
const tree=await call('Page.getFrameTree'); const {executionContextId:world}=await call('Page.createIsolatedWorld',{frameId:tree.frameTree.frame.id,worldName:'codex-test-world'});
console.log('install bridge isolated',await evaluate(bridge,world));
console.log('fonts setup',await evaluate("'`new FontFace('"'Demo','url(data:font/woff2;base64,d09GMg==)');probe()"'`));
console.log('"'isolated getFontsData',await evaluate('getFontsData()',world));
console.log('main open',await evaluate("'`document.open();document.write('"'<"'!doctype html><html><body>Test</body></html>'"'); document.close(); Promise.resolve().then(()=>probe())"'`));
console.log('"'isolated getFontsData reopened',await evaluate('getFontsData()',world));
console.log('isolated open',await evaluate("'`document.open();document.write('"'<"'!doctype html><html><body>Test2</body></html>'"'); document.close(); Promise.resolve().then(()=>getFontsData())"'`,world));
console.log('"'main after isolated open',await evaluate('probe()'));
// reset listeners by re-evaluating hook
console.log('reinstall',await evaluate(hook));
console.log('main write script',await evaluate("'`document.write('"'<"'!doctype html><html><body><script>globalThis.internalProbe=probe();<'"\\/script>done</body></html>');document.close();Promise.resolve().then(()=>({during:globalThis.internalProbe,after:probe()}))"'`));
}finally{if(ws)ws.close();chrome.kill();await new Promise(r=>setTimeout(r,250));try{rmSync(profile,{recursive:true,force:true})}catch{}}
EOF
node /tmp/codex-review-b910-browser.mjs' in /home/at/code/chrome/single-file-core
 succeeded in 291ms:
install hook { result: { type: 'undefined' } }
install bridge isolated {
  result: {
    type: 'object',
    subtype: 'error',
    className: 'SyntaxError',
    description: "SyntaxError: Identifier 'document' has already been declared",
    objectId: '-4633953419599695049.2.1'
  },
  exceptionDetails: {
    exceptionId: 1,
    text: 'Uncaught',
    lineNumber: 0,
    columnNumber: 0,
    scriptId: '4',
    exception: {
      type: 'object',
      subtype: 'error',
      className: 'SyntaxError',
      description: "SyntaxError: Identifier 'document' has already been declared",
      objectId: '-4633953419599695049.2.2'
    }
  }
}
fonts setup { result: { type: 'object', value: [ [Object] ] } }
isolated getFontsData {
  result: {
    type: 'object',
    subtype: 'error',
    className: 'ReferenceError',
    description: 'ReferenceError: getFontsData is not defined\n    at <anonymous>:1:1',
    objectId: '-4633953419599695049.2.3'
  },
  exceptionDetails: {
    exceptionId: 2,
    text: 'Uncaught',
    lineNumber: 0,
    columnNumber: 0,
    scriptId: '6',
    stackTrace: { callFrames: [Array] },
    exception: {
      type: 'object',
      subtype: 'error',
      className: 'ReferenceError',
      description: 'ReferenceError: getFontsData is not defined\n    at <anonymous>:1:1',
      objectId: '-4633953419599695049.2.4'
    }
  }
}
main open { result: { type: 'object', value: [ [Object] ] } }
isolated getFontsData reopened {
  result: {
    type: 'object',
    subtype: 'error',
    className: 'ReferenceError',
    description: 'ReferenceError: getFontsData is not defined\n    at <anonymous>:1:1',
    objectId: '-4633953419599695049.2.5'
  },
  exceptionDetails: {
    exceptionId: 3,
    text: 'Uncaught',
    lineNumber: 0,
    columnNumber: 0,
    scriptId: '6',
    stackTrace: { callFrames: [Array] },
    exception: {
      type: 'object',
      subtype: 'error',
      className: 'ReferenceError',
      description: 'ReferenceError: getFontsData is not defined\n    at <anonymous>:1:1',
      objectId: '-4633953419599695049.2.6'
    }
  }
}
isolated open {
  result: { type: 'object', value: {} },
  exceptionDetails: {
    exceptionId: 4,
    text: 'Uncaught (in promise) ReferenceError: getFontsData is not defined',
    lineNumber: 1,
    columnNumber: 128,
    scriptId: '8',
    stackTrace: { callFrames: [Array] },
    exception: {
      type: 'object',
      subtype: 'error',
      className: 'ReferenceError',
      description: 'ReferenceError: getFontsData is not defined\n    at <anonymous>:1:128',
      objectId: '-4633953419599695049.2.7'
    }
  }
}
main after isolated open { result: { type: 'undefined' } }
reinstall { result: { type: 'undefined' } }
main write script { result: { type: 'object', value: { after: [] } } }

exec
/run/current-system/sw/bin/zsh -lc "python - <<'PY'
p='/tmp/codex-review-b910-browser.mjs'
s=open(p).read().replace(\"console.log('install bridge isolated',await evaluate(bridge,world));\", \"console.log('install bridge isolated',await evaluate('(()=>{'+bridge+';globalThis.getFontsData=getFontsData;globalThis.getWorkletsData=getWorkletsData;})();',world));\")
s=s.replace(\"console.log('main open'\", \"console.log('iframe cross realm setup',await evaluate("'`globalThis.frame=document.createElement('"'iframe');document.body.appendChild(frame);frame.contentWindow.eval("'${JSON.stringify(hook)});globalThis.crossFace=new FontFace('"'CrossRealm', 'url(data:font/woff2;base64,d09GMg==)');frame.contentDocument.fonts.add(crossFace);globalThis.childDoc=frame.contentDocument;childDoc.fonts.has(crossFace)"'`));'"\\nconsole.log('iframe cross realm get data',await evaluate('getFontsData(document.querySelector(\\\"iframe\\\").contentDocument)',world));\\nconsole.log('main open'\")
open(p,'w').write(s)
PY
node /tmp/codex-review-b910-browser.mjs" in /home/at/code/chrome/single-file-core
 succeeded in 314ms:
install hook { result: { type: 'undefined' } }
install bridge isolated { result: { type: 'undefined' } }
fonts setup { result: { type: 'object', value: [ [Object] ] } }
isolated getFontsData { result: { type: 'object', value: [ [Object] ] } }
iframe cross realm setup { result: { type: 'boolean', value: true } }
iframe cross realm get data { result: { type: 'object', value: [] } }
main open { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated getFontsData reopened { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated open { result: { type: 'object', value: [] } }
main after isolated open { result: { type: 'undefined' } }
reinstall { result: { type: 'undefined' } }
main write script { result: { type: 'object', value: { after: [] } } }

exec
/run/current-system/sw/bin/zsh -lc "find doc .github -type f -maxdepth 2; cat single-file.js | head -130; sed -n '300,380p' core/helper.js; cat ../SingleFile/src/lib/single-file/core/content/content-bootstrap.js | head -100; rg 'singlefile|single-file-hooks-frames|hooks' doc test/capture/README.md -n; cat test/sfz-harness/font-face-hook.js | head -145; git status --short" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
doc/assets/singlefile-archive-byte-map.svg
doc/assets/singlefile-archive-lenses.svg
doc/singlefile-archive.md
.github/workflows/vendor.yml
.github/workflows/test.yml
.github/workflows/publish.yml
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
function preProcessDoc(doc, win, options) {
	doc.querySelectorAll("noscript:not([" + DISABLED_NOSCRIPT_ATTRIBUTE_NAME + "])").forEach(element => {
		element.setAttribute(DISABLED_NOSCRIPT_ATTRIBUTE_NAME, element.textContent);
		element.textContent = "";
	});
	initDoc(doc);
	if (options.customStylesheet) {
		insertCustomStylesheet(doc, options.customStylesheet);
	}
	if (doc.head) {
		doc.head.querySelectorAll(FLOW_ELEMENTS_SELECTOR).forEach(element => element.hidden = true);
	}
	doc.querySelectorAll("svg foreignObject").forEach(element => {
		const flowElements = element.querySelectorAll("html > head > " + FLOW_ELEMENTS_SELECTOR + ", html > body > " + FLOW_ELEMENTS_SELECTOR);
		if (flowElements.length) {
			Array.from(element.childNodes).forEach(node => node.remove());
			flowElements.forEach(flowElement => element.appendChild(flowElement));
		}
	});
	const invalidElements = new Map();
	let elementsInfo;
	if (win && doc.documentElement) {
		markInvalidNesting(doc);
		try {
			doc.dispatchEvent(new CustomEvent(CLEAR_ADOPTED_STYLESHEETS_CACHE_EVENT));
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
		elementsInfo = getElementsInfo(win, doc, doc.documentElement, options);
		if (options.removeUnusedFonts && doc.defaultView) {
			getRootElementUsedFonts(win, doc.documentElement, elementsInfo);
		}
		if (options.moveStylesInHead) {
			doc.querySelectorAll("body style, body ~ style").forEach(element => {
				const computedStyle = getComputedStyle(win, element);
				if (computedStyle && testHiddenElement(element, computedStyle)) {
					element.setAttribute(STYLE_ATTRIBUTE_NAME, "");
					elementsInfo.markedElements.push(element);
				}
			});
		}
	} else {
		elementsInfo = {
			canvases: [],
			images: [],
			posters: [],
			videos: [],
			usedFonts: [],
			usedFontsCharacters: new Map(),
			shadowRoots: [],
			markedElements: []
		};
	}
	setNestingMarkersData(doc);
	const linkStylesheets = markLinkStylesheets(doc, elementsInfo.markedElements);
	let referrer = "";
	if (doc.referrer) {
		try {
			referrer = new URL("/", new URL(doc.referrer).origin).href;
			// eslint-disable-next-line no-unused-vars
		} catch (error) {
			// ignored
		}
	}
	return {
		canvases: elementsInfo.canvases,
		fonts: getFontsData(doc),
		worklets: getWorkletsData(doc),
		stylesheets: getStylesheetsData(doc, elementsInfo.markedElements),
		linkStylesheets,
		images: elementsInfo.images,
		posters: elementsInfo.posters,
		videos: elementsInfo.videos,
		usedFonts: Array.from(elementsInfo.usedFonts.values()),
		usedFontsCharacters: serializeUsedFontsCharacters(elementsInfo.usedFontsCharacters),
		shadowRoots: elementsInfo.shadowRoots,
		referrer,
		markedElements: elementsInfo.markedElements,
		invalidElements,
		scrollPosition: { x: win.scrollX, y: win.scrollY },
cat: ../SingleFile/src/lib/single-file/core/content/content-bootstrap.js: No such file or directory
doc/singlefile-archive.md:345:![SingleFile archive byte map](assets/singlefile-archive-byte-map.svg)
doc/singlefile-archive.md:387:![SingleFile archive reader lenses](assets/singlefile-archive-lenses.svg)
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

exec
/run/current-system/sw/bin/zsh -lc "firefox --version; command -v uv; command -v curl; python -c 'import requests; print(requests.__version__)' 2>/dev/null; find /run/current-system/sw/bin -maxdepth 1 -iname '*driver*' -o -iname '*firefox*'; nl -ba processors/hooks/content/content-hooks-frames-web.js | sed -n '137,176p;487,509p;693,714p'; nl -ba core/helper.js | sed -n '360,374p'; nl -ba processors/hooks/content/content-hooks-frames.js | sed -n '54,100p'" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
Mozilla Firefox 157.0.1
/run/current-system/sw/bin/uv
/run/current-system/sw/bin/curl
/run/current-system/sw/bin/clippy-driver
/run/current-system/sw/bin/curl_firefox133
/run/current-system/sw/bin/curl_firefox135
/run/current-system/sw/bin/curl_firefox144
/run/current-system/sw/bin/curl_firefox147
/run/current-system/sw/bin/firefox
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
   487			globalThis.FontFace = function FontFace(family, source, ...args) {
   488				try {
   489					if (!new.target) {
   490						return origFontFace();
   491					}
   492					const fontFace = Reflect.construct(origFontFace, [family, source, ...args], new.target);
   493					addFontFace(fontFace, source);
   494					return fontFace;
   495				} catch (error) {
   496					error.stack = error.message + "\n" + "    \n" + error.stack.trim().split("\n").slice(-1).join("\n");
   497					throw error;
   498				}
   499			};
   500			globalThis.FontFace.prototype = origFontFace.prototype;
   501			globalThis.FontFace.toString = function () { return "function FontFace() { [native code] }"; };
   502			setFunctionName(globalThis.FontFace, "FontFace");
   503			const deleteFont = document.fonts.delete;
   504			document.fonts.delete = function (fontFace) {
   505				try {
   506					const result = deleteFont.call(document.fonts, fontFace);
   507					fontFaces.delete(JSON.stringify(getFontDescriptors(fontFace)));
   508					return result;
   509				} catch (error) {
   693		}
   694	
   695		function onGetFontsRequest() {
   696			const fontsData = [...fontFaces.values()].map(fontData => {
   697				if (fontData.source instanceof Uint8Array) {
   698					fontData.source = "url(data:application/octet-stream;base64," + getBase64(fontData.source) + ")";
   699				}
   700				return Object.assign({}, fontData.descriptors, { src: fontData.source });
   701			});
   702			document.dispatchEvent(new CustomEvent(GET_FONTS_RESPONSE_EVENT, { detail: fontsData }));
   703		}
   704	
   705		function onGetWorkletsRequest() {
   706			document.dispatchEvent(new CustomEvent(GET_WORKLETS_RESPONSE_EVENT, { detail: [...worklets.values()] }));
   707		}
   708	
   709		// the face is recorded while the page waits for the constructor, so nothing thrown here may reach
   710		// the page: a detached buffer, for example, cannot be copied
   711		function addFontFace(fontFace, source) {
   712			try {
   713				const descriptors = getFontDescriptors(fontFace);
   714				fontFaces.set(JSON.stringify(descriptors), { descriptors, source: getFontSource(source) });
   360				// eslint-disable-next-line no-unused-vars
   361			} catch (error) {
   362				// ignored
   363			}
   364		}
   365		return {
   366			canvases: elementsInfo.canvases,
   367			fonts: getFontsData(doc),
   368			worklets: getWorkletsData(doc),
   369			stylesheets: getStylesheetsData(doc, elementsInfo.markedElements),
   370			linkStylesheets,
   371			images: elementsInfo.images,
   372			posters: elementsInfo.posters,
   373			videos: elementsInfo.videos,
   374			usedFonts: Array.from(elementsInfo.usedFonts.values()),
    54		IMAGE_LOADED_EVENT
    55	};
    56	
    57	// the fonts and the worklets are recorded in the page world of each document, which is asked for them
    58	// only when a capture needs them, so nothing in this world has to listen to the page before
    59	function getFontsData(doc = document) {
    60		return requestPageData(doc, GET_FONTS_REQUEST_EVENT, GET_FONTS_RESPONSE_EVENT);
    61	}
    62	
    63	function getWorkletsData(doc = document) {
    64		return requestPageData(doc, GET_WORKLETS_REQUEST_EVENT, GET_WORKLETS_RESPONSE_EVENT);
    65	}
    66	
    67	// the page world answers with objects rather than JSON, which it would build with the page's own
    68	// prototypes, and they are copied here
    69	function requestPageData(doc, requestEventName, responseEventName) {
    70		let data = [];
    71		if (doc && typeof doc.dispatchEvent == "function") {
    72			const onResponse = event => {
    73				try {
    74					data = Array.from(event.detail || [], item => Object.assign({}, item));
    75					// eslint-disable-next-line no-unused-vars
    76				} catch (error) {
    77					// ignored
    78				}
    79			};
    80			doc.addEventListener(responseEventName, onResponse);
    81			try {
    82				doc.dispatchEvent(new CustomEvent(requestEventName));
    83				// eslint-disable-next-line no-unused-vars
    84			} catch (error) {
    85				// ignored
    86			}
    87			doc.removeEventListener(responseEventName, onResponse);
    88		}
    89		return data;
    90	}
    91	
    92	function loadDeferredContentStart(options) {
    93		if (options.loadDeferredContentBlockCookies) {
    94			document.dispatchEvent(new CustomEvent(BLOCK_COOKIES_START_EVENT));
    95		}
    96		if (options.loadDeferredContentBlockStorage) {
    97			document.dispatchEvent(new CustomEvent(BLOCK_STORAGE_START_EVENT));
    98		}
    99		if (options.loadDeferredContentDispatchScrollEvent) {
   100			document.dispatchEvent(new CustomEvent(DISPATCH_SCROLL_START_EVENT));

exec
/run/current-system/sw/bin/zsh -lc "cat > /tmp/codex-review-b910-firefox.py <<'EOF'
import socket, subprocess, tempfile, time, json, zipfile, pathlib, http.server, threading, shutil
ROOT=pathlib.Path('/home/at/code/chrome/single-file-core')
base=pathlib.Path(tempfile.mkdtemp(prefix='codex-b910-firefox-')); profile=base/'profile';profile.mkdir();
(profile/'user.js').write_text('user_pref(\"marionette.port\",19334);\\nuser_pref(\"browser.shell.checkDefaultBrowser\",false);\\n')
class Site(http.server.BaseHTTPRequestHandler):
 def do_GET(self):
  self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(b'<"'!doctype html><title>test</title><p>test</p>'"')
 def log_message(self,*args):pass
site=http.server.HTTPServer(('127.0.0.1',19335),Site);threading.Thread(target=site.serve_forever,daemon=True).start()
hook=(ROOT/'processors/hooks/content/content-hooks-frames-web.js').read_text()
bridge=(ROOT/'processors/hooks/content/content-hooks-frames.js').read_text();start=bridge.index('export {');end=bridge.index('};',start)+2;bridge=bridge[:start]+bridge[end:]
bridge='(()=>{'+bridge+''';
document.addEventListener('test-request',()=>{const data=getFontsData(); document.documentElement.setAttribute('data-codex-fonts',JSON.stringify(data));});
})();'''
manifest={'manifest_version':2,'name':'Codex Test','version':'1.0','browser_specific_settings':{'gecko':{'id':'codex-b910-review@test.invalid'}},'content_scripts':[{'matches':['http://127.0.0.1/*'],'js':['hook.js'],'world':'MAIN','run_at':'document_start'},{'matches':['http://127.0.0.1/*'],'js':['bridge.js'],'run_at':'document_start'}]}
xpi=base/'test.xpi'
with zipfile.ZipFile(xpi,'w') as z:
 z.writestr('manifest.json',json.dumps(manifest));z.writestr('hook.js',hook);z.writestr('bridge.js',bridge)
proc=subprocess.Popen(['firefox','-headless','-no-remote','-profile',str(profile),'-marionette'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
s=None
try:
 for _ in range(100):
  try:s=socket.create_connection(('127.0.0.1',19334));break
  except OSError:time.sleep(.1)
 def read():
  header=b''
  while not header.endswith(b':'):header+=s.recv(1)
  count=int(header[:-1]);data=b''
  while len(data)<count:data+=s.recv(count-len(data))
  return json.loads(data)
 print('handshake',read())
 seq=0
 def call(name,args):
  global seq
  seq+=1; msg=json.dumps([0,seq,name,args]).encode();s.sendall(str(len(msg)).encode()+b':'+msg);return read()
 print('new session',call('WebDriver:NewSession',{'capabilities':{}}))
 print('install',call('Addon:Install',{'path':str(xpi),'temporary':True}))
 print('navigate',call('WebDriver:Navigate',{'url':'http://127.0.0.1:19335/'}))
 script=\"new FontFace('TestFace','url(data:font/woff2;base64,d09GMg==)'); document.dispatchEvent(new CustomEvent('test-request'));return {fonts:document.documentElement.getAttribute('data-codex-fonts'),hooked:FontFace.toString()};\"
 print('getFontsData',call('WebDriver:ExecuteScript',{'script':script,'args':[],'newSandbox':False,'sandbox':'default','line':1,'filename':'review'}))
finally:
 if s:s.close()
 proc.terminate();proc.wait(timeout=15);site.shutdown();shutil.rmtree(base,ignore_errors=True)
EOF
python /tmp/codex-review-b910-firefox.py" in /home/at/code/chrome/single-file-core
 exited 1 in 0ms:
Traceback (most recent call last):
  File "/tmp/codex-review-b910-firefox.py", line 1, in <module>
    import socket, subprocess, tempfile, time, json, zipfile, pathlib, http.server, threading, shutil
ImportError: No module named pathlib

exec
/run/current-system/sw/bin/zsh -lc 'python3 /tmp/codex-review-b910-firefox.py' in /home/at/code/chrome/single-file-core
 succeeded in 1474ms:
handshake {'applicationType': 'gecko', 'marionetteProtocol': 3}
new session [1, 1, None, {'sessionId': '0a92b16e-1b0f-4fbc-926a-a05d255338ed', 'capabilities': {'acceptInsecureCerts': False, 'browserName': 'firefox', 'browserVersion': '157.0.1', 'platformName': 'linux', 'setWindowRect': True, 'unhandledPromptBehavior': 'dismiss and notify', 'userAgent': 'Mozilla/5.0 (X11; Linux x86_64; rv:157.0) Gecko/20100101 Firefox/157.0', 'moz:buildID': '20261005135250', 'moz:headless': True, 'moz:platformVersion': '6.18.55', 'moz:processID': 831015, 'moz:profile': '/tmp/codex-b910-firefox-mithl2m1/profile', 'moz:shutdownTimeout': 60000, 'pageLoadStrategy': 'normal', 'timeouts': {'implicit': 0, 'pageLoad': 300000, 'script': 30000}, 'strictFileInteractability': False, 'moz:accessibilityChecks': False, 'moz:webdriverClick': True, 'moz:windowless': False, 'proxy': {}}}]
install [1, 2, None, {'value': 'codex-b910-review@test.invalid'}]
navigate [1, 3, None, {'value': None}]
getFontsData [1, 4, None, {'value': {'fonts': '[]', 'hooked': 'function FontFace() {\n    [native code]\n}'}}]

exec
/run/current-system/sw/bin/zsh -lc "command -v fc-match; fc-match -f '%{file}\\n' sans-serif | head -1; node_modules/.bin/eslint core/helper.js processors/frame-tree/content/content-frame-tree.js processors/hooks/content/content-hooks-frames-web.js processors/hooks/content/content-hooks-frames.js test/capture/content-scripts-load.js test/sfz-harness/document-open-hook.js test/sfz-harness/font-face-hook.js test/sfz-harness/intersection-observer-hook.js" in /home/at/code/chrome/single-file-core
 succeeded in 128ms:
/run/current-system/sw/bin/fc-match
/nix/store/16axwy3slr297zzmf8ib6x488flr8wdi-inter-4.1/share/fonts/truetype/Inter.ttc

exec
/run/current-system/sw/bin/zsh -lc "python3 - <<'PY'
p='/tmp/codex-review-b910-firefox.py';s=open(p).read();s=s.replace(\"script=\\\"new FontFace('TestFace','url(data:font/woff2;base64,d09GMg==)'); document.dispatchEvent(new CustomEvent('test-request'));return {fonts:document.documentElement.getAttribute('data-codex-fonts'),hooked:FontFace.toString()};\\\"\", \"script=\\\"const s=document.createElement('script');s.textContent=\\\\\\\"new FontFace('TestFace','url(data:font/woff2;base64,d09GMg==)'); document.documentElement.setAttribute('data-codex-hooked',FontFace.toString()); document.dispatchEvent(new CustomEvent('test-request'));\\\\\\\";document.documentElement.appendChild(s);return {fonts:document.documentElement.getAttribute('data-codex-fonts'),hooked:document.documentElement.getAttribute('data-codex-hooked')};\\\"\")
open(p,'w').write(s)
PY
python3 /tmp/codex-review-b910-firefox.py" in /home/at/code/chrome/single-file-core
 succeeded in 1484ms:
handshake {'applicationType': 'gecko', 'marionetteProtocol': 3}
new session [1, 1, None, {'sessionId': 'd766c9fe-e43a-448e-ab58-d1cbbf8ac2d3', 'capabilities': {'acceptInsecureCerts': False, 'browserName': 'firefox', 'browserVersion': '157.0.1', 'platformName': 'linux', 'setWindowRect': True, 'unhandledPromptBehavior': 'dismiss and notify', 'userAgent': 'Mozilla/5.0 (X11; Linux x86_64; rv:157.0) Gecko/20100101 Firefox/157.0', 'moz:buildID': '20261005135250', 'moz:headless': True, 'moz:platformVersion': '6.18.55', 'moz:processID': 831991, 'moz:profile': '/tmp/codex-b910-firefox-2kj3m0ld/profile', 'moz:shutdownTimeout': 60000, 'pageLoadStrategy': 'normal', 'timeouts': {'implicit': 0, 'pageLoad': 300000, 'script': 30000}, 'strictFileInteractability': False, 'moz:accessibilityChecks': False, 'moz:webdriverClick': True, 'moz:windowless': False, 'proxy': {}}}]
install [1, 2, None, {'value': 'codex-b910-review@test.invalid'}]
navigate [1, 3, None, {'value': None}]
getFontsData [1, 4, None, {'value': {'fonts': '[{"font-family":"TestFace","src":"url(data:font/woff2;base64,d09GMg==)"}]', 'hooked': 'function FontFace() { [native code] }'}}]

exec
/run/current-system/sw/bin/zsh -lc "fc-list -f '%{file}\\n' | head -5; python3 - <<'PY'
p='/tmp/codex-review-b910-browser.mjs'
s=open(p).read().replace(\"import { spawn } from 'node:child_process';\", \"import { spawn, execFileSync } from 'node:child_process';\")
s=s.replace(\"const hook=readFileSync(root+'/processors/hooks/content/content-hooks-frames-web.js','utf8');\", \"const readCode=path=>process.env.BASE?execFileSync('git',['show','b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7:'+path],{cwd:root,encoding:'utf8'}):readFileSync(root+'/'+path,'utf8');\\nconst hook=readCode('processors/hooks/content/content-hooks-frames-web.js');\")
s=s.replace(\"const bridge=readFileSync(root+'/processors/hooks/content/content-hooks-frames.js','utf8').replace\", \"const bridge=readCode('processors/hooks/content/content-hooks-frames.js').replace\")
s=s.replace(\"console.log('iframe cross realm get data',await evaluate('getFontsData(document.querySelector(\\\"iframe\\\").contentDocument)',world));\", \"console.log('iframe cross realm get data',JSON.stringify(await evaluate('getFontsData(document.querySelector(\\\"iframe\\\").contentDocument)',world)));\\nconsole.log('local getFontsData parent',JSON.stringify(await evaluate('getFontsData()',world)));\")
open(p,'w').write(s)
PY
BASE=1 node /tmp/codex-review-b910-browser.mjs" in /home/at/code/chrome/single-file-core
 succeeded in 310ms:
/nix/store/jzqnk3h9iijf18sn82bp921g0wq25g1a-noto-fonts-2026.05.01/share/fonts/noto/NotoKufiArabic.ttf
/nix/store/jzqnk3h9iijf18sn82bp921g0wq25g1a-noto-fonts-2026.05.01/share/fonts/noto/NotoSansOldNorthArabian-Regular.otf
/nix/store/w51v30ahzpd3ng0p16a23mcw29aykwh8-liberation-fonts-2.1.5/share/fonts/truetype/LiberationMono-Regular.ttf
/nix/store/jzqnk3h9iijf18sn82bp921g0wq25g1a-noto-fonts-2026.05.01/share/fonts/noto/NotoSansNagMundari.ttf
/nix/store/jzqnk3h9iijf18sn82bp921g0wq25g1a-noto-fonts-2026.05.01/share/fonts/noto/NotoSerifDisplay.ttf
install hook { result: { type: 'undefined' } }
install bridge isolated { result: { type: 'undefined' } }
fonts setup { result: { type: 'undefined' } }
isolated getFontsData { result: { type: 'object', value: [ [Object] ] } }
iframe cross realm setup { result: { type: 'boolean', value: true } }
iframe cross realm get data {"result":{"type":"object","value":[{"font-family":"Demo","src":"url(data:font/woff2;base64,d09GMg==)"},{"font-family":"CrossRealm","src":"url(data:font/woff2;base64,d09GMg==)"}]}}
local getFontsData parent {"result":{"type":"object","value":[{"font-family":"Demo","src":"url(data:font/woff2;base64,d09GMg==)"},{"font-family":"CrossRealm","src":"url(data:font/woff2;base64,d09GMg==)"}]}}
main open { result: { type: 'undefined' } }
isolated getFontsData reopened { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated open { result: { type: 'object', value: [ [Object], [Object] ] } }
main after isolated open { result: { type: 'undefined' } }
reinstall { result: { type: 'undefined' } }
main write script { result: { type: 'object', value: {} } }

exec
/run/current-system/sw/bin/zsh -lc "python3 - <<'PY'
p='/tmp/codex-review-b910-browser.mjs';s=open(p).read();marker=\"console.log('main write script'\"; i=s.index(marker); j=s.index('\\n}finally',i)
s=s[:i]+'''console.log('start loading doc',await evaluate("'`document.open();document.write('"'<"'!doctype html><html><body>BeforeDynamic</body></html>'"');Promise.resolve().then(()=>({ready:document.readyState,hasAnswer:"'!!probe()}))`));
console.log('"'dynamic write loading',await evaluate("'`const s=document.createElement('"'script');s.textContent=\"globalThis.dynamicReady=document.readyState;globalThis.dynamicScript="'!!document.currentScript;document.write('"'<h1>DynamicWrite</h1>');\";document.body.appendChild(s);Promise.resolve().then(()=>({ready:dynamicReady,script:dynamicScript,body:document.body.innerHTML,answered:"'!!probe()}))`));
'"''' +s[j:]
open(p,'w').write(s)
PY
node /tmp/codex-review-b910-browser.mjs" in /home/at/code/chrome/single-file-core
 succeeded in 318ms:
install hook { result: { type: 'undefined' } }
install bridge isolated { result: { type: 'undefined' } }
fonts setup { result: { type: 'object', value: [ [Object] ] } }
isolated getFontsData { result: { type: 'object', value: [ [Object] ] } }
iframe cross realm setup { result: { type: 'boolean', value: true } }
iframe cross realm get data {"result":{"type":"object","value":[]}}
local getFontsData parent {"result":{"type":"object","value":[{"font-family":"Demo","src":"url(data:font/woff2;base64,d09GMg==)"},{"font-family":"CrossRealm","src":"url(data:font/woff2;base64,d09GMg==)"}]}}
main open { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated getFontsData reopened { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated open { result: { type: 'object', value: [] } }
main after isolated open { result: { type: 'undefined' } }
reinstall { result: { type: 'undefined' } }
start loading doc {
  result: { type: 'object', value: { ready: 'loading', hasAnswer: true } }
}
dynamic write loading {
  result: {
    type: 'object',
    value: {
      ready: 'loading',
      script: true,
      body: "BeforeDynamic<script>globalThis.dynamicReady=document.readyState;globalThis.dynamicScript=!!document.currentScript;document.write('<h1>DynamicWrite</h1>');</script><h1>DynamicWrite</h1>",
      answered: true
    }
  }
}

exec
/run/current-system/sw/bin/zsh -lc "cat processors/compression/compression-display.js; rg 'display\\(|compressionDisplay|compression.display|from .*compression-display' -n processors modules core single-file*.js; find /home/at/code/chrome -maxdepth 1 -type d | head -20; rg 'display\\(|compression\\.display|displayPage' ../SingleFile/src --glob '"'!lib/*'"' -n | head -25; cat processors/compression/compression.js | head -120; git diff --check b910278cd08a93c7d3ec0ab93cf9a65d80c2f5d7" in /home/at/code/chrome/single-file-core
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
}single-file-editor-helper.js:30:import { display } from "./processors/compression/compression-display.js";
processors/compression/compression.js:38:} from "./compression-display.js";
processors/compression/compression-display.js:30:async function display(document, docContent, { disableFramePointerEvents, inPlace } = {}) {
processors/compression/compression-router.js:182:		await display(document, docContent, { inPlace: true });
/home/at/code/chrome
/home/at/code/chrome/SingleFile
/home/at/code/chrome/single-file-core
../SingleFile/src/core/content/content.js:322:		const cancelled = await openFileInfobar.display();
../SingleFile/src/core/common/download.js:254:	const cancelled = await sharePageBar.display(options.selected);
../SingleFile/src/ui/content/content-ui-editor-web.js:352:				await singlefile.helper.display(document, docContent, { disableFramePointerEvents: true });
../SingleFile/src/ui/bg/ui-viewer.js:42:				await singlefile.helper.display(document, docContent);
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

import {
	configure,
	deflateRaw,
	BlobReader,
	TextReader,
	ZipWriter,
	Uint8ArrayReader,
	Uint8ArrayWriter
} from "./../../vendor/zip/zip.js";
import {
	extract
} from "./compression-extract.js";
import {
	display
} from "./compression-display.js";
import {
	router
} from "./compression-router.js";
import {
	DEFAULT_MAX_APPENDED_DATA_LENGTH
} from "./compression-constants.js";

const { Blob, fetch, TextEncoder, DOMParser } = globalThis;

const COMPRESSIBLE_CONTENT_TYPES = ["application/javascript", "application/x-javascript", "application/ecmascript", "application/json", "application/ld+json", "application/manifest+json", "application/xml", "application/xhtml+xml", "application/rss+xml", "application/atom+xml", "image/svg+xml"];
const TEXT_CONTENT_TYPE_PREFIX = "text/";
const NO_COMPRESSION_EXTENSIONS = [".jpg", ".jpeg", ".png", ".apng", ".gif", ".webp", ".avif", ".heif", ".heic", ".jxl", ".pdf", ".woff", ".woff2", ".mp4", ".webm", ".avi", ".mpeg", ".mov", ".ts", ".ogv", ".mp3", ".ogg", ".oga", ".weba", ".m4a", ".aac", ".opus", ".flac"];
const SCRIPT_PATH = "/lib/single-file-zip.min.js";
const EXTRA_DATA_TAGS = [
	["<script type=sfz-data>", "</script>"],
	["<style type=sfz-data>", "</style>"],
	["<noframes>", "</noframes>"],
	["<noembed>", "</noembed>"],
	["<iframe>", "</iframe>"],
	["<xmp>", "</xmp>"],
	["<svg><![CDATA[", "]]></svg>"],
	["<plaintext>", "</plaintext>"]
];
const EMBEDDED_DATA_TAGS = [
	["<!--", "-->"],
	...EXTRA_DATA_TAGS,
];
const DATA_IDENTIFIER = "sfz-data";
const TAG_NAME_TERMINATORS = "\t\n\f\r />";
const EXTRA_DATA_PATTERNS = [
	[["<script"], ["</script", TAG_NAME_TERMINATORS]],
	[["<style"], ["</style", TAG_NAME_TERMINATORS]],
	[["<noframes"], ["</noframes", TAG_NAME_TERMINATORS]],
	[["<noembed"], ["</noembed", TAG_NAME_TERMINATORS]],
	[["<iframe"], ["</iframe", TAG_NAME_TERMINATORS]],
	[["<xmp"], ["</xmp", TAG_NAME_TERMINATORS]],
	[["<![CDATA["], ["]]>"]],
	[["<plaintext"], ["</plaintext", TAG_NAME_TERMINATORS]]
];
const EMBEDDED_DATA_PATTERNS = [
	[["<!--"], ["-->"], ["--!>"], ["<!-", undefined, true]],
	...EXTRA_DATA_PATTERNS,
];
const CRC32_TABLE = new Uint32Array(256).map((_, indexTable) => {
	let crc = indexTable;
	for (let indexBits = 0; indexBits < 8; indexBits++) {
		crc = crc & 1 ? 0xEDB88320 ^ (crc >>> 1) : crc >>> 1;
	}
	return crc;
});
const PNG_IEND_LENGTH = 12;
const PNG_CHUNK_CRC_LENGTH = 4;
const PNG_SIGNATURE_LENGTH = 8;
const PNG_IHDR_LENGTH = 25;
const COMMENT_LENGTH_FIELD_LENGTH = 2;
const MAX_ZIP_COMMENT_LENGTH = 65535;
const PDF_ENTRY_FILENAME = "page.pdf";
const PRESCAN_WINDOW_LENGTH = 1024;
const PNG_TEXT_CHUNK_HEADER_LENGTH = 12;
const PNG_LENGTH_PADDING_LENGTH = 1;
const PNG_ZIP_CHUNK_TYPE_KEYWORD = new Uint8Array([0x74, 0x45, 0x58, 0x74, 0x5a, 0x49, 0x50, 0]);
const MAX_HIDDEN_PNG_CHUNK_LENGTH = 0x2D000000;
const WRAPPER_PATTERN_WINDOW_LENGTH = 12;
const MINIMAL_DOCTYPE = "<!DOCTYPE html>";
const UNHIDDEN_FACE_WARNING_MESSAGE = "SingleFile: the page data contains every HTML tag that could hide an embedded file, the archive was written without its";
const EMBEDDED_IMAGE_LABEL = "PNG image";
const EMBEDDED_PDF_LABEL = "PDF document";
const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50;
const CENTRAL_FILE_HEADER_SIGNATURE = 0x02014b50;
const END_OF_CENTRAL_DIR_SIGNATURE = 0x06054b50;
const ZIP64_END_OF_CENTRAL_DIR_SIGNATURE = 0x06064b50;
const ZIP64_END_OF_CENTRAL_DIR_LOCATOR_SIGNATURE = 0x07064b50;

const browser = globalThis.browser;

const PROCESS_OPTION_NAMES = [
	"createRootDirectory",
	"declareAppendedData",
	"disableCompression",
	"embeddedImage",
	"embeddedPdf",
	"extractDataFromPage",

exec
/run/current-system/sw/bin/zsh -lc "sed -n '20,72p' ../SingleFile/src/ui/bg/ui-viewer.js; sed -n '313,377p' ../SingleFile/src/ui/content/content-ui-editor-web.js; cat single-file-editor-helper.js | tail -40; sed -n '34,59p' processors/index.js; sed -n '60,105p' processors/compression/compression-router.js; rg 'userScript|ON_INIT_USERSCRIPT_EVENT' ../SingleFile/src/core/content/content-bootstrap.js -n | head -20; sed -n '20,60p' ../SingleFile/src/core/content/content-bootstrap.js" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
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
};						filename += ".html";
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
import * as infobar from "./core/infobar.js";
import { getInstance } from "./core/util.js";
import * as zip from "./vendor/zip/zip.js";
import { extract } from "./processors/compression/compression-extract.js";
import { display } from "./processors/compression/compression-display.js";

const util = getInstance();
const helper = {
	serialize(doc, compressHTML) {
		return serializer.process(doc, compressHTML);
	},
	getDoctypeString(doc) {
		return util.getDoctypeString(doc);
	},
	appendInfobar(doc, options, useShadowRoot) {
		return infobar.appendInfobar(doc, options, useShadowRoot);
	},
	extractInfobarData(doc) {
		return infobar.extractInfobarData(doc);
	},
	displayIcon(doc, useShadowRoot, options = {}) {
		return infobar.displayIcon(doc, useShadowRoot, options);
	},
	fixInvalidNesting(document, preventCleanup = false) {
		return util.fixInvalidNesting(document, preventCleanup);
	},
	markInvalidNesting(document) {
		return util.markInvalidNesting(document);
	},
	zip,
	extract,
	display,
	formatFilename,
	INFOBAR_TAGNAME: infobar.INFOBAR_TAGNAME,
	NESTING_TRACK_ID_ATTRIBUTE_NAME: util.NESTING_TRACK_ID_ATTRIBUTE_NAME
};

export {
	helper
};};	const pagesEntry = entries.find(entry => entry.filename == PAGES_FILENAME);
	if (!pagesEntry) {
		throw new Error("Pages data not found");
	}
	const manifest = JSON.parse(await pagesEntry.getData(new zip.TextWriter()));
	const tocEntry = entries.find(entry => entry.filename == TOC_FILENAME);
	const { pages } = manifest;
	const pageTransitions = manifest.pageTransitions || "auto";
	const aliases = new Map(Object.entries(manifest.aliases || {}));
	pages.forEach(page => {
		urlToPath.set(stripFragment(page.url), page.path);
		if (page.originalUrls) {
			page.originalUrls.forEach(url => urlToPath.set(stripFragment(url), page.path));
		}
	});
	attachListeners();
	currentEntryId = getEntryId();
	if (currentEntryId === null) {
		currentEntryId = assignEntryId();
	}
	return renderRoute(true);

	function attachListeners() {
		globalThis.addEventListener("click", interceptClick, true);
		globalThis.addEventListener("auxclick", interceptClick, true);
		globalThis.addEventListener("mouseover", prefetchOnHover, true);
		globalThis.addEventListener("hashchange", onHashChange);
	}

	function onHashChange() {
		navigate().catch(error => globalThis.console.error(error));
	}

	function interceptClick(event) {
		if (event.type == "auxclick" && event.button != 1) {
			return;
		}
		const node = findAnchor(event.target);
		if (node && node.href) {
			const fragment = getFragment(node.href);
			if (fragment && fragment.startsWith(ROUTE_PREFIX) && stripFragment(node.href) == stripFragment(location.href)) {
				return;
			}
			let path = urlToPath.get(stripFragment(node.href));
			if (path === undefined && fragment && stripFragment(node.href) == stripFragment(location.href)) {
				path = currentPath;
229:			if (optionsAutoSave.userScriptEnabled && waitForUserScript) {
238:			if (optionsAutoSave.userScriptEnabled && waitForUserScript) {
280:	if (optionsAutoSave.userScriptEnabled && waitForUserScript) {
 *   notice and a URL through which recipients can access the Corresponding 
 *   Source.
 */

/* global browser, document, location, setTimeout, addEventListener, XMLHttpRequest, Node, DOMParser, Blob, URL, Image, OffscreenCanvas, CustomEvent, TextDecoder */

const MAX_CONTENT_SIZE = 32 * (1024 * 1024);
const ARCHIVE_SCAN_LENGTH = 1024 * 1024;

const singlefile = globalThis.singlefileBootstrap;
const pendingResponses = new Map();

let unloadListenerAdded, optionsAutoSave, tabId, tabIndex, autoSaveEnabled, autoSaveTimeout, autoSavingPage, pageAutoSaved, previousLocationHref, savedPageDetected, compressContent, extractDataFromPageTags, insertTextBody, insertMetaCSP;
singlefile.pageInfo = {
	visitDate: new Date()
};
browser.runtime.sendMessage({ method: "bootstrap.init" }).then(message => {
	optionsAutoSave = message.optionsAutoSave;
	const options = message.options;
	tabId = message.tabId;
	tabIndex = message.tabIndex;
	autoSaveEnabled = message.autoSaveEnabled;
	if (options && options.autoOpenEditor && detectSavedPage(document)) {
		if (document.readyState == "loading") {
			document.addEventListener("DOMContentLoaded", () => openEditor(document));
		} else {
			openEditor(document);
		}
	} else {
		if (document.readyState == "loading") {
			document.addEventListener("DOMContentLoaded", refresh);
		} else {
			refresh();
		}
	}
});
browser.runtime.onMessage.addListener(message => {
	if ((autoSaveEnabled && message.method == "content.autosave") ||
		message.method == "content.maybeInit" ||
		message.method == "content.init" ||
		message.method == "content.openEditor" ||

exec
/run/current-system/sw/bin/zsh -lc "python3 - <<'PY'
p='/tmp/codex-review-b910-browser.mjs';s=open(p).read()
s=s.replace(\"const probe=\", \"const fontURL='data:font/ttf;base64,'+readFileSync('/nix/store/w51v30ahzpd3ng0p16a23mcw29aykwh8-liberation-fonts-2.1.5/share/fonts/truetype/LiberationMono-Regular.ttf').toString('base64');\\nconst probe=\")
s=s.replace(\"globalThis.crossFace=new FontFace('CrossRealm', 'url(data:font/woff2;base64,d09GMg==)');frame.contentDocument.fonts.add(crossFace);globalThis.childDoc=frame.contentDocument;childDoc.fonts.has(crossFace)\", \"globalThis.crossFace=new FontFace('CrossRealm', "'${JSON.stringify('"'url('+fontURL+')')});frame.contentDocument.fonts.add(crossFace);globalThis.childDoc=frame.contentDocument;crossFace.load().then(()=>({present:childDoc.fonts.has(crossFace),loaded:crossFace.status,usable:childDoc.fonts.check('12px CrossRealm')}))\")
s=s.replace(\"'getFontsData(document.querySelector(\\\"iframe\\\").contentDocument)'\", \"'getFontsData(document.querySelector(\\\"iframe\\\").contentDocument).map(face=>face[\\\"font-family\\\"])'\")
s=s.replace(\"console.log('local getFontsData parent',JSON.stringify(await evaluate('getFontsData()',world)));\", \"console.log('local getFontsData parent',JSON.stringify(await evaluate('getFontsData().map(face=>face[\\\"font-family\\\"])',world)));\")
open(p,'w').write(s)
PY
node /tmp/codex-review-b910-browser.mjs; BASE=1 node /tmp/codex-review-b910-browser.mjs; git status --short" in /home/at/code/chrome/single-file-core
 succeeded in 827ms:
install hook { result: { type: 'undefined' } }
install bridge isolated { result: { type: 'undefined' } }
fonts setup { result: { type: 'object', value: [ [Object] ] } }
isolated getFontsData { result: { type: 'object', value: [ [Object] ] } }
iframe cross realm setup {
  result: {
    type: 'object',
    value: { present: true, loaded: 'loaded', usable: true }
  }
}
iframe cross realm get data {"result":{"type":"object","value":[]}}
local getFontsData parent {"result":{"type":"object","value":["Demo","CrossRealm"]}}
main open { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated getFontsData reopened { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated open { result: { type: 'object', value: [] } }
main after isolated open { result: { type: 'undefined' } }
reinstall { result: { type: 'undefined' } }
start loading doc {
  result: { type: 'object', value: { ready: 'loading', hasAnswer: true } }
}
dynamic write loading {
  result: {
    type: 'object',
    value: {
      ready: 'loading',
      script: true,
      body: "BeforeDynamic<script>globalThis.dynamicReady=document.readyState;globalThis.dynamicScript=!!document.currentScript;document.write('<h1>DynamicWrite</h1>');</script><h1>DynamicWrite</h1>",
      answered: true
    }
  }
}
install hook { result: { type: 'undefined' } }
install bridge isolated { result: { type: 'undefined' } }
fonts setup { result: { type: 'undefined' } }
isolated getFontsData { result: { type: 'object', value: [ [Object] ] } }
iframe cross realm setup {
  result: {
    type: 'object',
    value: { present: true, loaded: 'loaded', usable: true }
  }
}
iframe cross realm get data {"result":{"type":"object","value":["Demo","CrossRealm"]}}
local getFontsData parent {"result":{"type":"object","value":["Demo","CrossRealm"]}}
main open { result: { type: 'undefined' } }
isolated getFontsData reopened { result: { type: 'object', value: [ [Object], [Object] ] } }
isolated open { result: { type: 'object', value: [ [Object], [Object] ] } }
main after isolated open { result: { type: 'undefined' } }
reinstall { result: { type: 'undefined' } }
start loading doc {
  result: { type: 'object', value: { ready: 'loading', hasAnswer: false } }
}
dynamic write loading {
  result: {
    type: 'object',
    value: {
      ready: 'loading',
      script: true,
      body: "BeforeDynamic<script>globalThis.dynamicReady=document.readyState;globalThis.dynamicScript=!!document.currentScript;document.write('<h1>DynamicWrite</h1>');</script><h1>DynamicWrite</h1>",
      answered: false
    }
  }
}

exec
/run/current-system/sw/bin/zsh -lc "python3 - <<'PY'
p='/tmp/codex-review-b910-browser.mjs';s=open(p).read()
s=s.replace(\"return data}"'`;", "return data} function fetchProbe(){let answered=false; const listener=()=>answered=true;document.addEventListener('"'single-file-response-fetch-supported',listener);document.dispatchEvent(new CustomEvent('single-file-request-fetch-supported'));document.removeEventListener('single-file-response-fetch-supported',listener);return answered}"'`;")
s=s.replace("console.log('"'main after isolated open',await evaluate('probe()'));\", \"console.log('page hooks fetch-supported after isolated open',await evaluate('fetchProbe()'));\")
open(p,'w').write(s)
PY
node /tmp/codex-review-b910-browser.mjs | grep -A1 'page hooks'; BASE=1 node /tmp/codex-review-b910-browser.mjs | grep -A1 'page hooks'" in /home/at/code/chrome/single-file-core
 succeeded in 804ms:
page hooks fetch-supported after isolated open { result: { type: 'boolean', value: false } }
reinstall { result: { type: 'undefined' } }
page hooks fetch-supported after isolated open { result: { type: 'boolean', value: true } }
reinstall { result: { type: 'undefined' } }

exec
/run/current-system/sw/bin/zsh -lc "rg 'insertFonts\\(' -n core/index.js; sed -n '1875,1920p' core/index.js; sed -n '34,70p' core/index.js; rg 'getRootElementUsedFonts|document.fonts|fonts.forEach' core/helper.js -n | head -20" in /home/at/code/chrome/single-file-core
 succeeded in 0ms:
1197:	insertFonts() {
const EMPTY_URL = /^https?:\/\/+\s*$/;
const NOT_EMPTY_URL = /^(https?:\/\/|file:\/\/|blob:).+/;
const SINGLE_FILE_VARIABLE_NAME_PREFIX = "--sf-img-";
const PARAGRAPH_TAG_NAME = "P";

function normalizeURL(url) {
	if (!url || url.startsWith(DATA_URI_PREFIX)) {
		return url;
	} else {
		return url.split("#")[0];
	}
}

function removeElement(element) {
	if (testSiblingPositionKept(element)) {
		element.replaceWith(createPlaceholderElement(element));
	} else {
		element.remove();
	}
}

function testSiblingPositionKept(element) {
	return Boolean(element.parentElement) && element.parentElement != element.ownerDocument.head;
}

function createPlaceholderElement(element) {
	const placeholderElement = element.ownerDocument.createElementNS(element.namespaceURI, element.localName);
	if (element.localName == "input") {
		placeholderElement.setAttribute("type", "hidden");
	}
	return placeholderElement;
}

function isScriptURI(value) {
	try {
		return new URL(value).protocol == JAVASCRIPT_URI_PROTOCOL;
	} catch {
		return false;
	}
}

function getOnEventAttributeNames(doc) {
	const elements = [doc.body || doc.createElement("div"), doc.createElementNS(SVG_NAMESPACE_URI, "animate")];
	const attributeNames = [];
	elements.forEach(element => {
		for (const propertyName in element) {
const URL = globalThis.URL;

let util;

export {
	getClass
};

function getClass(...args) {
	[util] = args;
	return SingleFileClass;
}

class SingleFileClass {
	constructor(options) {
		this.options = options;
		const ProcessorHelper = getProcessorHelperClass(options, util);
		this.processorHelper = new ProcessorHelper();
	}
	async run() {
		const waitForUserScript = globalThis[util.WAIT_FOR_USERSCRIPT_PROPERTY_NAME];
		if (this.options.userScriptEnabled && waitForUserScript) {
			await waitForUserScript(util.ON_BEFORE_CAPTURE_EVENT_NAME, this.options);
		}
		this.runner = new Runner(this.options, this.processorHelper, true);
		await this.runner.loadPage();
		await this.runner.initialize();
		if (this.options.userScriptEnabled && waitForUserScript) {
			await waitForUserScript(util.ON_AFTER_CAPTURE_EVENT_NAME, this.options);
		}
		await this.runner.run();
	}
	cancel() {
		this.cancelled = true;
		if (this.runner) {
			this.runner.cancel();
		}
331:			getRootElementUsedFonts(win, doc.documentElement, elementsInfo);
1069:function getRootElementUsedFonts(win, element, data) {

codex
All 99 test suites pass, but browser comparisons against the base confirm two regressions: isolated-world document reopening disables listeners, and parent-created fonts used by an iframe are omitted from its capture.

Full review comments:

- [P2] Preserve listener recovery for unwrapped script worlds — /home/at/code/chrome/single-file-core/processors/hooks/content/content-hooks-frames-web.js:154-157
  When a content script reopens the document through its isolated-world `document.open()` or `write()`, the native method bypasses this page-world wrapper. With the MutationObserver fallback removed, no `DOCUMENT_OPEN_EVENT` is emitted, so the document/window listeners remain deleted. Reproduced in Chrome: subsequent `getFontsData()` returns `[]` and fetch-supported requests receive no response, whereas both work at the base commit. Retain a recovery path independent of the page-world method wrappers.

- [P2] Preserve fonts added to documents outside their construction realm — /home/at/code/chrome/single-file-core/core/helper.js:367-367
  If a parent constructs a `FontFace` and adds it to a same-origin iframe's `document.fonts`, the face is recorded only in the parent's map. `processFramesSync()` now requests the iframe's records through `preProcessDoc()`, which returns no record for that loaded, usable font; consequently `insertFonts()` omits it from the saved frame. The base commit retained it during parent-side frame capture. Associate source records with the receiving `FontFaceSet`, rather than assuming the construction realm is the document using the font.
All 99 test suites pass, but browser comparisons against the base confirm two regressions: isolated-world document reopening disables listeners, and parent-created fonts used by an iframe are omitted from its capture.

Full review comments:

- [P2] Preserve listener recovery for unwrapped script worlds — /home/at/code/chrome/single-file-core/processors/hooks/content/content-hooks-frames-web.js:154-157
  When a content script reopens the document through its isolated-world `document.open()` or `write()`, the native method bypasses this page-world wrapper. With the MutationObserver fallback removed, no `DOCUMENT_OPEN_EVENT` is emitted, so the document/window listeners remain deleted. Reproduced in Chrome: subsequent `getFontsData()` returns `[]` and fetch-supported requests receive no response, whereas both work at the base commit. Retain a recovery path independent of the page-world method wrappers.

- [P2] Preserve fonts added to documents outside their construction realm — /home/at/code/chrome/single-file-core/core/helper.js:367-367
  If a parent constructs a `FontFace` and adds it to a same-origin iframe's `document.fonts`, the face is recorded only in the parent's map. `processFramesSync()` now requests the iframe's records through `preProcessDoc()`, which returns no record for that loaded, usable font; consequently `insertFonts()` omits it from the saved frame. The base commit retained it during parent-side frame capture. Associate source records with the receiving `FontFaceSet`, rather than assuming the construction realm is the document using the font.
