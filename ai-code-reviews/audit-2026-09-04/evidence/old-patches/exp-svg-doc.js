import { JSDOM, VirtualConsole } from "npm:jsdom@25";
const silent = new VirtualConsole();
const svgDom = new JSDOM(`<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="5" height="5"/></svg>`, { contentType: "image/svg+xml", virtualConsole: silent });
const w = svgDom.window;
console.log("svg doc: body =", w.document.body, "documentElement =", w.document.documentElement.tagName);
Object.assign(globalThis, { window: w, document: w.document, Document: w.Document, HTMLElement: w.HTMLElement, SVGElement: w.SVGElement, Node: w.Node, CustomEvent: w.CustomEvent, MutationObserver: w.MutationObserver, DOMParser: w.DOMParser, FileReader: w.FileReader });
const helper = await import("/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/single-file-core/core/helper.js");
const options = { removeHiddenElements: true, removeUnusedFonts: true, compressHTML: true, moveStylesInHead: true, loadDeferredImages: true, blockVideos: true };
try { const info = helper.preProcessDoc(w.document, w, options); console.log("svg doc preProcessDoc OK, marked:", info.markedElements.length); }
catch (e) { console.log("svg doc preProcessDoc THROWS:", e.constructor.name, e.message); }
// XHTML document has a body
const xDom = new JSDOM(`<html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body><p>hi</p></body></html>`, { contentType: "application/xhtml+xml", virtualConsole: silent });
try { const info = helper.preProcessDoc(xDom.window.document, xDom.window, options); console.log("xhtml doc preProcessDoc OK, marked:", info.markedElements.length); }
catch (e) { console.log("xhtml doc preProcessDoc THROWS:", e.constructor.name, e.message); }
