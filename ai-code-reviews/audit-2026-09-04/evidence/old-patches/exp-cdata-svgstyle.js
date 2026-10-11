import { JSDOM } from "npm:jsdom@25";
const dom = new JSDOM("<!DOCTYPE html><html><head></head><body></body></html>");
const { window } = dom;
const doc = new window.DOMParser().parseFromString(
  `<!DOCTYPE html><html><body><svg><style>a &lt; b &amp;amp; .x>.y{} <![CDATA[ .c{fill:red} ]]></style><text><![CDATA[Hi <there>]]></text></svg><p>&lt;&amp;<div>a</div></body></html>`, "text/html");
const svgStyle = doc.querySelector("svg style");
console.log("svg style namespace:", svgStyle.namespaceURI, "tagName:", svgStyle.tagName);
console.log("svg style childNodes types:", Array.from(svgStyle.childNodes).map(n => n.nodeType + ":" + JSON.stringify(n.textContent)));
const text = doc.querySelector("svg text");
console.log("svg text childNodes types:", Array.from(text.childNodes).map(n => n.nodeType + ":" + JSON.stringify(n.textContent)));
console.log("jsdom innerHTML of svg:", doc.querySelector("svg").outerHTML);
globalThis.Node = window.Node;
const ser = await import("/tmp/claude-1000/-home-at-code-chrome-SingleFile/a4d63252-62f1-4956-ab4c-6d8c2ccfef7d/scratchpad/single-file-core/modules/html-serializer.js");
const out = ser.process(doc, false);
console.log("html-serializer output:", out.slice(out.indexOf("<svg")));
// re-parse the serializer output and compare svg style text
const doc2 = new window.DOMParser().parseFromString(out, "text/html");
console.log("re-parsed svg style text:", JSON.stringify(doc2.querySelector("svg style")?.textContent), "children of svg:", Array.from(doc2.querySelector("svg").childNodes).map(n=>n.nodeName).join(","));
console.log("original svg style text:", JSON.stringify(svgStyle.textContent));
