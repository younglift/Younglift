// Run with node --experimental-strip-types --test scripts/test-chat-suggestions.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatSuggestions } from '../lib/chatSuggestions.ts';

const maker = {
  categories: ['jewelry' as const],
  customRequestsOpen: true,
  giftWrap: { enabled: true, description: 'Gift box', priceCents: 500 },
};
const sent = (text: string) => ({ fromMe: true, text });

test('sent questions are replaced only in the current thread', () => {
  const initial = chatSuggestions(maker, []);
  const history = [sent('  GIFT   wrap!! '), sent('Other sizes?')];
  const next = chatSuggestions(maker, history);
  assert.equal(next.length, 3);
  assert.equal(next.includes('Gift wrap?'), false);
  assert.equal(next.includes('Other sizes?'), false);
  assert.deepEqual(chatSuggestions(maker, history), next);
  assert.deepEqual(chatSuggestions(maker, []), initial);
});

test('maker replies, photos and unrelated messages do not use up suggestions', () => {
  const messages = [{ fromMe: false, text: 'Gift wrap?' }, sent(''), sent('Thank you!')];
  assert.deepEqual(chatSuggestions(maker, messages), chatSuggestions(maker, []));
});

test('the selected piece takes priority over the default category', () => {
  const questions = chatSuggestions(maker, [], 'ceramics');
  assert.ok(questions.includes('Can I pick a glaze?'));
  assert.ok(!questions.includes('Other sizes?'));
});

test('questions run out without repeating or offering disabled services', () => {
  const closed = { ...maker, customRequestsOpen: false, giftWrap: undefined };
  const history: ReturnType<typeof sent>[] = [];
  for (let i = 0; i < 20; i++) {
    const questions = chatSuggestions(closed, history);
    if (!questions.length) break;
    assert.ok(questions.length <= 3);
    assert.ok(!questions.includes('Gift wrap?'));
    assert.ok(!questions.includes('Do you take custom orders?'));
    assert.ok(!history.some(m => questions.includes(m.text)));
    history.push(sent(questions[0]));
  }
  assert.ok(history.length > 3);
  assert.deepEqual(chatSuggestions(closed, history), []);
});
