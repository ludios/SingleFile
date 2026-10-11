I found substantial serialization defects, including several in the default optimization paths—not just performance opportunities.

**[Full review: 40 finding groups, source locations, reproductions, and repair directions](sandbox:/mnt/data/SingleFile-code-review.md)**

**[Runnable evidence package](sandbox:/mnt/data/SingleFile-review-evidence.zip)** — probes, recorded results, original-test logs, an invariant checker, source excerpts, and source hashes. The [structured findings register](sandbox:/mnt/data/singlefile-review/findings.json) is also available separately.

The review targets your uploaded **single-file-core 1.5.121** snapshot. Worktrees and generated distribution code were excluded. I concentrated on the serialization pipeline, resource collection and rewriting, CSS/HTML/font optimization, DOM and CSSOM capture, compressed-page reconstruction, and the extension’s fetch/download transport.

**Thirty-nine finding groups have executable demonstrations; one is a source-backed resource-budget risk.** A fresh harness run reproduced **50 failed preservation checks and eight passing controls**. Separately, all **14 existing test suites passed under a Node compatibility shim, producing 268 PASS lines**.

The most important findings follow. Paths below are relative to `single-file-core/` unless prefixed with `SingleFile/`; finding IDs correspond to the full report.

## 1. The unused-CSS optimizer deletes declarations that actually win

**F01–F04 — High priority; `removeUnusedStyles` is enabled by default.**

These are browser-observed rendering changes after running the source core and reparsing its output:

| Fixture                                                  | Before capture | After reopening |
| -------------------------------------------------------- | -------------: | --------------: |
| Scoped rule competing with a more-specific unscoped rule |           Blue |             Red |
| Closer scope competing with a later, more distant scope  |            Red |            Blue |
| Parent-layer declaration competing with a nested layer   |            Red |            Blue |
| Two distinct anonymous layers                            |           Blue |             Red |
| Layer-order declaration inside inactive `@media`         |            Red |            Blue |
| `revert-layer` depending on an earlier declaration       |            Red |           Black |
| Valid fallback followed by an invalid declaration        |            Red |           Black |

There are several independent root causes.

**Scope specificity and proximity are conflated.**
`modules/css-specificity.js:142–168` adds a class-level specificity increment for scoped rules. Meanwhile, the comparison in `modules/css-rules-minifier.js:722–751` has no per-element scoping-proximity step. A scope boundary does not itself add selector specificity; proximity is a separate cascade criterion. ([W3C][1])

**The layer representation is insufficient.**
`modules/css-rules-minifier.js:768–805` mishandles parent-versus-nested precedence. Anonymous layers share a placeholder instead of distinct identities, and conditional layer declarations can affect ordering outside their active context. Distinct anonymous layers and the ordering of direct declarations relative to nested layers are significant cascade semantics. ([CSS Working Group Drafts][2])

**Rollback is treated as an ordinary winning value.**
For example:

```css
@layer a {
	p { color: red; }
}
@layer b {
	p { color: revert-layer; }
}
```

The optimizer retains `revert-layer` but deletes the red declaration it needs. The saved page consequently renders black. The relevant deletion path is `modules/css-rules-minifier.js:842–868`. This is a dependency problem, not merely an incorrect numeric precedence comparison. ([CSS Working Group Drafts][2])

**Invalid values can displace valid fallbacks.**
At `modules/css-rules-minifier.js:516–541`, some Identifier and Function AST values bypass sufficient validity checking. Both of these lose their valid red declaration:

```css
p { color: red; color: not-a-real-color; }
p { color: red; color: rgb(1, 2, 3, 4, 5); }
```

**Repair direction:** make pruning conservative when the cascade cannot be modeled accurately. Retaining the wrong “winner” is not a conservative fallback; retain the competing declarations. I would prioritize this over making the existing winner-selection algorithm faster.

## 2. Resource collection misses valid CSS resources

**F05–F07 and F37 — High priority; these can produce archives that still depend on the network.**

### `@import` loses its `layer` and `supports()` semantics

At `core/lib/processor-helper-inline.js:183–239`, the import rewriter looks for AST shapes that do not match the pinned parser’s representation.

The probes demonstrate that:

* `layer(theme)` disappears.
* Anonymous `layer` disappears.
* `supports(...)` disappears, including a false condition.
* A following `screen` condition survives, but only as `@media screen`.

Thus imported CSS can become unlayered or unconditional. In the layer fixture, the saved page renders red instead of the expected unlayered blue. A false-supports import becomes active.

This occurs in the inline resource-rewriting path and does not depend on unused-style pruning.

### The CSS resource walker skips `@scope` and `@keyframes`

`core/lib/processor-helper-common.js:179–198` recurses through a short whitelist of at-rules rather than all supported declaration-bearing structures.

The ordinary-rule control downloads and embeds an image. Put the same image URL inside `@scope` or `@keyframes`, and the result is:

**zero download requests, with the remote URL left in the saved CSS.**

This reproduces in both inline and compressed core output. Disabling CSS pruning does not fix it.

### String-form `image-set()` candidates are ignored

At `core/lib/processor-helper-common.js:628–630`, resource discovery recognizes `Url` nodes but not resource-bearing string candidates:

```css
p {
	background-image: image-set("image.svg" 1x);
}
```

That form is valid CSS; string candidates represent image URLs. Nevertheless, the probe makes no request and leaves the URL external in both output modes. ([CSS Working Group Drafts][3])

The fix should recognize **grammar-defined resource slots**, not rewrite arbitrary CSS strings.

### Redirected stylesheets use the wrong base URL through fallback fetches

The real extension content-fetch wrapper drops the final response URL:

`SingleFile/src/lib/single-file/fetch/content/content-fetch.js:46–123,171–177`

In the reproduction:

```text
Requested stylesheet:  /old/style.css
Final response URL:    /new/main.css
Stylesheet content:    url("sprite.svg")

Requested image:       /old/sprite.svg
Correct image:         /new/sprite.svg
```

The probe executes the actual wrapper and core with mocked extension messages. Native `Response` handling is a different path; this finding concerns the fallback response wrappers.

## 3. Shadow DOM and CSSOM capture lose live state

**F11–F15 — Multiple independent fidelity defects.**

### Adopted shadow stylesheets are inserted in the wrong order

`core/index.js:1421–1440` inserts adopted stylesheets before the captured ordinary shadow content.

A real shadow root with ordinary red CSS followed by adopted blue CSS is blue before capture, but red after reconstruction. Adopted stylesheets belong after the ordinary sheets in final stylesheet ordering. ([CSS Working Group Drafts][4])

The reproduction uses a real constructed stylesheet and supplies the same kind of event response expected from the existing adopted-sheet hook.

### CSSOM edits disappear in two different ways

At `core/helper.js:721–743`, ordinary stylesheet collection does not recursively capture ordinary sheets inside shadow roots. A shadow `<style>` initially empty, then modified using `insertRule()`, is saved empty.

Separately, `core/index.js:705–716` uses a truthiness check for captured stylesheet content. If all rules were deleted through CSSOM, the captured empty string is ignored and the original style text returns.

The latter probe goes **black before capture → red after reopening**.

Missing captured data and a deliberately empty captured stylesheet must be distinct states.

### Disabled sheets reopen enabled

The same capture/reconstruction area skips reading disabled sheets without preserving their disabled state. A red stylesheet with `sheet.disabled = true` leaves the live page black, but the saved page becomes red.

This needs explicit state capture—not simply retaining the original `<style>` markup.

### `delegatesFocus` is lost through a property-name mismatch

The producer writes:

```text
core/helper.js:444          delegateFocus
```

The consumer reads:

```text
core/index.js:1414          delegatesFocus
```

The saved template preserves `clonable` and `serializable`, but omits the focus-delegation flag.

### MathML stops the state-capture traversal

`core/helper.js:383–386` only admits `HTMLElement` and `SVGElement` children into its recursive walk.

An HTML input beneath a MathML `annotation-xml` integration point is therefore not captured. Later, `core/index.js:991–1003` treats its missing capture marker as an empty value.

The live edited input is saved without a value. An adjacent image is still embedded by a later global resource query, so this is specifically a traversal/state defect—not evidence that all MathML resources disappear.

## 4. Serialization changes text and program behavior

**F16–F23 — Some occur without minification; others are in default HTML compression.**

### Retained JavaScript is rewritten without lexical awareness

**F16**, `modules/html-serializer.js:90–103`.

The serializer globally rewrites `</` and `/>` in script text. One pass turns:

```js
window.x = /a/>0;
```

into an unterminated regular expression.

There is an important distinction here: the full core pipeline performs additional rewriting, so its output is not accurately described as that same single-pass syntax error. I added a separate end-to-end check: a `String.raw` template initially returning `/>` returns **two additional backslashes** after the full core pipeline.

That establishes changed runtime behavior, not just changed source spelling.

This requires `blockScripts: false`; scripts are blocked by default. Removing the `/>` replacement would fix this particular trigger, but arbitrary script escaping needs raw-text-aware handling rather than more global replacements.

### Foreign-content text is serialized using HTML rules

**F17**, `modules/html-serializer.js:90–127,187–189`.

An SVG style-text fixture containing literal entity-like and markup-like text emerges from the core pipeline as:

```text
Expected text: .a::after{content:"&amp; <circle>"}
Saved text:    .a::after{content:"& "}
```

The serializer chooses raw-text behavior by tag name rather than namespace. There is also an upper/lowercase mismatch in its SVG-mode check, but fixing that alone would not supply correct namespace-aware text handling.

### Other demonstrated text/minification failures

| Finding | Demonstrated change                                                                 | Primary location                                               |
| ------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **F18** | A leading newline in `<pre>` is lost; `<textarea>` also fails the final round trip  | `modules/html-serializer.js:110–127`; `core/helper.js:805–822` |
| **F19** | `hidden="until-found"` becomes ordinary `hidden`                                    | `modules/html-minifier.js:27–69,152–158`                       |
| **F20** | `white-space:break-spaces` text changes from three spaces to one                    | `core/helper.js:403–407`                                       |
| **F21** | Empty `class` is removed even when `[class]` styles it; empty `lang` is removed too | `modules/html-minifier.js:213–222`                             |
| **F22** | A class token beginning with a non-breaking space becomes a different class name    | `modules/html-serializer.js:136–137`                           |
| **F23** | Interior U+FEFF is deleted from fetched text                                        | `core/util.js:353–378`                                         |

The newline issue needs attention at **every serialize/reparse boundary**: HTML parsing intentionally ignores one initial newline in `pre` and `textarea`. Merely using `outerHTML` does not make this round trip lossless. ([HTML Living Standard][5])

The `hidden` change is particularly consequential: `hidden` is enumerated, and “until found” has different reveal behavior from ordinary hidden content. Treating it as a boolean attribute removes that distinction. ([HTML Living Standard][6])

For class names, the offending operation is `trim()` applied to already-tokenized `classList` entries. In the fixture, the tokens change from `["a b", " c"]` to `["a b", "c"]`.

## 5. Font pruning has three separate coverage errors

**F08–F10 — `removeUnusedFonts` is enabled by default.**

At `modules/css-fonts-minifier.js:124`, the code effectively combines code-point iteration with `charCodeAt(0)`. The latter returns only the first UTF-16 code unit for a supplementary character.

A font face covering `U+1F600` is deleted when the text contains 😀, while the BMP control survives. Unicode ranges describe code points, not individual surrogate code units. ([CSS Working Group Drafts][7])

There are two additional errors:

**Visible control strings are missing from the inventory.**
`body.innerText` does not supply the input values and placeholders needed by this analysis. The probes delete the face needed for an input displaying `A`, and for a visible `A` placeholder.

**Generated content is lowercased.**
A shared declaration reader lowercases case-sensitive content strings. A face needed by `content:"A"` is removed; the lowercase `a` control survives.

These are component tests of whether the necessary font faces are retained, not pixel comparisons using downloaded fonts. The report states that limitation explicitly.

## 6. Several paths can fail to settle a save—or leave the live page modified

### Raw-page charset disagreement creates a refetch loop

**F24**, `core/index.js:461–496`; `core/util.js:294–311`.

With `saveRawPage: true`, conflicting HTTP and meta charsets cause recursive reloads. The retry supplies the meta charset, but the new fetch restores the conflicting HTTP charset, so the condition does not change.

The fixture allows five responses and deliberately fails the sixth to stop the test. It ends with an empty saved document.

The appropriate repair is bounded, provenance-aware charset handling and, where needed, re-decoding the **already captured bytes**—not repeatedly fetching the page.

### The network timeout stops at response headers

**F25**, `core/util.js:246–288`.

The timer is cleared before `response.arrayBuffer()` is awaited.

A response with immediately available headers but a body that never resolves remains pending after **100 ms with `networkTimeout: 10`**. The underlying request is not aborted by that timer either.

The timeout needs to cover the entire operation and propagate cancellation through the available transports. This only concerns a nonzero configured timeout; the uploaded default is zero.

### Capture errors leave temporary changes in the original page

**F27**, `core/index.js:191–226`.

Preprocessing mutates the original document during construction, while restoration occurs on the successful initialization path.

An injected progress error leaves:

```text
<meta disabled-http-equiv="refresh" ...>
<noscript data-single-file-disabled-noscript="fallback"></noscript>
<input ... data-single-file-input-value="state">
```

The mutation lifetime needs guaranteed rollback, including errors during setup and callbacks.

### A throwing progress callback is called again before requests are rejected

**F28**, `core/index.js:387–401`.

A success-path callback throws; the catch block calls the same callback again. If it throws again, consumer rejection and request-map cleanup are bypassed.

The probe records **two callback invocations, an unsettled resource promise, and a retained request key**.

### Negated task guards read the wrong key

**F29**, `core/index.js:323–327`.

A guard such as `!removeFrames` looks up the literal `"!removeFrames"` property instead of `removeFrames`. The guarded task runs even when it should not.

This is a lower-priority logic defect because earlier frame removal often masks its visible effect; the report does not inflate it into a demonstrated frame-retention failure.

## 7. The extension transport has exact-boundary and error-propagation bugs

### An exact-multiple fallback download never sends its final marker

**F36**, `SingleFile/src/core/common/download.js:185–197`.

When blob-URL transfer fails, the fallback divides a large HTML string into chunks. The loop uses:

```text
continue: start < content.length
finished: end > content.length
```

For a **32 × 1024²-character ASCII fixture**, it sends two 16 × 1024²-character chunks, both with `finished: false`, then sends `downloads.end`.

The receiver only starts the actual download after a truncated message marked finished. The exact-multiple case therefore never completes its content transfer. The 16 MiB single-chunk and 32 MiB-plus-one-character controls have correct framing.

These boundaries are **JavaScript string code units**, not arbitrary UTF-8 file sizes. This is specifically the fallback path, tested with mocked extension messaging.

### Yabson swallows serialization errors

**F34**, `SingleFile/src/lib/yabson/yabson.js:246–263`.

A throwing property getter leaves `serialize()` pending rather than rejecting. Initialization errors are caught and ignored without settling the waiting consumer. The parser contains a similar ignored initialization catch.

The executed proof is the throwing getter; malformed-parser and truncated-input cases are recommended regressions, not separately claimed reproductions.

### Typed-array subviews ignore their offset and length

**F35**, `SingleFile/src/lib/yabson/yabson.js:354–357`.

A non-`Uint8Array` view is converted using its entire backing buffer rather than its `byteOffset` and `byteLength`.

Cloning:

```js
new Uint16Array([11, 22, 33, 44]).subarray(1, 3);
```

should return `[22, 33]`; the probe instead fails to settle within its observation window. This is narrower than the normal full-`Uint8Array` payload path, but it is a real framing defect.

## 8. Compressed-page reconstruction can alter content

**F38–F40.**

**Global resource substitution rewrites literal prose.**
At `processors/compression/compression-extract.js:187–239`, resource names are replaced throughout text resources, not only in resource-reference positions.

The reproduction goes through actual core compressed output, ZIP creation, and extraction:

```html
<p>The file is images/0.svg</p>
```

becomes a paragraph containing the image’s data URI. The legitimate image reference is replaced too.

This needs structured relocation of HTML attributes and CSS resource nodes, not whole-document substring replacement.

**In-place display leaves declarative shadow roots inert.**
At `processors/compression/compression-display.js:53–78`, the `DOMParser`/`adoptNode`/`replaceChildren` path leaves a template with `shadowrootmode` but creates no shadow root.

This concerns the **in-place branch**, including the relevant routing path—not the separate normal `document.write` display path.

**Noscript preprocessing rewrites literal strings.**
At `processors/compression/compression-display.js:51–52`, whole-HTML regular expressions also transform text inside CSS:

```css
p::before { content: "<noscript>"; }
```

The displayed generated string becomes `<template disabled-noscript>`. The operation needs HTML-token or DOM context.

## 9. The strongest performance findings are explicit quadratic work

These are not assumptions that every string concatenation is slow.

### Yabson repeatedly copies large byte sequences in both directions

**F33**, `SingleFile/src/lib/yabson/yabson.js:172–181,210–233,496–517`.

For a **32 MiB payload** with the default chunk size:

| Operation          |                                         Counted bytes copied |
| ------------------ | -----------------------------------------------------------: |
| Streamed encoding  |                                    Approximately **200 MiB** |
| Collected encoding |                                    Approximately **312 MiB** |
| Streamed decoding  | Approximately **192 MiB**, excluding native `slice()` copies |

The writer repeatedly copies the remaining input, the collector repeatedly copies accumulated output, and the reader repeatedly copies pending prefixes.

These are **copy counts**, not peak-memory figures or claimed end-to-end speedups. Fixing only the writer does not fix decoding.

### Nesting repair materializes quadratic ancestry text

**F31**, `core/helper.js:295–350`.

Each tracking ID includes the node’s full ancestor path. For the chain fixture:

| Depth | Tracking characters written |
| ----: | --------------------------: |
|   250 |                      63,001 |
|   500 |                     251,001 |
| 1,000 |                   1,002,001 |
| 2,000 |                   4,004,001 |

That is exactly `(depth + 1)²` in this fixture, before the additional serialization/parsing work. Compact node IDs with separate parent/order metadata avoid this growth.

### Duplicate-resource resolution performs quadratic membership scans

**F32**, `core/index.js:390–394`.

Every callback performs `includes()` on the duplicate callback array. For 16,000 consumers of one grouped resource, the instrumented count is **128,008,000 comparisons**.

Network deduplication works; the problem is resolution bookkeeping. A stored membership flag or `Set`, plus cleanup of the duplicate map, avoids the repeated scans.

### Deep DOM serialization exhausts the call stack

**F30**, `modules/html-serializer.js:80–127`.

The depth-8,000 fixture throws `RangeError` in the tested Chromium environment; depths through 4,000 succeed. The threshold is engine-dependent.

An explicit traversal stack is needed. Replacing concatenation with `parts.join("")` does not solve recursion depth.

### Resource budgets do not bound in-flight allocation

**F26 — Source-backed risk, not a measured heap failure.**

`core/util.js:288–339` reads the whole body before applying the size rejection. `core/index.js:364–403` launches all distinct batch requests through `Promise.all`.

That means a configured per-resource acceptance limit is not a streaming memory budget, and there is no corresponding concurrency cap in this batch layer. I did not turn this into an unsupported peak-heap or crash claim.

## Existing patches and recommended order

Your archive already contains `ai-code-reviews/claude.md` and patches 0001–0005. There is overlap with the performance findings above.

Two cautions matter:

**Those patches target core 1.5.84, not this 1.5.121 snapshot.** Their original benchmark claims were not independently reproduced here.

**The yabson patch addresses writing and collection, but not the reader’s repeated accumulation.** Likewise, preserving byte-identical serializer output can preserve the serializer’s existing correctness bugs.

There is also a release-wiring caveat: `rollup.config.dev.js` resolves the sibling core, while production `rollup.config.js` resolves from `node_modules`; the build script runs `npm ci`. Editing the sibling core alone does not establish that the release extension contains the change.

My repair order would be:

1. **Stop incorrect deletion and text mutation.** Make uncertain CSS/font pruning conservative and add final-reopen fidelity tests before changing the optimizers.
2. **Repair resource/state capture and guarantee settlement.** Cover CSS grammar, redirects, CSSOM/shadow state, rollback, timeout/body reads, and transport completion.
3. **Land isolated performance fixes with those regressions running.** Address yabson in both directions, ancestry IDs, duplicate membership, and recursive traversal.

As a temporary correctness-oriented configuration, disabling `removeUnusedStyles`, `removeUnusedFonts`, and `compressHTML` avoids several implicated transforms. **It does not fix the resource walker, import qualifiers, shadow/CSSOM capture, fetch lifecycle, or archive reconstruction.**

The evidence package includes a single runner:

```bash
python run-all.py \
	--source-root /path/to/SOURCE_ROOT \
	--chromium /path/to/chromium \
	--output-dir ./review-run
```

A nonzero exit is expected against the reviewed snapshot because the preservation checks fail. No reviewed implementation was patched. Browser validation used Chromium 144; Firefox, WebKit, a live-page corpus, and an installed-extension end-to-end workflow remain untested.

**The central issue is that several “optimization” steps are not semantics-preserving. For an archival tool, keeping uncertain content is a much safer fallback than producing a smaller file that silently changes the page.**

[1]: https://www.w3.org/TR/css-cascade-6/ "https://www.w3.org/TR/css-cascade-6/"
[2]: https://drafts.csswg.org/css-cascade-5/ "https://drafts.csswg.org/css-cascade-5/"
[3]: https://drafts.csswg.org/css-images-4/ "https://drafts.csswg.org/css-images-4/"
[4]: https://drafts.csswg.org/cssom-1/ "https://drafts.csswg.org/cssom-1/"
[5]: https://html.spec.whatwg.org/multipage/syntax.html "https://html.spec.whatwg.org/multipage/syntax.html"
[6]: https://html.spec.whatwg.org/multipage/interaction.html "https://html.spec.whatwg.org/multipage/interaction.html"
[7]: https://drafts.csswg.org/css-fonts/ "https://drafts.csswg.org/css-fonts/"
