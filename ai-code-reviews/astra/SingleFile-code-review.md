# SingleFile source review — serialization, fidelity, and performance

**Review date:** 4 September 2026. **Subject:** the uploaded snapshot, not an assertion about current upstream HEAD.

## Executive assessment

The most consequential problems are correctness problems in transformations intended to optimize or reconstruct a page. The default unused-style path can delete the CSS declaration that actually wins in the browser. Resource discovery misses valid CSS locations. Several capture/restore paths lose runtime DOM/CSSOM state. The transport has both reproducible non-settlement bugs and avoidable quadratic copying.

This report tracks **40 finding groups**. **39 have executable demonstrations** (whole-core, component, transport, or instrumented performance probes); **F26 is a source-backed resource-budget risk** without a heap benchmark. Grouping related variants avoids counting every CSS fixture as a separate issue. Evidence level and option dependencies are stated per finding. “High” means meaningful content corruption, missing resources, or a save failure under the stated trigger; it is not a security severity or a claim of high frequency.

All **14 existing package test suites exited successfully under a Node compatibility shim, producing 268 PASS lines**. A fresh end-to-end harness run reproduced **50 failed preservation checks and eight passing controls** (58 checks total). These checks intentionally overlap some grouped findings; performance counts are recorded separately. The new probes deliberately exercise different invariants. Their failures are therefore compatible with the existing tests passing.

The uploaded source was not patched. These are review findings and proposed repair directions, not a verified replacement implementation.

## Snapshot and coverage

The extension package is **1.2.4** and pins **single-file-core 1.5.121**. The separately extracted core package is also **1.5.121**. The root extension Git master reference in the upload is `9e7db1416e5449afbbbfb4bd6192e930377d6147`; this is a metadata anchor, not a guarantee that the ZIP had a clean working tree. The input archive SHA-256 is `f19d0b22ccb42fcba7a1987475964c3f6195c76e875d532324a1bc24a0a0ce47`.

The focused source paths were the core pipeline and helper, inline/compressed resource rewriting, HTML serializer/minifier, CSS selector/cascade/font pruning, compression extraction/display/router, and the extension fetch/download/yabson transport. Entry-point cleanup, option defaults, build wiring, existing tests, and the uploaded prior review/patches were checked as supporting context. This is a deep review of serialization-relevant paths, not a line-by-line audit of unrelated UI, account providers, or every extension feature.

Worktree trees, `.git` contents as code, `dist`, generated `SingleFile/lib` bundles, generated template formatter code, and vendored dependencies were excluded from source review. Some vendored libraries were executed as dependencies of the original source; executing them is not a review of their implementation. No compiled distribution code was used as the implementation under test.

### Validation method and limits

Browser probes ran on **Chromium 144.0.7559.96** through Playwright, with Node **22.16.0** for transport and existing-test execution. Deno was unavailable; `node-deno-shim.mjs` supplies the small filesystem/exit surface used by these tests. Firefox and WebKit were not run.

Browser page navigation was restricted by the environment. The harness uses an about:blank document, `set_content`, and local-source responses under the synthetic `review.invalid` origin. It does not change browser policies. The packaged runner blocks external requests; network responses needed by a fixture are explicitly mocked. Before/after color comparisons use real browser style computation, not a simulated CSS cascade.

Most integration probes call the unbundled `core/index.js` class directly with `util.getInstance` and fixture fetches. They do not deploy the complete extension UI or exercise all lazy-load/frame hooks. Two internal pipeline classes are exposed for component tests by appending exports to the original module text; their target implementations are unchanged. The fallback-download fixture replaces module/UI plumbing and supplies browser messaging, while retaining the original download function. Font probes isolate face retention rather than comparing rasterized real-font output. Exact limitations are repeated where material.

Probe results are available as JSON beside the runnable scripts. `source-excerpts.md` provides line-numbered excerpts and per-file hashes for every finding location. `findings.json` contains the structured issue records. Performance measurements distinguish counted work from timing; no single-run timing is presented as a production speedup.

## Default-path exposure and triage

`SingleFile/src/core/bg/config.js:63-66` enables removeUnusedStyles, removeUnusedFonts, and compressHTML. `groupDuplicateImages` is enabled at line 115. Thus the CSS pruning, font filtering, and HTML minification findings are not merely exotic opt-in transforms. By contrast, retained-script F16 requires blockScripts=false, raw-page F24 requires saveRawPage, F25 requires a nonzero networkTimeout (default zero at line 180), F36 requires the download fallback, and archive-display findings require the relevant compressed/display path.

For a correctness-oriented temporary configuration, **disable unused-style removal, unused-font removal, and HTML compression**. This reduces the exposure of those transforms but does **not** fix resource discovery, @import wrappers, shadow/CSSOM capture, text decoding, fetch lifecycle, or archive reconstruction. It is a mitigation, not a complete faithful-capture mode.

Recommended repair order: first prevent deletion or mutation of preserved content; next repair missing resource/state capture; then guarantee task settlement and rollback; finally land measurable performance changes with the new fidelity tests in place. The byte-copy, nesting-ID, and duplicate-membership fixes can be isolated from the much riskier CSS-cascade rewrite.

## Finding index


| ID | Severity under trigger | Finding |
|---|---|---|
| F01 | High | Scoped CSS gets the wrong specificity and omits scoping proximity |
| F02 | High | Cascade-layer ordering conflates anonymous layers and misorders nested/conditional layers |
| F03 | High | revert-layer loses the declarations it needs to revert to |
| F04 | High | Invalid CSS declarations incorrectly eliminate valid fallback declarations |
| F05 | High | Inlining @import drops layer and supports qualifiers |
| F06 | High | Resource discovery skips @scope and @keyframes blocks |
| F07 | High | String-form image-set URLs are never collected |
| F08 | High | Font unicode-range filtering uses UTF-16 code units instead of code points |
| F09 | High | The font glyph inventory omits visible input values and placeholders |
| F10 | Medium | Generated-content extraction lowercases case-sensitive strings |
| F11 | High | Shadow-root adopted stylesheets are reconstructed in the wrong order |
| F12 | High | CSSOM edits are lost in shadow roots and when a stylesheet becomes empty |
| F13 | Medium | delegatesFocus is lost because producer and consumer disagree on the key |
| F14 | High | Disabled stylesheets become enabled when reopened |
| F15 | High | MathML stops state capture and can erase nested HTML input values |
| F16 | High | Raw-text script rewriting changes valid JavaScript |
| F17 | High | Foreign-content serialization incorrectly applies HTML raw-text rules |
| F18 | Medium | Leading line feeds disappear from pre and textarea during round trips |
| F19 | High | hidden="until-found" is collapsed into ordinary hidden |
| F20 | Medium | white-space: break-spaces is not protected from whitespace collapse |
| F21 | Medium | Removing empty attributes changes selectors and language inheritance |
| F22 | Medium | Unicode trimming changes actual class names |
| F23 | Medium | Text decoding strips every interior U+FEFF |
| F24 | High | Conflicting HTTP and meta charsets repeatedly refetch raw pages |
| F25 | High | Network timeout does not cover reading the response body |
| F26 | Medium / source-backed risk | Resource size limits and batch scheduling do not bound peak work |
| F27 | High | Capture failures leave temporary mutations in the live page |
| F28 | High | A failing progress callback can leave resource promises unsettled |
| F29 | Low | Negated task options read the literal exclamation-prefixed key |
| F30 | Medium | Recursive HTML serialization overflows on deeply nested DOMs |
| F31 | Medium | Nesting-repair tracking writes quadratic-length ancestry IDs |
| F32 | Medium | Duplicate-resource resolution performs quadratic membership scans |
| F33 | High for large payloads | Yabson has quadratic byte copying in encoding, collection, and decoding |
| F34 | High | Yabson swallows producer errors and leaves consumers waiting |
| F35 | Medium | Yabson ignores byteOffset and byteLength for non-Uint8 typed-array views |
| F36 | High | Exact-multiple fallback HTML downloads never send a final chunk |
| F37 | High | Fallback fetch responses drop the final redirected URL |
| F38 | High | Archive resource substitution changes literal page text |
| F39 | High | In-place archive navigation leaves declarative shadow roots inert |
| F40 | Medium | Archive noscript preprocessing rewrites CSS and JavaScript literals |

## F01 — Scoped CSS gets the wrong specificity and omits scoping proximity

**Category:** CSS pruning. **Severity:** High.

**Source:** `single-file-core/modules/css-specificity.js:93-98`; `single-file-core/modules/css-specificity.js:142-168`; `single-file-core/modules/css-rules-minifier.js:449-461`; `single-file-core/modules/css-rules-minifier.js:722-751`.

**Evidence:** `cascade-results.json: scope_specificity, scope_proximity`.

**Trigger.** removeUnusedStyles=true; enabled in the uploaded extension defaults.

**Observed result.** For `.x{color:blue}@scope(body){p{color:red}}`, a p.x changes from blue to red. In a second fixture, a closer inner scope loses to a later outer scope: red changes to blue. These are live Chromium computed-color comparisons before capture and after reparsing the saved core output.

**Cause.** The specificity calculation adds a class-level increment for a scope stack. The winner comparison then has no per-element scoping-distance step. A scope boundary does not itself add selector specificity, and proximity is a separate cascade criterion [S1].

**Repair direction.** Keep selector specificity, scope roots/limits, and per-element proximity separate. Until that model is reliable, retain competing declarations whenever scoped rules participate; retaining only the incorrectly chosen scoped winner is insufficient.

**Regression coverage.** Both fixtures, with inner/outer source order swapped, equal and unequal specificity, explicit :scope, and !important.

**Qualification.** The explicit :scope branch also increments the type component rather than the pseudo-class component. That arithmetic issue is source-verified; the explicit-:scope browser fixture was a passing control, not another demonstrated rendering failure.

## F02 — Cascade-layer ordering conflates anonymous layers and misorders nested/conditional layers

**Category:** CSS pruning. **Severity:** High.

**Source:** `single-file-core/modules/css-rules-minifier.js:141-152`; `single-file-core/modules/css-rules-minifier.js:187-226`; `single-file-core/modules/css-rules-minifier.js:768-805`; `single-file-core/modules/css-rules-minifier.js:982-984`.

**Evidence:** `cascade-results.json: nested_layers, anonymous_layers, conditional_layer_order`.

**Trigger.** removeUnusedStyles=true and layered CSS.

**Observed result.** Three independent before/after failures: declarations directly in a parent layer versus a nested layer, red→blue; two anonymous layers with conflicting specificity, blue→red; and a layer-order statement inside @media not all, red→blue. The valid winning declaration is deleted in each case.

**Cause.** The implementation represents layers as names/stacks rather than a complete ordered layer tree. Anonymous layers share a placeholder; a longer nested stack is treated as higher priority; conditional declarations can establish order outside their active context. CSS assigns distinct identity to anonymous layers and an implicit final sublayer to direct declarations [S2].

**Repair direction.** Build a layer tree with unique anonymous IDs, proper implicit sublayers, activation context, and normal/important ordering. Preserve all potentially relevant candidates when a layer relationship cannot be resolved.

**Regression coverage.** Named, anonymous, nested, and conditional layer combinations under both normal and important declarations. Include the existing passing empty-layer-order fixture.

## F03 — revert-layer loses the declarations it needs to revert to

**Category:** CSS pruning. **Severity:** High.

**Source:** `single-file-core/modules/css-rules-minifier.js:464-488`; `single-file-core/modules/css-rules-minifier.js:842-868`.

**Evidence:** `cascade-results.json: revert_layer`.

**Trigger.** removeUnusedStyles=true with a rollback declaration.

**Observed result.** `@layer a{p{color:red}}@layer b{p{color:revert-layer}}` changes from red to black. The output retains revert-layer but deletes the earlier red declaration.

**Cause.** A single-winning-declaration model treats rollback as an ordinary final value. In fact, its behavior depends on declarations at lower cascade precedence [S2].

**Repair direction.** Model rollback dependencies or conservatively retain the affected property declarations across layers. Extend the policy to other rollback constructs rather than special-casing this one fixture.

**Regression coverage.** Nested layers, important declarations, revert-layer through variable substitution, and ordinary values next to rollback values.

## F04 — Invalid CSS declarations incorrectly eliminate valid fallback declarations

**Category:** CSS pruning. **Severity:** High.

**Source:** `single-file-core/modules/css-rules-minifier.js:516-541`; `single-file-core/modules/css-rules-minifier.js:842-868`.

**Evidence:** `cascade-results.json: invalid_identifier, invalid_function`.

**Trigger.** removeUnusedStyles=true; invalid/unsupported values coexist with valid fallback values.

**Observed result.** Both `p{color:red;color:not-a-real-color}` and `p{color:red;color:rgb(1,2,3,4,5)}` change red→black after capture. The valid red fallback disappears.

**Cause.** Eligibility checking handles only limited AST shapes. A one-token Identifier or Function can bypass full property-value validation and be selected as the winner, causing a valid predecessor to be removed.

**Repair direction.** Use browser-compatible declaration eligibility and a conservative policy for uncertain syntax. Do not assume an AST that parses is a supported, valid declaration, and do not erase fallbacks merely because a newer-looking token appears later.

**Regression coverage.** Invalid identifiers, invalid function arity, unsupported functions, vendor fallbacks, shorthand/longhand overlap, and custom-property substitution.

## F05 — Inlining @import drops layer and supports qualifiers

**Category:** CSS rewriting. **Severity:** High.

**Source:** `single-file-core/core/lib/processor-helper-inline.js:183-239`.

**Evidence:** `css-state-results.json: import_*; deep-results.json: import_layer, import_false_supports`.

**Trigger.** Inline HTML capture with @import using layer, layer(name), or supports(...). Not dependent on unused-style pruning.

**Observed result.** Named and anonymous layer wrappers disappear. supports() disappears too, including a false condition; a media suffix survives as @media. A layer fixture produces red instead of the expected unlayered blue; a false-supports import becomes active red CSS.

**Cause.** The code looks for qualifier AST node names/shapes that do not match the pinned parser representation. It consequently emits imported declarations without their layer or support constraints.

**Repair direction.** Interpret the actual import-prelude AST and preserve all qualifier semantics, including anonymous-layer identity and nested import ordering. Treat unsupported prelude forms conservatively.

**Regression coverage.** All four recorded import forms, false and true supports conditions, relative resources, nested imports, and competing unlayered rules.

**Qualification.** Network responses were fixtures. The pre-capture browser did not fetch a real remote imported sheet; wrapper loss is directly observed, and the expected layer outcome follows the cascade. The false-supports fixture and saved computed colors provide additional evidence.

## F06 — Resource discovery skips @scope and @keyframes blocks

**Category:** Resource completeness. **Severity:** High.

**Source:** `single-file-core/core/lib/processor-helper-common.js:179-198`.

**Evidence:** `css-state-results.json and archive-results.json: @scope and @keyframes fixtures`.

**Trigger.** A CSS URL occurs inside a declaration-bearing at-rule that is not in the recursion whitelist.

**Observed result.** The ordinary-rule control downloads and embeds img.svg. The same URL inside @scope or @keyframes causes zero resource requests and remains a remote URL in the saved CSS. This reproduces in both inline and compressed core output.

**Cause.** The recursive walker descends into a small list of at-rules (media/supports/layer/container), instead of traversing the supported declaration-bearing CSS grammar.

**Repair direction.** Use a grammar-aware traversal that visits declarations under all supported grouping and keyframe rules. Keep context for conditions and base URLs; do not equate rules irrelevant to pruning with rules irrelevant to resource collection.

**Regression coverage.** Offline capture/reopen assertions for nested @scope, standard/prefixed keyframes, combinations with layers and supports, and unknown future grouping rules.

## F07 — String-form image-set URLs are never collected

**Category:** Resource completeness. **Severity:** High.

**Source:** `single-file-core/core/lib/processor-helper-common.js:628-630`.

**Evidence:** `css-state-results.json and archive-results.json: image-set fixture`.

**Trigger.** CSS uses image-set("image.svg" 1x), rather than url() inside image-set().

**Observed result.** No download is attempted; the original remote URL remains in both inline and compressed saved output.

**Cause.** The extractor recognizes only AST Url nodes. CSS image-set also permits a string in an image-source slot [S3].

**Repair direction.** Recognize grammar-defined resource-bearing string slots as well as Url nodes. Do not rewrite every arbitrary CSS string: generated content and other literal strings are not URLs.

**Regression coverage.** String and url() candidates, multiple resolutions, type() hints, relative paths, commas/escapes, and non-resource strings that must remain unchanged.

## F08 — Font unicode-range filtering uses UTF-16 code units instead of code points

**Category:** Font fidelity. **Severity:** High.

**Source:** `single-file-core/modules/css-fonts-minifier.js:124`; `single-file-core/modules/css-fonts-minifier.js:292-305`; `single-file-core/modules/css-fonts-minifier.js:586-608`.

**Evidence:** `font-fetch-results.json: supplementary; bmp_control is the passing control`.

**Trigger.** removeUnusedFonts=true with a unicode-range-restricted font covering supplementary-plane characters.

**Observed result.** A face covering U+1F600 is deleted when the page text is 😀. A BMP U+0041 face used by A is retained.

**Cause.** Array.from iterates strings by code point, but charCodeAt(0) then takes only the first UTF-16 code unit of each resulting string. That does not match the Unicode code-point range [S7].

**Repair direction.** Use codePointAt(0) and keep code-point semantics throughout range matching. Preserve a face when glyph-use evidence is incomplete.

**Regression coverage.** Emoji, supplementary CJK, musical symbols, BMP controls, range lists and wildcards, and mixed-plane strings.

**Qualification.** This is a browser component test of font-face retention, not a pixel comparison using a downloaded real font. usedFonts=[] deliberately isolates the unicode-range filter from family pruning.

## F09 — The font glyph inventory omits visible input values and placeholders

**Category:** Font fidelity. **Severity:** High.

**Source:** `single-file-core/modules/css-fonts-minifier.js:83-91`; `single-file-core/modules/css-fonts-minifier.js:124`; `single-file-core/modules/css-fonts-minifier.js:292-305`.

**Evidence:** `font-fetch-results.json: input_value, input_placeholder`.

**Trigger.** removeUnusedFonts=true and a font subset is needed only by a control value or placeholder.

**Observed result.** Faces covering U+0041 are deleted for both an input displaying A and an input with placeholder A.

**Cause.** The document text inventory relies on body.innerText, which does not include these rendered control strings. Family-use information cannot repair a later empty glyph-coverage inventory.

**Repair direction.** Include rendered control text and other relevant non-text-node sources, or retain subsets when coverage is unknown. Preserve distinctions between actual values and placeholders that are not currently displayed.

**Regression coverage.** Input types, textarea/select state, value changes since initial markup, visible/hidden placeholders, and fonts used only in controls.

**Qualification.** Component evidence isolates font retention; it does not assert every control on a real page loses every font.

## F10 — Generated-content extraction lowercases case-sensitive strings

**Category:** Font fidelity. **Severity:** Medium.

**Source:** `single-file-core/modules/css-fonts-minifier.js:393-400`; `single-file-core/modules/css-fonts-minifier.js:563-580`.

**Evidence:** `font-fetch-results.json: generated_uppercase; generated_lowercase_control passes`.

**Trigger.** removeUnusedFonts=true; a face is needed by an uppercase generated-content string.

**Observed result.** For p::before with content:"A", the U+0041 font face is deleted. The corresponding lowercase a/U+0061 control survives.

**Cause.** A shared declaration-value reader lowercases values, including generated string data. The glyph inventory therefore records a instead of A.

**Repair direction.** Separate case-insensitive keyword normalization from extraction of literal content. Preserve string case and decode CSS escapes without folding the result.

**Regression coverage.** Upper/lowercase generated content, escaped code points, non-ASCII scripts, and content assembled from multiple values.

## F11 — Shadow-root adopted stylesheets are reconstructed in the wrong order

**Category:** Shadow DOM and CSSOM. **Severity:** High.

**Source:** `single-file-core/core/helper.js:426-445`; `single-file-core/core/index.js:1421-1440`.

**Evidence:** `deep-results.json: shadow_order; css-state-results.json: shadow_adopted_order`.

**Trigger.** A shadow root has ordinary style elements and adoptedStyleSheets whose rules compete.

**Observed result.** A live root with ordinary red CSS and adopted blue CSS is blue. The saved root puts the adopted blue style before the ordinary red style and becomes red when reconstructed.

**Cause.** The insertion code appends adopted-sheet styles to the template before appending the captured shadow content. Final stylesheet ordering places adopted sheets after ordinary sheets [S4].

**Repair direction.** Reconstruct ordinary content first, then adopted sheets in their original array order. Preserve sheet order independently of resource-fetch completion order.

**Regression coverage.** Multiple ordinary/adopted sheets, repeated/shared sheet instances, nested shadow roots, and important/layered declarations.

**Qualification.** The probe uses a real constructed CSSStyleSheet and mimics the existing main-world adopted-sheet hook response. It does not deploy the extension hook end to end.

## F12 — CSSOM edits are lost in shadow roots and when a stylesheet becomes empty

**Category:** Shadow DOM and CSSOM. **Severity:** High.

**Source:** `single-file-core/core/helper.js:442`; `single-file-core/core/helper.js:721-743`; `single-file-core/core/index.js:705-716`.

**Evidence:** `css-state-results.json: shadow_cssom; deep-results.json: empty_cssom_sheet`.

**Trigger.** CSS rules have been changed through CSSOM rather than by editing the style element text.

**Observed result.** In a shadow root, insertRule into an originally empty style produces an empty saved style. In the document, deleting the last rule from an originally red style changes the live page to black, but capture restores red.

**Cause.** Document stylesheet collection does not recursively snapshot ordinary shadow-root sheets, while shadow content is taken from innerHTML. Separately, a captured empty stylesheet string is rejected by a truthiness guard, allowing stale markup to survive.

**Repair direction.** Collect stylesheet state per DocumentOrShadowRoot. Distinguish missing data from a present empty string. Carry immutable snapshot identity/order instead of inferring current CSS from original element text.

**Regression coverage.** insertRule/deleteRule/replaceSync, all-rules-deleted, initially empty styles, document and nested shadow roots, and dynamic linked-sheet changes.

**Qualification.** Linked-sheet CSSOM edits are a follow-up coverage target, not an additional demonstrated variant in this report.

## F13 — delegatesFocus is lost because producer and consumer disagree on the key

**Category:** Shadow DOM and CSSOM. **Severity:** Medium.

**Source:** `single-file-core/core/helper.js:444`; `single-file-core/core/index.js:1414-1416`.

**Evidence:** `css-state-results.json: shadow_flags`.

**Trigger.** Capturing a shadow root created with delegatesFocus=true.

**Observed result.** The output preserves clonable and serializable flags but omits shadowrootdelegatesfocus.

**Cause.** The snapshot writes delegateFocus; reconstruction reads delegatesFocus.

**Repair direction.** Use one shared schema/key for capture and restoration, preferably validated or typed, and round-trip all root flags.

**Regression coverage.** Open and closed roots; all combinations of delegatesFocus, clonable, and serializable; keyboard focus behavior after reopen.

## F14 — Disabled stylesheets become enabled when reopened

**Category:** Shadow DOM and CSSOM. **Severity:** High.

**Source:** `single-file-core/core/helper.js:721-738`; `single-file-core/core/index.js:705-722`.

**Evidence:** `deep-results.json: disabled_sheet`.

**Trigger.** A stylesheet has been disabled through its CSSOM state.

**Observed result.** A red stylesheet with sheet.disabled=true leaves the live fixture black. The saved markup re-enables that red rule; reopen is red.

**Cause.** The capture path skips reading a disabled sheet but leaves its active-looking source element in the saved DOM. Disabled state is not represented in the reconstructed sheet.

**Repair direction.** Capture the enabled/disabled state explicitly. For a static snapshot, remove or make disabled sheets inert rather than emitting them active; for interactive restoration, restore state through a deliberate metadata mechanism.

**Regression coverage.** Disabled ordinary and linked sheets, alternate sheets, media state, toggled states, and disabled adopted sheets.

**Qualification.** The executed fixture uses an ordinary style element. Other sheet categories are proposed regression coverage, not separately proven failures.

## F15 — MathML stops state capture and can erase nested HTML input values

**Category:** DOM and form fidelity. **Severity:** High.

**Source:** `single-file-core/core/helper.js:383-386`; `single-file-core/core/index.js:991-1003`.

**Evidence:** `css-state-results.json: mathml_resource`.

**Trigger.** HTML content lives under a MathML integration point such as annotation-xml encoding="text/html".

**Observed result.** An input with an initial value and a live edited value is saved as an input with no value. An adjacent image is nevertheless fetched and embedded.

**Cause.** The recursive capture walk admits only HTMLElement and SVGElement children, so a MathMLElement cuts off traversal. A later broad input query assumes capture markers exist and treats a missing marker as an empty value.

**Repair direction.** Traverse every element namespace and apply namespace-specific handling inside the traversal. Distinguish unavailable captured state from a deliberately empty value.

**Regression coverage.** MathML integration points, HTML controls nested under MathML, empty versus missing capture markers, and neighboring resources.

**Qualification.** This is not evidence that all MathML resources are omitted: the image control demonstrates that the later global resource query still finds the image.

## F16 — Raw-text script rewriting changes valid JavaScript

**Category:** HTML serialization. **Severity:** High.

**Source:** `single-file-core/modules/html-serializer.js:90-103`.

**Evidence:** `serialization-results.json: script_rewrite, core_script, core_raw_script`.

**Trigger.** Classic inline scripts are retained: blockScripts=false. The uploaded extension defaults block scripts.

**Observed result.** One serializer pass turns valid `window.x = /a/>0;` into an unterminated regexp. Across the full core pipeline, `window.raw_fixture = String.raw` followed by a template containing /> returns two extra backslashes in the saved program. The latter directly demonstrates a changed runtime value, not only changed source text.

**Cause.** Blanket replacements of </ and /> are applied to JavaScript source without lexical context. Repeated serialization passes apply the mutation again.

**Repair direction.** Do not globally escape slashes in script text. Use HTML raw-text-aware handling that preserves JavaScript semantics, or externalize retained scripts when a safe inline representation cannot be guaranteed. Removing the /> replacement fixes that specific case, not every raw-text hazard.

**Regression coverage.** Regexp literals, division operators, ordinary and raw template strings, escaped backslashes, end-tag-like strings, and repeated capture/serialize/reparse cycles.

**Qualification.** The regexp fixture has a syntax error after one component pass; the full core output has a different number of backslashes and must not be described as the same syntax error. The String.raw fixture supplies the end-to-end semantic failure.

## F17 — Foreign-content serialization incorrectly applies HTML raw-text rules

**Category:** HTML serialization. **Severity:** High.

**Source:** `single-file-core/modules/html-serializer.js:90-103`; `single-file-core/modules/html-serializer.js:110-127`; `single-file-core/modules/html-serializer.js:187-189`.

**Evidence:** `deep-results.json: svg_raw_text`.

**Trigger.** SVG style text contains text that requires foreign-content escaping, including entity-like strings and markup-like angle brackets.

**Observed result.** A style text fixture intended to contain `.a::after{content:"&amp; <circle>"}` emerges from the full core pipeline as `.a::after{content:"& "}`. Literal text is decoded or parsed away.

**Cause.** Text serialization selects raw-text treatment by tag name rather than namespace. There is also an SVG-mode test comparing an uppercased tag name with lowercase svg; correcting that comparison alone does not supply namespace-aware text handling.

**Repair direction.** Use namespaceURI and correct HTML/SVG/MathML integration-point behavior for element and text serialization. Keep raw-text rules limited to the appropriate HTML elements.

**Regression coverage.** SVG style/script text, entity-like strings, angle brackets, foreignObject and MathML HTML integration points, and repeated serialization.

**Qualification.** A simpler ampersand-only SVG fixture passes; the stronger markup-like-text fixture is the actual failure. This report does not claim all lowercased SVG tag names are broken, because HTML parsing adjusts many SVG names.

## F18 — Leading line feeds disappear from pre and textarea during round trips

**Category:** HTML serialization. **Severity:** Medium.

**Source:** `single-file-core/modules/html-serializer.js:110-127`; `single-file-core/core/helper.js:805-822`.

**Evidence:** `serialization-results.json: pre_newline, core_newline`.

**Trigger.** A pre or textarea begins with a literal line feed in its DOM text.

**Observed result.** A pre whose DOM text is newline+hello becomes hello after serialize/reparse. The full core fixture also loses leading whitespace; textarea output still contains a leading line feed that the next HTML parse consumes.

**Cause.** The HTML parser ignores one initial line feed in these elements [S5]. Multiple serialization/reparse boundaries must account for that parsing behavior; simply returning outerHTML is not a lossless DOM snapshot for this case.

**Repair direction.** Preserve the desired leading text across every HTML parsing boundary, with explicit compensation where required. Verify DOM text/value after final reopening, not just serialized markup.

**Regression coverage.** Zero, one, and multiple leading line feeds; pre and textarea; CR/LF normalization; intermediate parses; and compression both enabled and disabled.

## F19 — hidden="until-found" is collapsed into ordinary hidden

**Category:** HTML minification. **Severity:** High.

**Source:** `single-file-core/modules/html-minifier.js:27-69`; `single-file-core/modules/html-minifier.js:152-158`.

**Evidence:** `serialization-results.json: hidden, core_hidden`.

**Trigger.** compressHTML=true; enabled in the uploaded extension defaults.

**Observed result.** The saved element has bare hidden rather than hidden="until-found".

**Cause.** hidden is included in a boolean-attribute list, although it is an enumerated attribute with distinct Hidden and Hidden Until Found states [S6]. The rewrite removes find-in-page/fragment reveal behavior.

**Repair direction.** Preserve the enumerated value and audit the boolean-attribute table against the actual grammar rather than historical assumptions.

**Regression coverage.** hidden, hidden="", hidden="hidden", hidden="until-found", invalid values, and reveal behavior after reopening.

**Qualification.** Other removal options may independently remove hidden content. The isolated fixture disables those effects so the minifier change itself is demonstrated.

## F20 — white-space: break-spaces is not protected from whitespace collapse

**Category:** HTML minification. **Severity:** Medium.

**Source:** `single-file-core/core/helper.js:403-407`; `single-file-core/modules/html-minifier.js:171-195`.

**Evidence:** `css-state-results.json: break_spaces`.

**Trigger.** compressHTML=true and computed white-space preserves spaces without starting with pre.

**Observed result.** The live text a followed by three spaces and b is saved with a single space despite white-space:break-spaces.

**Cause.** The capture marker checks only whiteSpace.startsWith("pre"). The minifier then collapses text that was not marked.

**Repair direction.** Base preservation on the actual computed whitespace-collapse behavior, including inherited values and modern longhands/keyword combinations, not a keyword prefix.

**Regression coverage.** break-spaces, pre/pre-wrap/pre-line controls, inherited whitespace, tabs/newlines, and inline descendants.

## F21 — Removing empty attributes changes selectors and language inheritance

**Category:** HTML minification. **Severity:** Medium.

**Source:** `single-file-core/modules/html-minifier.js:74-90`; `single-file-core/modules/html-minifier.js:213-222`.

**Evidence:** `css-state-results.json: css_empty_class; serialization-results.json: empty_lang`.

**Trigger.** compressHTML=true with an apparently empty attribute that is semantically observable.

**Observed result.** A p with class="" matched by [class] loses the attribute, so the selector no longer applies. A child lang="" under lang="en" loses its explicit empty language value.

**Cause.** The safe-to-remove list treats empty attributes as equivalent to absence. Presence selectors and inherited/overriding attribute semantics make that assumption false.

**Repair direction.** Prefer retaining empty attributes in archival output. Any removal optimization needs a semantics-aware proof covering CSS selectors and the element/attribute definition.

**Regression coverage.** Presence/exact-value attribute selectors, language boundaries, empty versus absent class/id/style, and retained scripts observing attributes.

## F22 — Unicode trimming changes actual class names

**Category:** HTML minification. **Severity:** Medium.

**Source:** `single-file-core/modules/html-serializer.js:136-137`.

**Evidence:** `serialization-results.json: class_nbsp`.

**Trigger.** Class tokens contain non-ASCII whitespace such as a leading non-breaking space.

**Observed result.** The class tokens ["a b", " c"] become ["a b", "c"]. This is a change of token identity, not only formatting.

**Cause.** The serializer maps trim() over DOMTokenList entries. These entries are already tokenized using the DOM class-token rules; broader Unicode trimming removes characters that belong to the class name.

**Repair direction.** Do not trim classList tokens. Preserve attribute bytes when exact attribute-value selectors matter, or at minimum preserve the exact token strings.

**Regression coverage.** Non-breaking spaces and other non-ASCII space characters at token boundaries, escaped CSS selectors, and ordinary ASCII-separated controls.

## F23 — Text decoding strips every interior U+FEFF

**Category:** Text fidelity. **Severity:** Medium.

**Source:** `single-file-core/core/util.js:353-378`.

**Evidence:** `serialization-results.json: interior_bom`.

**Trigger.** A fetched text resource contains U+FEFF within its content.

**Observed result.** The supplied text a+U+FEFF+b is returned as ab.

**Cause.** After decoding, the implementation globally removes U+FEFF instead of limiting encoding-signature handling to an actual leading BOM.

**Repair direction.** Keep interior characters. Rely on well-defined decoder BOM handling and separate a leading encoding signature from characters in the decoded document.

**Regression coverage.** Leading BOM, interior/repeated U+FEFF, multiple encodings, CSS strings, script/template text, and ordinary text resources.

## F24 — Conflicting HTTP and meta charsets repeatedly refetch raw pages

**Category:** Fetch and lifecycle. **Severity:** High.

**Source:** `single-file-core/core/index.js:461-496`; `single-file-core/core/util.js:294-311`.

**Evidence:** `deep-results.json: raw_charset`.

**Trigger.** saveRawPage=true and the HTTP charset disagrees with the HTML meta charset.

**Observed result.** A fixture with HTTP UTF-8 and meta windows-1252 refetches repeatedly. The test deliberately returns a failure on request six to terminate the loop; the resulting saved document is empty. Without that guard, the same mismatch triggers another fetch.

**Cause.** loadPage recursively retries with the meta charset, but saveRawPage forces a new fetch and getContent again prioritizes the response header charset. The state causing the retry never changes.

**Repair direction.** Decide charset precedence once, normalize aliases, and re-decode already captured bytes if appropriate. Bound retries and never refetch identical bytes merely to change a decoder.

**Regression coverage.** Header/meta conflicts, alias-equivalent labels, missing/invalid encodings, redirect responses, and request-count assertions.

**Qualification.** The probe imposes a sixth-response failure rather than allowing an unbounded test. The unbounded recurrence follows directly from the unchanged source state.

## F25 — Network timeout does not cover reading the response body

**Category:** Fetch and lifecycle. **Severity:** High.

**Source:** `single-file-core/core/util.js:246-288`.

**Evidence:** `serialization-results.json: body_timeout`.

**Trigger.** networkTimeout is set to a nonzero value; the uploaded default is zero.

**Observed result.** A response whose headers arrive immediately but whose arrayBuffer never settles remains pending after 100 ms with networkTimeout=10 ms.

**Cause.** The timeout race ends when fetch resolves to the Response, and the timer is cleared before awaiting the body. The underlying request is not aborted by the timeout mechanism either.

**Repair direction.** Apply one deadline to request and body consumption, with cancellation propagated through native, frame, and background transports. Settle the save even when the underlying transport cannot honor abort.

**Regression coverage.** Delayed headers, stalled/slow bodies, timeout during a chunk, cancellation, and fallback transports.

**Qualification.** This is a component probe with a deliberately unresolved body promise, not a real remote server. It demonstrates the uncovered await boundary directly.

## F26 — Resource size limits and batch scheduling do not bound peak work

**Category:** Resource budgets. **Severity:** Medium / source-backed risk.

**Source:** `single-file-core/core/util.js:288-339`; `single-file-core/core/index.js:364-403`.

**Evidence:** `Source inspection; no large multi-resource heap benchmark`.

**Trigger.** A large resource or many distinct resources are discovered at once.

**Observed result.** The whole response body is allocated before maxResourceSize rejection. BatchRequest schedules all distinct keys with Promise.all rather than a bounded queue. These two behaviors permit a large aggregate allocation even when individual resources are later rejected.

**Cause.** The existing limit is an acceptance limit on a completed resource, not a streaming byte budget. There is no corresponding global in-flight budget in this batch layer.

**Repair direction.** Add concurrency control, a total byte budget, streaming per-resource enforcement, early status/length checks where reliable, and cancellation that actually stops transport work. Keep correctness for missing or misleading Content-Length.

**Regression coverage.** Many distinct large resources, oversized streamed bodies, deceptive/missing length headers, cancellation, and observable limits on concurrent reads.

**Qualification.** This is the one finding classified solely as a source-backed performance risk. No measured peak heap or browser-crash claim is made, and the report does not assume maxResourceSize was documented as a memory guarantee.

## F27 — Capture failures leave temporary mutations in the live page

**Category:** Fetch and lifecycle. **Severity:** High.

**Source:** `single-file-core/core/helper.js:227-241`; `single-file-core/core/index.js:191-210`; `single-file-core/core/index.js:214-226`.

**Evidence:** `css-state-results.json: failed_cleanup, live_after_failure`.

**Trigger.** An exception occurs after preprocessing but before the normal postprocessing point.

**Observed result.** An injected PAGE_LOADING progress error leaves a live meta refresh renamed to disabled-http-equiv, a noscript element emptied with its fallback stored in a data attribute, and an input capture marker attached.

**Cause.** Preprocessing mutates the original document during construction. The rollback call is placed on the successful initialization path, not in a guaranteed cleanup transaction.

**Repair direction.** Wrap the entire mutation lifetime, including construction/setup and progress callbacks, in guaranteed rollback. Record previous values rather than assuming cleanup can simply remove every temporary-looking attribute.

**Regression coverage.** Exceptions at every lifecycle event and async stage, cancellation, partial preprocessing, nested frames/shadow roots, and exact comparison of the live page before and after a failed save.

## F28 — A failing progress callback can leave resource promises unsettled

**Category:** Fetch and lifecycle. **Severity:** High.

**Source:** `single-file-core/core/index.js:387-401`.

**Evidence:** `deep-results.json: callback_failure`.

**Trigger.** The per-resource onload/progress callback throws.

**Observed result.** The callback is invoked twice, the resource promise remains unsettled, and the request key remains queued.

**Cause.** The success path awaits the callback inside the fetch try block. Its failure enters catch, which awaits the same callback again before rejecting consumers or deleting the key. A second failure bypasses both.

**Repair direction.** Separate reporting errors from resource-result settlement. Define a callback-error policy, settle every consumer exactly once, and release request bookkeeping in finally.

**Regression coverage.** Throwing and rejecting callbacks on successful and failed downloads, multiple duplicate consumers, cancellation, and request-map emptiness.

## F29 — Negated task options read the literal exclamation-prefixed key

**Category:** Option wiring. **Severity:** Low.

**Source:** `single-file-core/core/index.js:323-327`.

**Evidence:** `deep-results.json: negated_option_calls`.

**Trigger.** A pipeline task uses a guard such as !removeFrames.

**Observed result.** A task guarded by !removeFrames executes once even when removeFrames=true.

**Cause.** The branch checks !options[task.option], where task.option still includes the leading !. The absent literal key makes the negated branch true.

**Repair direction.** Parse the negation marker and read the underlying option name. Test both truth values and absent values explicitly.

**Regression coverage.** A table-driven test for every positive/negative stage guard and a frame-removal integration fixture.

**Qualification.** Earlier frame removal often masks the visible impact. This is a proven option-logic defect, not a claim that the fixture visibly preserves forbidden frames.

## F30 — Recursive HTML serialization overflows on deeply nested DOMs

**Category:** Performance and robustness. **Severity:** Medium.

**Source:** `single-file-core/modules/html-serializer.js:80-127`.

**Evidence:** `serialization-results.json: serializer_depth_*`.

**Trigger.** A page programmatically constructs a sufficiently deep DOM.

**Observed result.** Depths 500, 1000, 2000, and 4000 serialize in the test environment; depth 8000 throws RangeError: Maximum call stack size exceeded.

**Cause.** The serializer uses the JavaScript call stack as the DOM traversal stack. Other recursive capture/repair walks are additional depth-sensitive paths.

**Repair direction.** Use an explicit traversal stack and bounded per-node state. Changing only string concatenation to a chunk array does not solve call-stack exhaustion.

**Regression coverage.** Deep valid DOMs built through DOM APIs, mixed namespaces, template/shadow content, and iterative traversal ordering.

**Qualification.** The failure threshold is engine/environment dependent; 8000 is the observed Chromium fixture, not a portable maximum depth.

## F31 — Nesting-repair tracking writes quadratic-length ancestry IDs

**Category:** Performance and robustness. **Severity:** Medium.

**Source:** `single-file-core/core/helper.js:295-350`.

**Evidence:** `deep-results.json: nesting_tracking`.

**Trigger.** fixInvalidNesting runs on a deep document, including a document that ultimately needs no repair.

**Observed result.** Instrumented tracking-attribute text totals are 63,001 characters at depth 250; 251,001 at 500; 1,002,001 at 1000; and 4,004,001 at 2000. For this chain fixture the total is exactly (depth+1)^2.

**Cause.** Each node ID includes its full ancestral path. Materializing that path on every node necessarily creates quadratic text across a chain, before the additional serialize/parse/map work.

**Repair direction.** Use compact node IDs and a separate parent/order table. Reuse an existing verification parse where possible and keep repair metadata proportional to the number of nodes.

**Regression coverage.** Linear metadata-size assertions, deep and wide trees, invalid-nesting repair behavior, and identical preserved content before/after optimization.

**Qualification.** Counts are instrumented generated characters, not peak heap. Recorded single-run wall times are diagnostic only, not a controlled benchmark. Related ancestry optimizations already appear in the uploaded prior patch set.

## F32 — Duplicate-resource resolution performs quadratic membership scans

**Category:** Performance and robustness. **Severity:** Medium.

**Source:** `single-file-core/core/index.js:339-355`; `single-file-core/core/index.js:390-394`.

**Evidence:** `deep-results.json: duplicate_batch`.

**Trigger.** Many consumers share one resource and participate in duplicate grouping; groupDuplicateImages is enabled by default.

**Observed result.** The membership checks require 2,001,000 comparisons for 2000 consumers; 8,002,000 for 4000; 32,004,000 for 8000; and 128,008,000 for 16000.

**Cause.** For every callback, resolution scans the duplicate callback array with includes. With all consumers grouped, the total is n(n+1)/2. The duplicates map also retains the callback arrays after resolution.

**Repair direction.** Store membership directly on the callback or use a Set; release duplicate bookkeeping when the batch is finished or canceled.

**Regression coverage.** Grouped/ungrouped mixed consumers, exact duplicate flags, a large repeated-resource fixture, and linear membership-operation counts.

**Qualification.** The test instruments includes to count indexOf-equivalent comparisons. This proves the operation count, not an exact native-engine wall-time cost. Network deduplication itself works.

## F33 — Yabson has quadratic byte copying in encoding, collection, and decoding

**Category:** Transport performance. **Severity:** High for large payloads.

**Source:** `SingleFile/src/lib/yabson/yabson.js:172-181`; `SingleFile/src/lib/yabson/yabson.js:210-233`; `SingleFile/src/lib/yabson/yabson.js:496-517`; `SingleFile/src/core/common/download.js:140-155`.

**Evidence:** `transport-results.json: copies`.

**Trigger.** Large page data or binary fields cross the yabson transport with the default 8 MiB chunks.

**Observed result.** For a 32 MiB Uint8Array payload, counted constructor/set copies total approximately 200 MiB for streamed encoding, 312 MiB for collected encoding, and 192 MiB for streamed decoding. Decoder slice copies are not included, so its count is a lower bound for the observed operations.

**Cause.** WriteStream copies the remaining input before slicing it for a chunk. The collector repeatedly copies the accumulated result. ReadStream repeatedly copies and concatenates pending prefixes while waiting for a large value.

**Repair direction.** Use bounded subarray views for writes with explicit ownership, allocate collected output once, and decode using a queue of chunks with a single destination allocation when necessary. Fix the reader as well as the writer.

**Regression coverage.** 8/16/32 MiB and larger fields, small adjacent fields, chunk boundaries, aliasing/lifetime checks, and byte-copy instrumentation in both directions.

**Qualification.** These are byte-copy counts, not peak-memory multipliers or claimed speedups. The uploaded prior 0005 patch addresses writer/collector behavior, but not the ReadStream accumulation path.

## F34 — Yabson swallows producer errors and leaves consumers waiting

**Category:** Transport correctness. **Severity:** High.

**Source:** `SingleFile/src/lib/yabson/yabson.js:246-263`; `SingleFile/src/lib/yabson/yabson.js:522-537`.

**Evidence:** `transport-results.json: throwing_getter`.

**Trigger.** A serialized object raises an error while its properties are read.

**Observed result.** A throwing content getter does not reject the serialize promise; it remains unsettled after the 150 ms observation window.

**Cause.** Initialization is launched with a catch that ignores errors, without a corresponding rejection path for the consumer waiting for the next result. The parser has a similar ignored initialization catch.

**Repair direction.** Propagate producer/parser failure to every outstanding next/value promise, clean up state, and distinguish EOF, cancellation, and failure explicitly.

**Regression coverage.** Throwing getters, unsupported values, malformed input, premature EOF, cancellation, and no permanently pending next() calls.

**Qualification.** The executed reproduction is the throwing serialization getter. Parser truncation/error variants are source-motivated regression targets, not additional executed cases.

## F35 — Yabson ignores byteOffset and byteLength for non-Uint8 typed-array views

**Category:** Transport correctness. **Severity:** Medium.

**Source:** `SingleFile/src/lib/yabson/yabson.js:354-357`.

**Evidence:** `transport-results.json: typed_view`.

**Trigger.** A serialized non-Uint8 typed array is a view into a larger backing buffer.

**Observed result.** Cloning new Uint16Array([11,22,33,44]).subarray(1,3), which should yield [22,33], does not settle within the 150 ms observation window.

**Cause.** The encoder converts the whole array.buffer to Uint8Array, ignoring the view offset and byte length. The emitted bytes no longer match the declared view payload/framing.

**Repair direction.** Construct the byte view using buffer, byteOffset, and byteLength. Preserve the original element type and declared length consistently.

**Regression coverage.** Every supported typed-array width/sign, nonzero offsets, short views, adjacent serialized fields, and values sharing a backing buffer.

**Qualification.** This is a narrow transport API bug; typical full Uint8Array page payloads do not exercise this branch.

## F36 — Exact-multiple fallback HTML downloads never send a final chunk

**Category:** Extension download transport. **Severity:** High.

**Source:** `SingleFile/src/core/common/download.js:185-197`; `SingleFile/src/core/bg/downloads.js:166-180`.

**Evidence:** `transport-results.json: download_boundaries`.

**Trigger.** The blob-URL download path fails and falls back to sending a large HTML string in chunks.

**Observed result.** A 32×1024²-character ASCII string sends two 16×1024²-character chunks, both finished=false, and then downloads.end. The receiver starts downloadContent only when a truncated message has finished=true. The 16 MiB single-chunk and 32 MiB+1-character controls complete their framing correctly.

**Cause.** The loop continues while start < content.length, but finished is computed with end > content.length rather than >=. Exact multiples never satisfy the final-message condition.

**Repair direction.** Use an inclusive final-boundary test or an explicit terminal message and ensure cleanup of partially accumulated content on error/cancel.

**Regression coverage.** Below/at/above every chunk boundary, exact multiples, forced blob fallback, multibyte text, and receiver buffer cleanup.

**Qualification.** The target download function is executed with mocked extension messaging and only UI/module plumbing removed. This is not an end-to-end installed-extension download. Boundaries are JavaScript string code units; 32 MiB describes the ASCII fixture, not arbitrary UTF-8 file size.

## F37 — Fallback fetch responses drop the final redirected URL

**Category:** Extension fetch transport. **Severity:** High.

**Source:** `SingleFile/src/lib/single-file/fetch/content/content-fetch.js:46-56`; `SingleFile/src/lib/single-file/fetch/content/content-fetch.js:61-123`; `SingleFile/src/lib/single-file/fetch/content/content-fetch.js:171-177`; `single-file-core/core/util.js:293`.

**Evidence:** `font-fetch-results.json: redirect`.

**Trigger.** A stylesheet or other base-sensitive resource redirects and is fetched through an extension fallback wrapper.

**Observed result.** The supplied old/style.css response reports a final URL of new/main.css and contains url("sprite.svg"). The actual content-fetch wrapper plus core requests old/sprite.svg instead of new/sprite.svg.

**Cause.** The response-like wrapper exposes status, headers, and bytes but loses the final response URL used by core to establish the resource base.

**Repair direction.** Carry final response URLs through every background/frame/XHR response message and wrapper. Use XHR.responseURL where that transport applies; preserve the existing native fetch behavior.

**Regression coverage.** Redirected CSS with relative imports/images/fonts, multi-hop redirects, native versus fallback equivalence, and frame fetches.

**Qualification.** The native Response path can retain its URL; this finding concerns fallback wrappers. The probe executes the real wrapper with a mocked browser.runtime response, not a real cross-origin request.

## F38 — Archive resource substitution changes literal page text

**Category:** Archive extraction. **Severity:** High.

**Source:** `single-file-core/processors/compression/compression-extract.js:187-239`.

**Evidence:** `archive-results.json: archive_substitution`.

**Trigger.** A literal text string in a compressed page happens to equal an archive resource path.

**Observed result.** Through actual compressed core output, actual ZIP creation, and actual extraction, `<p>The file is images/0.svg</p>` becomes a paragraph containing the image data URI. The legitimate img src is replaced too.

**Cause.** The extractor performs global substring replacement over full text resources rather than relocating only resource references. Literal page text is indistinguishable from a URL occurrence to this code.

**Repair direction.** Use structured HTML attribute and CSS resource-node relocation, with an explicit manifest/context. Do not search-and-replace resource names across arbitrary page text.

**Regression coverage.** Literal filenames in prose, attributes that are not URLs, inline script/JSON strings where retained, overlapping resource names, escaping, and actual archive reopen.

**Qualification.** The executed proof is paragraph-text corruption with noBlobURL=true; default blob substitution has the same unstructured replacement mechanism. Standalone script resources are skipped by this loop, so this is not a claim that every script file is rewritten.

## F39 — In-place archive navigation leaves declarative shadow roots inert

**Category:** Archive display. **Severity:** High.

**Source:** `single-file-core/processors/compression/compression-display.js:53-78`; `single-file-core/processors/compression/compression-router.js:182`.

**Evidence:** `archive-results.json: inplace_shadow`.

**Trigger.** Archive display uses its inPlace branch, including the routing path that selects it for suitable pages.

**Observed result.** After display, the shadow host has no shadowRoot and still contains an inert template with shadowrootmode.

**Cause.** The DOMParser/adoptNode/replaceChildren path does not instantiate these declarative shadow roots. Moving the template nodes into the live document does not reproduce a normal document parsing path.

**Repair direction.** Use a declarative-shadow-aware parsing/hydration strategy, including nested and closed roots, or fall back to the document-writing path where appropriate.

**Regression coverage.** Initial display versus in-place navigation, open/closed/nested roots, root flags, adopted CSS, and back/forward navigation.

**Qualification.** This is a component display test. The normal non-inPlace document.write path is different and is not claimed to have this failure.

## F40 — Archive noscript preprocessing rewrites CSS and JavaScript literals

**Category:** Archive display. **Severity:** Medium.

**Source:** `single-file-core/processors/compression/compression-display.js:51-52`.

**Evidence:** `archive-results.json: display_noscript_string`.

**Trigger.** The HTML string contains the characters <noscript> inside literal raw-text content.

**Observed result.** A style rule `p::before{content:"<noscript>"}` becomes content:"<template disabled-noscript>". Computed generated content confirms the visible string has changed.

**Cause.** A whole-HTML regular expression substitutes noscript opening/closing tags without respecting raw-text contexts or distinguishing markup tokens from literal strings.

**Repair direction.** Transform actual noscript nodes or use an HTML tokenization step that respects raw-text states. Preserve literal strings in CSS, scripts, and other text contexts.

**Regression coverage.** Real noscript elements, noscript-like literal strings, comments, tag-name prefixes, case variations, and script/style raw-text contexts.

## Performance interpretation

The strongest measured performance issues are explicit repeated work, not stylistic objections to JavaScript:

| Path | Measured evidence | What is not being claimed |
|---|---|---|
| Yabson streamed encode, 32 MiB payload | Approximately 200 MiB of counted byte copies | Not 200 MiB peak heap; not a measured end-to-end save speedup |
| Yabson collected encode, 32 MiB payload | Approximately 312 MiB of counted byte copies | Not an extension-wide memory multiplier |
| Yabson streamed decode, 32 MiB payload | Approximately 192 MiB of counted copies, excluding native slice copies | Decoder costs are not fixed by a writer-only patch |
| Nesting IDs, depth 2000 | 4,004,001 tracking characters, exactly quadratic in the chain fixture | Not a claim that every ordinary wide page has this cost |
| Duplicate callbacks, 16,000 consumers | 128,008,000 membership comparisons | Network fetching itself is still deduplicated |
| Deep serializer | Stack overflow at depth 8000 in this Chromium environment | Not a universal depth limit |

I did **not** infer that `text += fragment` is necessarily quadratic on the target JavaScript engine. Rope representations and flattening make that a measurement question. A chunk-array builder can reduce particular copying patterns, but `parts.join("")` still constructs a final string and does not eliminate maximum string length or recursive traversal limits. Any claim that it supports arbitrarily large pages would be unjustified.

Additional source-observed candidates, not promoted to separately confirmed findings, are repeated selector matching/ancestry work; yabson object-reference arrays searched with includes/indexOf; resource-by-text-resource scans during archive extraction; and object-URL/cache lifetime during multi-page archive navigation. They deserve representative profiling and bounded-lifetime tests before optimization claims. They are not established memory leaks or measured bottlenecks in this review.

## The existing review and patches in the upload

The upload already contains `SingleFile/ai-code-reviews/claude.md` and patches 0001–0005. They were inspected after the independent source/probe passes, so overlap is explicit rather than presented as novel work. They target **core 1.5.84**, whereas the supplied core is **1.5.121**. Their original performance claims were not independently revalidated and are not repeated as this review's benchmark results.

The proposals for chunked HTML output, ancestry/eligibility memoization, and linear yabson writing are relevant starting points, but should not be applied as proof of fidelity. In particular, patch 0001 preserves important serializer semantics rather than fixing the text/namespace issues reported here, and patch 0005 addresses write/collection copying while leaving the decoder accumulation issue. Rebase each patch, assert unchanged behavior where intended, then separately test the corrected behaviors identified in this report. Byte-for-byte equivalence with the old output can preserve old bugs.

## Build/release wiring matters

`SingleFile/rollup.config.dev.js:4` resolves modules from the sibling directory. `SingleFile/rollup.config.js:4` resolves from node_modules, and `SingleFile/build-extension.sh` runs npm ci before the production build. Therefore editing the sibling core alone is not evidence that the production extension contains that edit. Package or link the patched dependency deliberately, verify the resolved core version/hash in CI, and test the actual release artifact after source-level tests. This is a build-wiring caveat, not an allegation that the current configuration is inherently wrong.

## Regression strategy

Use a matrix of **live DOM → core snapshot → saved HTML/archive → reopened DOM**, and compare invariants at the end of the chain. Add focused fixtures for normal and important cascade layers, scope proximity, rollback/fallback CSS, redirected and nested resources, control state, Unicode text, CSSOM mutations, shadow roots, parser-sensitive text, and exact transport boundaries. Run both inline and compressed output paths and both compressed initial-display and in-place navigation paths.

For CSS, compare computed styles of the relevant target before and after rather than merely asserting that an output selector exists. For resources, assert fixture request URLs and assert that required offline resources are present; a syntactically valid saved stylesheet can still reference a missing network resource. For text and form values, compare exact code points and final DOM values, not a normalized pretty-printed string. For async work, assert every promise settles on success, failure, cancellation, callback failure, and EOF. For performance, use operation counts or memory/copy budgets where deterministic, then separately benchmark production-like pages.

The ideal conservative invariant is: **when the capture code cannot prove that removing something preserves the intended snapshot, keep it**. This trades some bytes for correctness and avoids silently redefining browser semantics inside an incomplete optimizer. It still requires explicit product decisions about static snapshots versus retained interactivity; this review does not assume all original runtime behavior must be replayed when the selected options intentionally remove scripts or animations.

## Standards references

These references support the specific browser/grammar rules discussed above; source findings and probe outputs remain the direct evidence for the uploaded code.

- **[S1] CSS Cascading and Inheritance Level 6**, cascade sorting and scoping: https://www.w3.org/TR/css-cascade-6/
- **[S2] CSS Cascading and Inheritance Level 5**, layer ordering/identity and rollback: https://drafts.csswg.org/css-cascade-5/
- **[S3] CSS Images Level 4**, image-set image candidates: https://drafts.csswg.org/css-images-4/
- **[S4] CSSOM Level 1**, final CSS style sheets and adopted sheets: https://drafts.csswg.org/cssom-1/
- **[S5] HTML Standard, syntax**, pre/textarea leading line feeds: https://html.spec.whatwg.org/multipage/syntax.html
- **[S6] HTML Standard, interaction**, hidden attribute states: https://html.spec.whatwg.org/multipage/interaction.html
- **[S7] CSS Fonts Level 4**, unicode-range code points: https://drafts.csswg.org/css-fonts/

References checked during the review. Some CSS documents are working/editor drafts; observed Chromium before/after behavior is stated separately from the normative model. The review does not claim to establish cross-browser equivalence from one engine.
