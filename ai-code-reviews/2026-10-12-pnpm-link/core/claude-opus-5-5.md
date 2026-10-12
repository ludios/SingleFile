```json
[
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 507,
    "summary": "The page world records faces under a key built from their descriptors, so document.fonts.delete(oldFace) also removes the record of a newer, still-used face with the same descriptors.",
    "failure_scenario": "A page hot-swaps a font: new FontFace(\"Brand\",\"url(v1.woff2)\") is added, then new FontFace(\"Brand\",\"url(v2.woff2)\") is added (same key, so the record now holds v2), then document.fonts.delete(oldFace). The hook deletes the key, so the v2 face is still in document.fonts and used on the page but is missing from the saved page. The same happens when delete() is called on a face that was never added (the native call returns false and the record is still dropped). Keying the records by FontFace identity would fix this."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 155,
    "summary": "The test for whether write()/writeln() will reopen the document gives the wrong answer for an inline classic script inserted dynamically while the document is loading. That call reopens the document but is not announced, and nothing recovers the erased listeners; the old MutationObserver did.",
    "failure_scenario": "During loading, a timer appends <script>document.write('x')</script>. readyState is \"loading\" and currentScript is set to that script, so the hook does not announce. But the insertion point is undefined and the ignore-destructive-writes counter is 0 (inline script), so the spec calls open(), which erases every listener in every world. The page-world fetch, fonts and adopted-stylesheet listeners, the deferred-content listeners and the frame-tree 'message' listener are lost for good, and the next save of that frame silently degrades."
  },
  {
    "file": "processors/frame-tree/content/content-frame-tree.js",
    "line": 102,
    "summary": "The frame tree now restores its 'message' and user-script listeners only when the page-world hook announces a reopen. A reopen through a method the hook did not wrap is no longer recovered, whereas the removed isolated-world MutationObserver did not depend on the page world.",
    "failure_scenario": "Example 1: a script takes a clean write from an iframe where the MAIN-world hook did not run (e.g. sandbox=\"allow-same-origin\" without allow-scripts) and calls cleanWrite.call(document, html) after load. Example 2: a browser that ignores \"world\": \"MAIN\" (Firefox < 128) runs the hook in the isolated world, so page calls are never intercepted. In both cases the reopen erases onMessage, the frame never answers INIT_REQUEST, and auto-save, which injects nothing, saves the frame empty or from the srcdoc fallback after the 5 s timeout."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 419,
    "summary": "Page observer callbacks are invoked inside a bare forEach, so one callback that throws on the synthetic entries aborts the loop and every later observer is never called.",
    "failure_scenario": "The first recorded observer's callback reads a property the plain-object entry lacks (or the page's own bug throws). The listener exits and later lazy-loaders (images, iframes, infinite lists) are never triggered, so their content is missing from the save. Each call should be wrapped in try/catch."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 714,
    "summary": "Font descriptors are copied once, at construction, so later attribute changes (family, weight, unicodeRange, display) are not reflected, and delete() computes a different key and leaves the stale record in place.",
    "failure_scenario": "const f = new FontFace(\"A\", buf); f.family = \"B\"; document.fonts.add(f). The save emits @font-face{font-family:A;...}, so text styled with B loses the font. A later document.fonts.delete(f) uses the key for B, so the A record survives. Keeping the FontFace objects (weakly) and reading their attributes and document.fonts.has(face) when a capture asks would fix this and the collision above."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 139,
    "summary": "Each write()/writeln() after open() is announced (readyState is \"loading\" and currentScript is null), and each announcement queues re-init microtasks in every world without coalescing them.",
    "failure_scenario": "A parent script builds an iframe with doc.open() followed by 10,000 doc.write(line) calls. That is 10,000 CustomEvent dispatches and about 20,000+ microtasks, each re-adding about 20 page-world listeners plus 3 per frame-tree copy (hundreds of thousands of addEventListener calls), and with a non-deduplicating addEventListener wrapper on the page, duplicate SingleFile handlers pile up. A pending flag, or tracking open/close state, would coalesce these."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames.js",
    "line": 74,
    "summary": "requestPageData overwrites `data` on every response, so when two hook instances live in one document, only the last-registered (newest) hook's partial record is kept.",
    "failure_scenario": "Firefox re-injects manifest content scripts, including the MAIN-world hook, into open tabs on extension update, and the old hook stays in the page. Both answer single-file-request-get-fonts, and the newer one, which answers last, has only faces created after it loaded. Fonts created earlier are dropped from the save, whereas the old per-face events merged both hooks' records."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 702,
    "summary": "All fonts (and all worklets) now travel in one event detail. In Chrome, a detail read from another world is structured-cloned with errors swallowed, so a single value that cannot be cloned turns the whole answer into null.",
    "failure_scenario": "A page passes a non-string, non-buffer object as a FontFace source (getFontSource returns it unchanged at line 740), or worklet options that hold a function or a DOM object. event.detail is null in the extension's world, `event.detail || []` gives [], and every scripted font or worklet of the page is lost, not just the bad one. Storing String(source) and sanitising the options would avoid it."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 176,
    "summary": "hookMethod's catch assumes the thrown value is an Error with a string stack, and the new document.open/write/writeln hooks now route page exceptions through it.",
    "failure_scenario": "Under Trusted Types enforcement, a page's default policy whose createHTML does `throw \"blocked\"` makes document.write(str) throw a string. `error.stack.trim()` then throws a TypeError, which replaces the page's own exception and breaks its catch logic."
  },
  {
    "file": "test/sfz-harness/document-open-hook.js",
    "line": 165,
    "summary": "nextMicrotask() actually waits a full task (setTimeout 0), so neither this suite nor content-scripts-load.js can tell whether listeners are restored in a microtask or later.",
    "failure_scenario": "If re-init is changed to setTimeout/requestIdleCallback, every check still passes, but a postMessage INIT_REQUEST or a capture request that arrives between the reopen and the deferred re-init is lost."
  },
  {
    "file": "test/capture/dom.js",
    "line": 3,
    "summary": "The new comment says content-hooks-frames.js captures Document and checks it before asking the page world, but this change removed both the Document capture and the instanceof check (it now checks typeof doc.dispatchEvent).",
    "failure_scenario": "A maintainer trusts the comment and keeps or adds a Document global in the test setup, or misreads why the harness reports no fonts, and debugs the wrong guard."
  },
  {
    "file": "processors/hooks/content/content-hooks-frames-web.js",
    "line": 503,
    "summary": "Reuse: the change adds a generic hookMethod, but the wrappers it also edits (document.fonts.delete, document.fonts.clear, CSS.paintWorklet.addModule), and the CSSStyleSheet and attachShadow ones, still hand-copy the same try/apply/stack-rewrite/toString/setFunctionName code.",
    "failure_scenario": "Around 8 copies of the same wrapper code must be kept in sync, for example when fixing the non-Error stack bug or the length/prototype fidelity; hookMethod(target, name, hook) could cover them all."
  }
]
```

I reviewed the three commits from git (`git show 5a4cb96:...`) because the working tree moved during the review: HEAD is now b6bfe92, which renames the sources to `.ts`, and there are uncommitted changes. All lines above refer to 5a4cb96. I changed nothing.

At 5a4cb96, the four hook suites (document-open, font-face, intersection-observer, adopted-stylesheets) and `capture/content-scripts-load` plus the `capture/frame*` suites pass. I could not run ESLint because it is not installed locally. No CLAUDE.md applies to this repository.
