// node --experimental-strip-types --test scripts/test-chat-files.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileProblem, MAX_CHAT_FILE, readDocument } from '../lib/chatFiles.ts';

test('photo drafts and small documents are accepted', () => {
  for (const [name, type] of [['image.webp', 'image/webp'], ['notes.TXT', ''], ['sketch.pdf', 'application/pdf']]) {
    assert.equal(fileProblem({ name, type, size: 345 }), '');
  }
});
test('reject unsupported, empty, oversized and mislabelled files', async () => {
  assert.ok(fileProblem(new File(['x'], 'run.exe')));
  assert.ok(fileProblem(new File([], 'empty.txt')));
  assert.ok(fileProblem({ name: 'large.pdf', type: 'application/pdf', size: MAX_CHAT_FILE + 1 }));
  await assert.rejects(readDocument(new File(['not a PDF'], 'bad.pdf')), /Invalid PDF/);
  await assert.rejects(readDocument(new File([new Uint8Array([255])], 'binary.txt')), /encoded data/);
});
