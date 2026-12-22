// The home page must only promise what the app gives you. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('says a second dog needs Plus', () => {
  assert.match(page, /Plus lets you add up to six/);
});

test('does not promise new players three challenges a week, because they get two', () => {
  assert.doesNotMatch(page, /Three new goals/i);
});

test('the collection counts add up to the totals', () => {
  const plus = page.slice(page.indexOf('class="plus'), page.indexOf('id="how"'));
  const cards = page.slice(page.indexOf('class="cards"'), page.indexOf('class="total'));
  const sum = (text, pattern) => [...text.matchAll(pattern)].reduce((total, match) => total + Number(match[1]), 0);
  assert.equal(sum(cards, /data-count="(\d+)"/g), 665);
  assert.equal(sum(plus, /<b>(\d+)<\/b>/g), 371);
});
