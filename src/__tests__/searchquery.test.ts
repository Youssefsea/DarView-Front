import { describe, it, expect } from 'vitest';
import { capQuery, filterNum, SEARCH_Q_MAX } from '@/lib/searchQuery';
describe('search query cap mirrors the API q limit (120)', () => {
  it('leaves a short query untouched', () => expect(capQuery('maadi')).toBe('maadi'));
  it('keeps exactly the limit', () => expect(capQuery('a'.repeat(SEARCH_Q_MAX)).length).toBe(SEARCH_Q_MAX));
  it('cuts past the limit', () => expect(capQuery('a'.repeat(300)).length).toBe(SEARCH_Q_MAX));
});

describe('filterNum drops the numbers the API refuses', () => {
  it('keeps a value the API accepts', () => expect(filterNum('2500000')).toBe(2500000));
  it('drops a negative price', () => expect(filterNum('-5')).toBeUndefined());
  it('drops a fractional room count', () => expect(filterNum('2.5', { int: true })).toBeUndefined());
  it('keeps a whole room count', () => expect(filterNum('2', { int: true })).toBe(2));
  it('drops a number that is not finite', () => expect(filterNum('1e999')).toBeUndefined());
  it('drops an empty or absent value', () => { expect(filterNum('')).toBeUndefined(); expect(filterNum(null)).toBeUndefined(); });
  it('keeps zero, which the API accepts', () => expect(filterNum('0')).toBe(0));
});
