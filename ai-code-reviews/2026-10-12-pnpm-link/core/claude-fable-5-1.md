```json
[
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 155,
    "summary": "The check that decides whether write()/writeln() reopens the document (`readyState != \"loading\" || !currentScript`) misses one case: a script-inserted inline <script> that runs while the page is still loading, from a timer or event handler, has a currentScript but no parser insertion point, so its write() reopens the document without being announced.",
    "failure_scenario": "Reproduced in Chrome 155. While a slow parser-blocking script holds the page in 'loading', a setTimeout appends `<script>document.write('<p>x</p>')</script>`. The body is replaced, 0 announcements fire, and the page-world FETCH_SUPPORTED request is never answered again. Every SingleFile listener in every world (page hooks, the frame-tree 'message' listener, the user-script listener) stays gone for the rest of the page's life. Re-adding listeners is idempotent, so announcing every write()/writeln() would remove the guess."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 140,
    "summary": "The page world re-adds its listeners only through its own DOCUMENT_OPEN_EVENT listener, which open() itself erases. After a single missed announcement the page world never recovers, even when a later open() is announced correctly. The hook already has `init` in its closure and could call queueMicrotask(init) directly when `this == document`.",
    "failure_scenario": "Reproduced in Chrome 155. After the unannounced reopen above, the page later runs `document.open(); document.write(...); document.close()` from a timer. The hook dispatches the announcement, but no page-world listener is left to receive it, so the FETCH_SUPPORTED request stays unanswered. Fonts, worklets, adopted stylesheets, fetch-through-page and deferred loading are all lost for the capture."
  },
  {
    "file": "processors/frame-tree/content/content-frame-tree.js",
    "line": 106,
    "summary": "The extension world's frame-tree and user-script listeners now come back after a reopen only if the page-world hook is installed in that same realm and announces the call. The removed MutationObservers worked without it.",
    "failure_scenario": "Firefox before 128 ignores `\"world\": \"MAIN\"`, so the hook runs in the isolated sandbox and never sees the page's document.open(). Other cases: a same-origin parent reopening a sandboxed (no allow-scripts) frame, or calling a frame prototype captured before the hook ran. In each case the frame's 'message' listener is erased and never re-added, so parent frame-tree init requests and autosave time out for that frame."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 157,
    "summary": "The announcement calls `this.dispatchEvent` and reads `this.readyState` / `this.currentScript` through the document. Named elements override all three on Document ([LegacyOverrideBuiltIns]), so page markup can make the announcement throw (the error is swallowed) or be skipped.",
    "failure_scenario": "Reproduced in Chrome 155. A page containing `<img name=\"dispatchEvent\">` calls document.open() after load. `this.dispatchEvent` is the img element, the TypeError is swallowed, nothing is announced, and the listeners are lost (answered=false). `<form name=\"currentScript\">` likewise stops every write() while loading from being announced. Calling the captured `EventTarget.prototype.dispatchEvent` and the Document.prototype getters would avoid this."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 507,
    "summary": "Font records are keyed by a JSON string of the descriptors read when the face is constructed, and delete() rebuilds that key from the face's current descriptors. FontFace attributes are writable, so a face changed after construction is saved with stale descriptors and can no longer be removed by delete().",
    "failure_scenario": "`const f = new FontFace('A','url(a.woff2)'); f.weight = '700'; document.fonts.add(f); document.fonts.delete(f);` The record keyed `{\"font-family\":\"\\\"A\\\"\"}` survives because delete() computes a key that includes font-weight:700. The deleted face is still inserted into the saved page, and before deletion it was saved without font-weight. Keying the records by the FontFace object and reading descriptors at request time would fix both."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 706,
    "summary": "All worklets (and all fonts) now travel in one CustomEvent detail. Chrome structured-clones that detail across worlds, so one entry that cannot be cloned makes the whole detail null and drops every entry. Before, each entry had its own event and only the bad one was lost.",
    "failure_scenario": "`CSS.paintWorklet.addModule('w.js', { credentials: 'omit', log() {} })` stores the raw options object, which holds a function. The isolated world reads `event.detail` as null, so getWorkletsData() returns [] and every paint worklet is missing from the save. The same happens to fonts when a non-binary FontFace source is an object with a toString (getFontSource returns it unchanged)."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames.js",
    "line": 74,
    "summary": "requestPageData replaces `data` with each response instead of merging them. When more than one page-world hook instance answers, the instance installed last wins, and it only knows the fonts and worklets created after it was installed.",
    "failure_scenario": "The hook is injected twice into a page, for example once at document_start and again by a CLI or programmatic re-injection. Fonts created between the two injections exist only in the first instance's map. The second instance answers last, so getFontsData() drops them. The old shared content-world map merged events from both instances."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 534,
    "summary": "The IntersectionObserver hook is now installed only when WeakRef and FinalizationRegistry exist. On engines without them, observers are no longer recorded at all, where the previous version recorded them.",
    "failure_scenario": "Safari before 14.1, Chrome before 84 or Firefox before 79: loadDeferredContentStart finds no observers, so images and content lazy-loaded through IntersectionObserver are no longer triggered and the save is missing them."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 176,
    "summary": "The new generic hookMethod wrapper now also covers document.open/write/writeln and the IntersectionObserver methods. Its catch block assumes the thrown value is an Error with a string `stack`, so a non-Error thrown by the native call is replaced by an unrelated TypeError.",
    "failure_scenario": "`document.write({ toString() { throw 'abort'; } })` should rethrow the string 'abort' to the page's catch. Instead `error.stack.trim()` throws 'Cannot read properties of undefined', which changes the page's control flow."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 473,
    "summary": "In the addModule hook this diff touched, `new URL(moduleURL, document.baseURI)` runs after the native addModule has already returned a promise. For an invalid URL it throws synchronously, so the page gets a sync TypeError instead of the native rejected promise.",
    "failure_scenario": "`CSS.paintWorklet.addModule('http://[bad').catch(handle)`: native addModule returns a rejected promise, then the hook's URL constructor throws. The exception escapes before `.catch` is attached, and the page's error handling breaks."
  },
  {
    "file": "test/sfz-harness/document-open-hook.js",
    "line": 122,
    "summary": "The test 'adding the listeners back cannot make the page's call throw' cannot fail. open() adds no listener synchronously, and `failToListen` is reset before the microtask in which init() runs, so a re-init that throws is never exercised.",
    "failure_scenario": "If init() started propagating an addEventListener failure, or open() started re-adding listeners synchronously and threw, this check would still pass. It gives false assurance about the behaviour it names."
  },
  {
    "file": "test/capture/dom.js",
    "line": 2,
    "summary": "The rewritten header comment says content-hooks-frames.js 'captures Document, which it checks before asking the page world'. The final code removed the `Document` capture and checks `typeof doc.dispatchEvent` instead.",
    "failure_scenario": "Maintainers reading the harness are told a global must exist for a reason that is no longer true. They may keep or add a `Document` stub that nothing uses, or misread how requestPageData decides whether to ask."
  },
  {
    "file": "processors/frame-tree/content/content-frame-tree.js",
    "line": 55,
    "summary": "The DOCUMENT_OPEN_EVENT string is duplicated here instead of being exported from content-hooks-frames.js, the module that already exports the page-world event names other content modules use (LOAD_IMAGE_EVENT, IMAGE_LOADED_EVENT, consumed by content-lazy-loader).",
    "failure_scenario": "The event name now lives in three files (the page hook, this file and the tests). A rename in the page-world hook that misses this copy would silently stop the frame tree from re-adding its listeners after a reopen, and no type or import error would flag it."
  }
]
```

I confirmed the top two findings, and the `dispatchEvent` one in fourth place, in headless Chrome 155. I loaded the page-world hook into real pages and checked whether it still answered requests after the document was reopened.

The other findings come from reading the code. I couldn't check the extension-world parts in a browser because this branded Chrome won't load unpacked extensions, so those are unconfirmed.

The four new test files pass. I couldn't run eslint because it isn't installed here.
