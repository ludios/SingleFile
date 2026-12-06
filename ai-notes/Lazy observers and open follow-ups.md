In Oct 2026 the user asked that SingleFile run as little code as possible on pages that are never saved: no MutationObserver/IntersectionObserver until a capture. Core side: commits 92f9e9a, 5aab563, 5a4cb96 on `../single-file-core` `prime`; extension side on `prime` here (fixes from reviews in b9f8acdd..9477d395; deferring the Escape listener was reverted because page capture listeners would run first). Reopened documents are handled by the page-world open/write hook announcing `single-file-document-open`, not by observers.

Open follow-ups (reported to the user, unfixed):

- Each manual capture re-injects `single-file-frames.js`, adding another frame-tree `message` listener per frame, so cross-origin subframes process INIT_REQUEST once per previous capture.
- content-bootstrap sends `bootstrap.init` on every page load.
- A `document.write()` from a dynamically inserted script while loading isn't announced (it has `currentScript`), so its listeners are lost for good.

Real-browser checks drove the lib bundles in a Chrome CDP isolated world and a Firefox BiDi sandbox. Firefox sandboxes forbid reading page-owned TypedArrays, so a harness fetch must copy bytes.
