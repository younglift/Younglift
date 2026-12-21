import type { Category, ChatMessage, Maker } from './types';

const byCategory: Partial<Record<Category, string[]>> = {
  jewelry: ['Other sizes?', 'Can I wear it in water?'],
  ceramics: ['Can I pick a glaze?', 'What are the dimensions?'],
  crochet: ['Other colours?', 'Which yarn do you use?'],
  clothing: ['Other sizes?', 'How does it fit?'],
  accessories: ['Other colours?', 'What are the dimensions?'],
  home: ['What are the dimensions?'],
  prints: ['Other sizes?', 'Does it come framed?'],
};

function questionKey(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function chatSuggestions(
  maker: Pick<Maker, 'categories' | 'customRequestsOpen' | 'giftWrap'>,
  messages: Pick<ChatMessage, 'fromMe' | 'text'>[],
  category = maker.categories[0],
) {
  const asked = new Set(messages.filter(m => m.fromMe).map(m => questionKey(m.text)));
  const questions = [
    'When does it ship?',
    ...(maker.giftWrap?.enabled ? ['Gift wrap?'] : []),
    ...(byCategory[category] ?? []),
    ...(maker.customRequestsOpen ? ['Do you take custom orders?'] : []),
    'How do I care for it?',
    'Could I see more photos?',
    'Do you offer tracking?',
  ];
  return questions.filter(q => !asked.has(questionKey(q))).slice(0, 3);
}
