import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const bytes = await readFile(new URL('../target/wasm32-unknown-unknown/release/safari_markdown_core.wasm', import.meta.url));
const module = await WebAssembly.compile(bytes);
assert.deepEqual(WebAssembly.Module.imports(module), [], 'runtime must have no imports/network');
const { exports: wasm } = await WebAssembly.instantiate(module);
for (const name of ['alloc', 'dealloc', 'render']) assert.equal(typeof wasm[name], 'function', name);
assert.ok(wasm.memory instanceof WebAssembly.Memory);
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
function render(input) {
  const data = typeof input === 'string' ? encoder.encode(input) : input;
  const ptr = wasm.alloc(data.length) >>> 0;
  if (ptr !== 0) new Uint8Array(wasm.memory.buffer, ptr, data.length).set(data);
  const result = wasm.render(ptr, data.length);
  const outPtr = Number(result & 0xffffffffn);
  const outLen = Number(result >> 32n);
  try {
    return JSON.parse(decoder.decode(new Uint8Array(wasm.memory.buffer, outPtr, outLen)));
  } finally {
    wasm.dealloc(ptr, data.length);
    wasm.dealloc(outPtr, outLen);
  }
}
assert.deepEqual(render('# Olá 🦀'), { version: 1, html: '<h1>Olá 🦀</h1>\n' });
assert.match(render('| A |\n| - |\n| B |').html, /<table>/);
assert.match(render('```js\n<x>\n```').html, /&lt;x&gt;/);
assert.ok(!render('<script>alert(1)</script>').html.includes('<script>'));
assert.ok(!render('[x](javascript:alert(1))').html.includes('href='));
assert.ok(!render('![alt](https://remote.example/x)').html.includes('<img'));
assert.deepEqual(render(new Uint8Array([255])), { version: 1, error: 'input is not valid UTF-8' });
assert.deepEqual(render(new Uint8Array(1048577)), { version: 1, error: 'input exceeds 1048576 bytes' });
assert.equal(render('x'.repeat(1048576)).html.length, 1048584);
assert.deepEqual(render(''), { version: 1, html: '' });
for (let i = 0; i < 1000; i++) assert.match(render(`ciclo ${i} café`).html, /café/);
assert.equal(wasm.alloc(1048577), 0, 'oversize allocation must be refused');
console.log('PASS: Wasm ABI, zero imports, safety, UTF-8, exact 1 MiB boundary, 1000 allocation/free cycles');
