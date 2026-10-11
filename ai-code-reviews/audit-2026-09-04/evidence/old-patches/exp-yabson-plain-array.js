// What yabson does with pageData.content when it is a plain Array of byte values (CORE/single-file.js:131 Array.from(new Uint8Array(...)))
const orig = await import("./yabson/yabson.js");
const patched = await import("./yabson/yabson-patched.js");
for (const kb of [64, 256, 1024]) {
  const bytes = new Uint8Array(kb * 1024); for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31) & 255;
  const asArray = Array.from(bytes);
  for (const [name, mod] of [["orig", orig], ["patched", patched]]) {
    let t = performance.now(); const outArr = await mod.serialize({ content: asArray }); const msArr = performance.now() - t;
    t = performance.now(); const outU8 = await mod.serialize({ content: bytes }); const msU8 = performance.now() - t;
    console.log(`[plain-array] ${kb}KB ${name}: Array content -> ${msArr.toFixed(0)} ms, ${outArr.length} bytes out (${(outArr.length / bytes.length).toFixed(2)}x); Uint8Array content -> ${msU8.toFixed(0)} ms, ${outU8.length} bytes out`);
  }
}
