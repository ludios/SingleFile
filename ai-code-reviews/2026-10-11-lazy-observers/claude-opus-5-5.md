I reviewed `c349cd4a..f5b3a590`. The committed `lib/` bundles rebuild byte-for-byte from v1.6.28 plus the two patches. The new Deno suites, `node --test` and `eslint src` all pass.

I checked three behaviours in headless Firefox against the committed `lib/single-file-hooks-frames.js`:
- **Listeners and reopen:** extension-world listeners on `document` and `window` are erased when the page calls `document.write()` after load. The page-world hook still answers afterwards. Listeners on `document.fonts` survive the reopen.
- **Prototype.js-style `Array.from`:** with it in place, the fonts response is `"[]"`, so the fonts are lost.
- **`Array.prototype.toJSON`:** with one defined, `JSON.parse` of the fonts response gives a string, not an array.

```json
[
  {
    "file": "patches/single-file-core/README.md",
    "line": 1,
    "summary": "The committed lib/ bundles now depend on locally patched single-file-core, but build-extension.sh still runs `npm ci` and `./build.sh`, which rebuild lib/ from the unpatched registry single-file-core 1.6.28 (pinned in package-lock.json). The source zip also leaves out patches/.",
    "failure_scenario": "Packaging with ./build-extension.sh overwrites the patched bundles, so the shipped zip silently loses both core patches. An AMO reviewer rebuilding from the source zip gets bundles that differ from the committed ones, which breaks README-BUILD.md's 'Everything else is byte-identical' claim. Nothing in the build applies the patches, and the patches are not in the source archive."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 383,
    "summary": "requestPageData returns whatever JSON.parse gives for the page-world reply without checking Array.isArray. The JSON is now built in the page world with the page's own Array.prototype, so a page that defines Array.prototype.toJSON makes fonts/worklets a string, and insertFonts / processWorklets then throw.",
    "failure_scenario": "Prototype.js 1.6.x defines Array.prototype.toJSON. JSON.stringify([]) then yields \"\\\"[]\\\"\", which parses to the string \"[]\" (length 2). core/index.js insertFonts runs `this.options.fonts.forEach` and processWorklets runs `this.options.worklets.map`. Both steps are unconditional, so every save of such a page fails with a TypeError. Confirmed in Firefox: the parsed reply is a string. Before the patch both lists were built in the isolated world and were always arrays."
  },
  {
    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
    "line": 55,
    "summary": "The page-world hook now uses the page's Array.from on a Set and on Map iterators: Array.from(observers), Array.from(observer.targetElements), Array.from(fontFaces.values()) and Array.from(worklets.values()). Pages that replace Array.from get empty arrays. The old code used spread for observers, and did the font/worklet Array.from in the isolated world.",
    "failure_scenario": "Prototype.js (1.6 and 1.7, e.g. Magento 1 stores) sets `Array.from = $A`, and $A returns [] for anything without a length. When deferred content is loaded, no IntersectionObserver callback is ever invoked, so lazy images are not loaded. Fonts created with the FontFace API and paint worklets are also silently left out of the save. Confirmed in Firefox: the fonts reply was \"[]\" after creating a face."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 81,
    "summary": "With the MutationObserver gone, a frame whose document is reopened loses its extension-world frame-tree 'message' listener. The comment says frame scripts injected at save time add it back, but auto-save (content.autosave from business.js runTask, and the unload auto-save in content-bootstrap) never injects scripts.",
    "failure_scenario": "Auto-save is enabled, and a cross-origin iframe calls document.open(), or document.write() after it finished loading. The top window's bootstrap frameTree.getAsync posts INIT_REQUEST to the frame, but no listener answers. The capture waits TIMEOUT_INIT_REQUEST_MESSAGE (5 s) and saves the srcdoc fallback or an empty frame. Before, the MutationObserver re-added the listener."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 54,
    "summary": "initUserScriptHandler no longer re-adds its window listener for single-file-user-script-init after document.open() or a reopening write() erases it, so a user script that announces itself after the page rewrites its document is never registered.",
    "failure_scenario": "A page rewrites itself with document.open/write after load (for example a self-extracting SingleFile page), and a Tampermonkey script at document-idle then dispatches 'single-file-user-script-init'. Nothing receives it, so _singleFile_waitForUserScript is never set and the script's before/after-capture hooks never run. Re-injecting at save time re-adds the listener only after the one-shot event has already fired. Auto-save never re-adds it."
  },
  {
    "file": "src/ui/content/content-ui.js",
    "line": 141,
    "summary": "The Escape-to-cancel capture listeners are now added on window when the save starts, after the page's own window capture-phase key listeners, instead of at document_start before any page script. The page's handlers now run first.",
    "failure_scenario": "A page (editor, video player or modal library) has a window keydown/keyup capture listener that calls stopImmediatePropagation on Escape. SingleFile's listener never fires, so Escape no longer cancels the save. On other pages the page's own Escape action (closing a dialog, leaving fullscreen) now runs before SingleFile calls preventDefault, whereas before SingleFile saw the key first."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 157,
    "summary": "hookDocumentOpen only sees reopens that go through this realm's wrapped methods called on this realm's document. A reopen through another realm's method, or a write() that leaves documentElement null, erases the page-world listeners and never restores them.",
    "failure_scenario": "Case 1: a parent page calls `Document.prototype.write.call(iframe.contentDocument, html)` after the iframe has loaded. The parent's wrapper sees `this != document` and skips init(), and the iframe's wrapper is never called. Case 2: an earlier MAIN-world script cached the native write. Case 3: write('') or write('<!--x-->') on a document whose root was removed, so the document is reopened but null == null. In all three, deferred-content loading, page fetch, fonts and worklets get no answer in later captures. The old observer covered every case."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 370,
    "summary": "getFontsData()/getWorkletsData() always dispatch on the module-level document, never on the doc passed to preProcessDoc. Same-origin frames read synchronously by processFramesSync therefore get the top window's fonts and worklets instead of their own. The new request/response design makes dispatching on `doc` a one-line fix.",
    "failure_scenario": "A same-origin iframe creates a FontFace with an ArrayBuffer source. getFrameData(frameDoc) -> preProcessDoc(frameDoc) -> getFontsData() asks the top document, so the frame's font is missing from its saved content and the top's fonts are inserted instead. Each such frame also gets its own JSON copy of the top's fonts, including base64 font data. The bug predates this patch."
  },
  {
    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
    "line": 129,
    "summary": "Each observer's targetElements Set holds its targets strongly for as long as the observer lives. Elements a page removes from the DOM without calling unobserve() are therefore kept alive, although Gecko's native IntersectionObserver holds its targets weakly.",
    "failure_scenario": "On an infinite or virtualised feed whose long-lived lazy-load observer observes every new item and drops old nodes without unobserve(), every detached node stays reachable through observersData for the life of the page, on every page whether or not it is saved. This contradicts the commit's claim that 'what the page drops is released'."
  },
  {
    "file": "src/core/content/content.js",
    "line": 233,
    "summary": "capturePage never calls ui.onEndPage when processPage throws, so the Escape listeners that now exist only 'while a save can be cancelled' stay registered, and bootstrap.cancelSave stays set.",
    "failure_scenario": "A content.capture task fails (for example processor.run() throws). The window keydown/keyup capture listeners stay, so every later Escape on that page is preventDefault'ed and stopPropagation'ed, and each keyup sends 'downloads.cancel' to the background. Only savePage's finally calls onEndPage."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 269,
    "summary": "getFontSource detects ArrayBuffer with a realm-bound instanceof, so an ArrayBuffer from another realm is stored as-is and serialises to {}. Separately, the FontFace wrapper this patch rewrites still ignores new.target, unlike the IntersectionObserver fix.",
    "failure_scenario": "Code runs `new FontFace('X', iframe.contentWindow.someArrayBuffer)` (or a buffer from a same-origin frame's fetch). JSON.stringify turns the stored source into {}, so insertFonts writes `src:[object Object]` and the font is lost. Separately, `class F extends FontFace {}` instances are not instanceof F."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 145,
    "summary": "Altitude: wrapping Document.prototype.open/write/writeln on every page fixes the symptom (listeners on document are erased) rather than the channel. document.open() does not erase listeners on non-node EventTargets such as document.fonts.",
    "failure_scenario": "Three hot, page-visible DOM methods are wrapped on every page, which can be detected and has the gaps listed above (other-realm calls, cached native references). Verified in Firefox: a listener on document.fonts survives document.write() after load, and document.fonts is the same object. Moving the page-world request listeners to document.fonts would remove hookDocumentOpen and its edge cases entirely."
  },
  {
    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
    "line": 74,
    "summary": "The IntersectionObserver hook is installed, and records observers and targets, in every frame, but loadDeferredContentStart only ever calls observers when `globalThis.window == globalThis.window.top`.",
    "failure_scenario": "Every subframe on every page (ads, embeds) pays for the wrapped constructor, the WeakRef and FinalizationRegistry entries, and the prototype method wrappers, and keeps its targets alive in targetElements, all for data that is never read. Install the hook only in the top window."
  },
  {
    "file": "src/ui/content/content-ui.js",
    "line": 138,
    "summary": "Simplification: globalThis.singlefileBootstrap.cancelSave is now written and read only by content-ui.js (no bundle reads it any more), and the listener exists only while it is set. The shared global and the `bootstrap && bootstrap.cancelSave` re-check are redundant.",
    "failure_scenario": "The cancel callback lives in state shared across bundles, and the listener repeats a guard the add/remove pairing already guarantees. A module-local `let cancelSaveCallback` holding the callback would do the same job with less coupling."
  },
  {
    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
    "line": 145,
    "summary": "Reuse: hookIntersectionObserverMethod and hookDocumentOpen (patch 0001) each re-implement the same wrapper boilerplate: walk to the method, try/apply/catch with stack rewriting, a toString override, setFunctionName, and here a length fix. One generic hookMethod(prototype, name, onCall) helper could cover both.",
    "failure_scenario": "Two near-identical wrapper builders now sit beside the existing CSSStyleSheet and attachShadow copies, and they have already drifted (only one preserves `length`). Every future fix to the disguise logic has to be made in several places."
  }
]
```
