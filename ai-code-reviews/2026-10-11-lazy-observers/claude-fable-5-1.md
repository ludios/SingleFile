I found 14 issues in `c349cd4a..f5b3a590`. The two most serious: auto-save can lose frames that reopened their own document, and `build-extension.sh` rebuilds `lib/` from unpatched single-file-core, so the release zip ships without either patch. The two patches apply cleanly to v1.6.28 with `git am`. A temporary rebuild from the patched core matched every committed `lib/` bundle byte for byte, and the three new Deno hook tests pass. Patch-file line numbers refer to `patches/single-file-core/*.patch`.

```json
[
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 80,
    "summary": "content-frame-tree.js no longer re-adds its window 'message' listener after document.open(); the new comment assumes frame scripts are always injected again before a save, but auto-save (content-bootstrap.js autoSavePage -> singlefile.processors.frameTree.getAsync) injects nothing.",
    "failure_scenario": "Auto-save on load or repeat is enabled, and the page has a cross-origin iframe that calls document.open() or document.write() after load (ad safeframes, widgets). That erases the iframe's window listeners, which the MutationObserver used to restore. business.js sends 'content.autosave' without injectScript, so the iframe never answers INIT_REQUEST. After the 5 s TIMEOUT_INIT_REQUEST_MESSAGE the frame is saved empty or from the srcdoc fallback. Manual saves still work only because inject() runs the frame scripts again."
  },
  {
    "file": "patches/single-file-core/README.md",
    "line": 1,
    "summary": "The release build ignores the new patches: build-extension.sh (the package.json 'build' script) runs `npm ci` then `./build.sh`, which rebuilds lib/ from the unpatched single-file-core 1.6.28 in package-lock.json. The source zip also leaves out patches/.",
    "failure_scenario": "Running ./build-extension.sh, as README-BUILD.md says, overwrites the committed patched lib/single-file-*.js with upstream bundles and packages them into singlefile-extension-firefox.zip. The shipped extension silently loses both fixes. README-BUILD.md's claim that the build is 'byte-identical' to the published package is now false, so a reviewer rebuilding from singlefile-extension-source.zip gets different lib/ files."
  },
  {
    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
    "line": 129,
    "summary": "`targetElements` is a strong Set kept in the WeakMap entry of a live observer, so every target that is observed and never unobserved stays alive even after the page detaches and drops it. The browser itself holds IntersectionObserver targets weakly. This contradicts the new comment that recording 'does not keep alive ... a target the page has dropped'.",
    "failure_scenario": "A long-lived observer (lazysizes, a single global lazy-load observer) observes feed items. The page removes off-screen items from the DOM without calling unobserve(). Each removed element and its detached subtree are retained for the life of the page through observersData -> targetElements, which grows without bound on infinite-scroll pages."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 56,
    "summary": "initUserScriptHandler no longer re-adds its window listener for 'single-file-user-script-init' after document.open(). Adding it back when the page is saved does not help, because user scripts dispatch that event once, early.",
    "failure_scenario": "A page (for example a self-extracting SingleFile page) reopens its document via document.open()/write() and only then a user script (Tampermonkey @run-at document-end) dispatches 'single-file-user-script-init'. No listener is present, so `_singleFile_waitForUserScript` is never set. Captures with userScriptEnabled then skip the user script's before/after-capture hooks."
  },
  {
    "file": "src/ui/content/content-ui.js",
    "line": 141,
    "summary": "The Escape listeners are now added at save time instead of at document_start, so they come after the page's own window capture-phase keydown/keyup listeners.",
    "failure_scenario": "A page with `window.addEventListener('keydown'/'keyup', h, true)` that calls stopImmediatePropagation() on Escape (modal libraries, video players, editors) now blocks SingleFile's listener, so Esc no longer cancels the save. Page handlers that check event.defaultPrevented also now see an unprevented Escape and act on it (close dialogs, exit fullscreen) during the save, which the old first-registered listener prevented."
  },
  {
    "file": "src/ui/content/content-ui.js",
    "line": 123,
    "summary": "On the content.capture path the listeners are only removed if processPage reaches its success branch, so the new 'removed when the save ends' guarantee does not hold when a capture fails.",
    "failure_scenario": "captureTab sends 'content.capture'. processor.run() or getPageData() throws, and capturePage's finally block does not call ui.onEndPage(). The keydown/keyup listeners stay registered and bootstrap.cancelSave stays set, so every later Escape on the page is preventDefault()'d and stopPropagation()'d."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 158,
    "summary": "init() now runs inside the hooked open()/write()/writeln() try block, so an exception from re-adding listeners is rethrown to the page's own document.open()/write() call even though the native call succeeded. Errors in the old MutationObserver callback were only reported.",
    "failure_scenario": "A page or framework wraps EventTarget.prototype.addEventListener, and the wrapper throws for one of SingleFile's event names (or for document). The page's document.write(html) after load now throws, its remaining script stops, and the page breaks only when SingleFile is installed. Wrapping init() in its own try/catch would avoid this."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 158,
    "summary": "write()/writeln() detect a reopen only by documentElement identity, so an implicit reopen goes unnoticed when documentElement was already null before the call.",
    "failure_scenario": "A page removes its root (`document.removeChild(document.documentElement)`) and later calls `document.write('')` or `document.write('<!DOCTYPE html>')` after parsing ended. The implicit open() erases the page-world listeners, but documentElement is null both before and after, so init() is skipped. Later captures get no fetch, fonts, worklets or deferred-content answers from the page world."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 269,
    "summary": "getFontSource recognizes a raw buffer only with `source instanceof ArrayBuffer` against the page realm's ArrayBuffer, so an ArrayBuffer from another realm is stored as is and serialized by JSON.stringify as {}.",
    "failure_scenario": "A page builds `new FontFace('X', iframe.contentWindow-created ArrayBuffer)` (same-origin iframe realm). ArrayBuffer.isView is false and instanceof fails, so the raw buffer is kept. onGetFontsRequest emits src: {}, and the saved page gets a broken @font-face src instead of a data: URI."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 187,
    "summary": "The FontFace wrapper this patch touches still builds `new origFontFace(...)` and ignores new.target. Patch 0002 fixes exactly this for IntersectionObserver with Reflect.construct.",
    "failure_scenario": "`class MyFace extends FontFace { load2() {} }`, then `new MyFace(...)` returns a plain native FontFace without MyFace.prototype, so `face.load2` is undefined and `face instanceof MyFace` is false on every page where the hook is installed."
  },
  {
    "file": "patches/single-file-core/0001-stop-observing-the-document-before-a-capture.patch",
    "line": 378,
    "summary": "getFontsData()/getWorkletsData() now JSON-serialize and re-parse the whole page-world font table, including base64 binary fonts, on every preProcessDoc call. The old code returned the stored objects.",
    "failure_scenario": "A page with N same-origin iframes is processed by processFramesSync, where each getFrameData -> preProcessDoc requests the top document's fonts again. The same multi-MB base64 payload is stringified and parsed N+1 times per capture, and N+1 copies are held in memory."
  },
  {
    "file": "src/ui/content/content-ui.js",
    "line": 136,
    "summary": "Passing cancelSave through globalThis.singlefileBootstrap.cancelSave is now pointless: the only reader is cancelSaveKeyListener in this same module.",
    "failure_scenario": "Extra global state and the `bootstrap &&` checks survive only because of the removed cross-bundle listener. A module-level `let cancelSave` set and cleared in setCancelSaveShortcut does the same job with less code."
  },
  {
    "file": "patches/single-file-core/0002-record-intersection-observers-without-retaining-them.patch",
    "line": 145,
    "summary": "hookIntersectionObserverMethod and hookDocumentOpen (patch 0001) duplicate the same prototype-method wrapper code: apply native, then a callback, rewrite the stack on throw, fake toString, name and length.",
    "failure_scenario": "Two near-identical blocks were added in the same series and already differ (only one sets `length`). A single hookPrototypeMethod(prototype, name, afterCall) helper would remove about 20 lines and keep the fake-native details consistent."
  },
  {
    "file": "src/ui/content/content-ui.js",
    "line": 1,
    "summary": "This file now contains LLM-authored code but lacks the provenance header that AGENTS.md requires. The same applies to the new test files in the patches (document-open-hook.js, intersection-observer-hook.js, content-scripts-load.js).",
    "failure_scenario": "AGENTS.md rule: 'Files with any LLM-authored code (not counting mechanistic sed-like changes) begin with a comment like `// Model-output: <model name>`'. Line 1 is the upstream `/*` license header with no Model-output line, even though commit ad32ee05 is Co-Authored-By Claude Opus 5.5. These commits came before AGENTS.md was added in this range, so this may be intentional."
  }
]
```
