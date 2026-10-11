// Deterministic synthetic page generator for the P0 harnesses.
// generatePage(seed, targetNodes) -> { html, approxNodes }

export function mulberry32(a) {
	return function () {
		a |= 0; a = a + 0x6D2B79F5 | 0;
		let t = Math.imul(a ^ a >>> 15, 1 | a);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}

const TEXTS = [
	"Hello world", "a & b", "x < y > z", "nbsp here", "  multiple   spaces \n\n\n and\tnewlines  ", "plain",
	"quote \" and ' apostrophe", "unicode é ü 漢字", "</div> fake end", "&amp; entity-looking", " ", "\n\t",
	"trailing space ", "a<b", "\r\n windows \r\n", "form\ffeed", "long text ".repeat(8)
];
const ATTRS = [
	["class", "  a  b   c "], ["class", "x y"], ["data-v", "he said \"hi\""], ["title", "it's"], ["data-amp", "a & b"],
	["data-nb", "x y"], ["data-eq", "a=b"], ["data-sp", "a b"], ["data-plain", "abc"], ["style", ""], ["onclick", ""],
	["lang", ""], ["dir", "  "], ["aria-label", "<tag>"], ["data-tick", "`tick`"], ["data-empty", ""], ["xml:lang", "en"],
	["hidden", ""], ["data-url", "http://x/?a=1&b=2"], ["style", "color: red; margin: 0 1px"], ["style", "display:none"],
	["style", "visibility:hidden"], ["data-both", "it's \"both\""], ["disabled", "disabled"], ["checked", "true"]
];

function esc(text) {
	return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escAttr(value) {
	return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

export function generatePage(seed, targetNodes) {
	const rnd = mulberry32(seed);
	let n = 0;
	let idCounter = 0;
	const pick = array => array[Math.floor(rnd() * array.length)];
	const text = () => { n++; return esc(pick(TEXTS)); };
	const ws = () => { n++; return pick(["\n", "\n  ", " ", "\n\t\t", "  \n  \n  "]); };
	function attrs(extra = []) {
		const count = Math.floor(rnd() * 4);
		const used = new Set();
		let result = "";
		for (let i = 0; i < count; i++) {
			const [name, value] = pick(ATTRS);
			if (used.has(name)) continue;
			used.add(name);
			result += " " + name + "=\"" + escAttr(value) + "\"";
		}
		if (rnd() < 0.15) result += " id=\"id" + (idCounter++) + "\"";
		for (const a of extra) result += " " + a;
		return result;
	}
	function el(tag, inner, extra) {
		n++;
		return "<" + tag + attrs(extra) + ">" + inner + "</" + tag + ">";
	}
	function deep(d) {
		if (d <= 0) return leaf();
		const tag = pick(["div", "section", "article", "span", "main", "aside", "nav", "div", "div"]);
		let inner = "";
		if (rnd() < 0.7) inner += ws();
		if (rnd() < 0.5) inner += text();
		inner += deep(d - 1);
		if (rnd() < 0.5) inner += text();
		if (rnd() < 0.7) inner += ws();
		return el(tag, inner);
	}
	function leaf() {
		const r = rnd();
		if (r < 0.3) return el("p", text() + " " + el("b", text()) + " " + el("a", text(), ["href=\"?a=1&amp;b=2\""]) + text()) + (rnd() < 0.5 ? el("div", text()) : el("p", text()));
		if (r < 0.5) return el("span", text());
		if (r < 0.6) { n += 2; return "<img src=\"a.png\" alt=\"\"><br>"; }
		if (r < 0.7) return el("em", text()) + "<!-- comment " + esc(pick(TEXTS)) + " -->";
		if (r < 0.8) return el("p", text());
		return text();
	}
	function list() {
		const tag = pick(["ul", "ol"]);
		let inner = "";
		const count = 2 + Math.floor(rnd() * 6);
		for (let i = 0; i < count; i++) {
			inner += ws() + el("li", text() + (rnd() < 0.3 ? el("ul", el("li", text()) + el("li", text())) : ""));
		}
		const dl = el("dl", el("dt", text()) + el("dd", text()) + el("dt", text()) + el("dd", text()));
		return el(tag, inner + ws()) + dl;
	}
	function table() {
		const rows = 2 + Math.floor(rnd() * 6);
		let body = "";
		for (let i = 0; i < rows; i++) body += ws() + el("tr", el("td", text()) + el("td", text()) + el("th", text()));
		return el("table", ws() + el("caption", text()) + ws() + el("colgroup", "<col><col>") + ws() + el("thead", el("tr", el("th", text()) + el("th", text()))) + el("tbody", body + ws()) + el("tfoot", el("tr", el("td", text()))) + ws());
	}
	function form() {
		n += 4;
		return el("form", el("select", el("optgroup", el("option", text(), ["value=\"1\"", "selected"]) + el("option", text())) + el("option", text())) +
			"<input type=\"checkbox\" checked=\"checked\" disabled=\"disabled\" value=\"\">" + el("textarea", "  keep   spaces \n\n  here  ") + "<input type=\"text\" value=\"v\">" + el("label", text()), ["method=\"get\"", "action=\"x\""]);
	}
	function misc() {
		const r = rnd();
		n++;
		if (r < 0.1) return "<pre>  keep\n\n\n   this   " + el("code", text()) + " </pre>";
		if (r < 0.2) return el("ruby", text() + el("rt", text()) + el("rp", "("));
		if (r < 0.3) { n += 6; return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"><g><path d=\"M0 0 L1 1\"/><text>svg &amp; text</text><style>.a>.b{fill:red}</style><use xlink:href=\"#a\"/><foreignObject><div>fo</div></foreignObject></g></svg>"; }
		if (r < 0.4) return "<script type=\"text/javascript\">var s = \"<\\/script>\", t = a < b && c > d; //</script>" + "<script>if (x) { y = \"</style>\"; }</script>";
		if (r < 0.45) return "<script type=\"application/ld+json\">{ \"@context\" : \"https://schema.org\",  \"name\" : \"X\" }</script>";
		if (r < 0.5) return "<script type=\"module\">let a = 1;</script>";
		if (r < 0.6) return "<style media=\"all\">.x > .y { color: red } /* </style */</style>" + "<style media=\"screen\" type=\"text/css\">.z { margin: 0 }</style>";
		if (r < 0.65) return "<!--[if IE]><p>ie</p><![endif]-->" + el("div", text());
		if (r < 0.7) return "<template><div class=\"t\">tmpl <span>x</span></div></template>";
		if (r < 0.78) return el("details", el("summary", text()) + el("p", text() + el("span", text(), ["style=\"display:none\""]))) ;
		if (r < 0.85) return el("div", "  spaced   text  " + el("span", "  more  "), ["data-single-file-preserved-space-element=\"\""]);
		if (r < 0.9) return el("div", text() + el("span", text()) + el("meta", "", ["name=\"inside-hidden\""]) + el("img", "", ["src=\"h.png\""]), ["style=\"display:none\""]);
		if (r < 0.95) { n += 2; return "<div a\"b=\"1\" c/d=\"2\">badattr</div><noscript><img src=\"n.png\"></noscript><iframe src=\"about:blank\"></iframe>"; }
		return el("div", el("input", "", ["type=\"password\"", "value=\"p\""]) + el("video", el("source", "", ["src=\"v.mp4\""]), ["src=\"v.mp4\""]) + el("canvas", "", ["width=\"2\"", "height=\"2\""]));
	}
	function chunk() {
		const r = rnd();
		if (r < 0.45) return deep(5 + Math.floor(rnd() * 26));
		if (r < 0.6) return leaf();
		if (r < 0.7) return list();
		if (r < 0.8) return table();
		if (r < 0.85) return form();
		return misc();
	}
	const parts = [];
	let chunks = 0;
	while (n < targetNodes) {
		parts.push(chunk());
		if (++chunks % 50 == 0) parts.push("<div class=\"host\">host</div>");
	}
	const head = "<head>\n<meta charset=\"utf-8\">\n<title>T &amp; \"x\" &lt;</title>\n<meta name=\"viewport\" content=\"width=device-width\">\n" +
		"<link rel=\"stylesheet\" href=\"a.css\" media=\"all\">\n<style media=\"all\" type=\"text/css\">body{color:red} .h{display:none}</style>\n" +
		"<script type=\"text/javascript\">var a = \"<\\/script>\";</script>\n<script type=\"application/ld+json\">{ \"a\" : [1, 2] }</script>\n" +
		"<!-- head comment -->\n<base href=\"http://example.com/\">\n<noscript><meta name=\"ns\"></noscript>\n</head>";
	const html = "<!DOCTYPE html>\n<html lang=\"en\">" + head + "\n<body class=\" b1  b2 \">\n" + parts.join("\n") + "\n</body></html>";
	return { html, approxNodes: n };
}
