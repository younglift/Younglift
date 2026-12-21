#!/usr/bin/env bash
# Compile the mock and its runtime dependencies for Node, without a real browser or account.
set -eu
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
# A small tsconfig, so the "@/..." imports (the mock loads lib/data/catalog) compile too.
printf '%s' "{ \"extends\": \"$PWD/tsconfig.json\",
  \"compilerOptions\": { \"outDir\": \"$out/js\", \"rootDir\": \"$PWD\", \"module\": \"commonjs\", \"moduleResolution\": \"node\", \"target\": \"es2020\",
    \"noEmit\": false, \"incremental\": false, \"plugins\": [] },
  \"include\": [], \"files\": [\"$PWD/lib/data/mock.ts\"] }" > "$out/tsconfig.json"
node_modules/.bin/tsc -p "$out/tsconfig.json" --noCheck
node - "$out/js" <<'JS'
const assert = require('node:assert/strict');
const Module = require('node:module');
const resolve = Module._resolveFilename;   // map "@/x" to the compiled copy of x
Module._resolveFilename = function (req, ...rest) { return resolve.call(this, req.startsWith('@/') ? process.argv[2] + '/' + req.slice(2) : req, ...rest); };
const data = require(process.argv[2] + '/lib/data/mock.js');
const store = new Map();
let full = false;
global.window = { localStorage: {
  getItem(key) { return store.get(key) ?? null; },
  setItem(key, value) {
    if (full) throw new DOMException('Full', 'QuotaExceededError');
    store.set(key, value);
  },
} };
async function test() {
  const thread = () => data.getMessages('inez');
  const doc = { fileName: 'example.txt', fileUrl: 'data:application/octet-stream;base64,YQ==' };
  const send = () => data.sendMessage('inez', 'test caption', undefined, undefined, doc);
  data._setChatOwner('A');
  const start = (await thread()).length;
  await send();
  assert.equal((await thread()).length, start + 1);
  assert.ok(!store.get('uplift-demo-v3').includes(doc.fileName));
  data._setChatOwner('B');
  assert.equal((await thread()).length, start);
  await assert.rejects(data.sendMessage('inez', '', undefined, undefined, doc, 'A'), /account changed/);
  full = true;
  await assert.rejects(send(), { name: 'QuotaExceededError' });
  assert.equal((await thread()).length, start);
  full = false;
  await data.sendMessage('inez', 'second user');
  data._setChatOwner(null);
  assert.equal((await thread()).length, start);
  data._setChatOwner('A');
  assert.equal((await thread()).at(-1).fileUrl, doc.fileUrl);
  data._setChatOwner('B');
  assert.equal((await thread()).at(-1).text, 'second user');
  console.log('Chat storage, account switching and quota rollback passed');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
JS
