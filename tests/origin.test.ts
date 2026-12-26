import { expect, test } from 'vitest';
import { isSameOrigin } from '~/server/origin';

const from = (headers: Record<string, string>) =>
  isSameOrigin(new Request('https://ferment.example/ticket/x', { method: 'POST', headers: { host: 'ferment.example', ...headers } }));

test('only this site can send its forms', () => {
  expect(from({ origin: 'https://ferment.example' })).toBe(true);
  expect(from({ origin: 'https://evil.example' })).toBe(false);
  expect(from({ 'sec-fetch-site': 'cross-site' })).toBe(false);
  // A page with a strict referrer policy sends the word "null".
  expect(from({ origin: 'null', 'sec-fetch-site': 'same-origin' })).toBe(true);
  expect(from({ origin: 'null', 'sec-fetch-site': 'cross-site' })).toBe(false);
  expect(from({ origin: 'null' })).toBe(false);
});
