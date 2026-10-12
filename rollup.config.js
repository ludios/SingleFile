// Model-output: Claude Opus 5.5

import resolve from "@rollup/plugin-node-resolve";

// [entry point, bundle in lib/, format, global defined by a umd bundle]
const BUNDLES = [
	["single-file-core/single-file.js", "single-file.js", "umd", "singlefile"],
	["single-file-core/single-file-frames.js", "single-file-frames.js", "umd", "singlefile"],
	["single-file-core/single-file-bootstrap.js", "single-file-bootstrap.js", "umd", "singlefileBootstrap"],
	["single-file-core/single-file-hooks-frames.js", "single-file-hooks-frames.js", "iife"],
	["single-file-core/single-file-infobar.js", "single-file-infobar.js", "iife"],
	["single-file-core/vendor/zip/z-worker.js", "single-file-z-worker.js", "es"],
	["single-file-core/vendor/zip/zip.js", "single-file-zip.js", "es"],
	["single-file-core/vendor/zip/zip.min.js", "single-file-zip.min.js", "es"],
	["single-file-core/single-file-archive.js", "single-file-archive.js", "es"],
	["single-file-core/single-file-editor-helper.js", "single-file-extension-editor-helper.js", "umd", "singlefile"],
	["src/core/content/content-bootstrap.js", "single-file-extension-bootstrap.js", "iife"],
	["src/core/content/content-frames.js", "single-file-extension-frames.js", "iife"],
	["src/index.js", "single-file-extension-core.js", "umd", "extension"],
	["src/core/content/content.js", "single-file-extension.js", "iife"],
	["src/ui/content/content-ui-editor-web.js", "single-file-extension-editor.js", "iife"],
	["src/lib/single-file/browser-polyfill/chrome-browser-polyfill.js", "chrome-browser-polyfill.js", "iife"],
	["src/core/bg/index.js", "single-file-extension-background.js", "iife"],
	["src/lib/single-file/background.js", "single-file-background.js", "iife"],
	["src/lib/web-stream/index.js", "web-stream.js", "iife"]
];

export default BUNDLES.map(([input, file, format, name]) => ({
	input,
	output: { file: "lib/" + file, format, name },
	context: "this",
	plugins: [resolve()]
}));
