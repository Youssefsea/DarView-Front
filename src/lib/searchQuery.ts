// The listings API rejects a `q` longer than 120 characters with a 422, so the
// search fields and the request they build both stop at that length. AI search
// reads the same text as a sentence and has no such cap, so it is not clamped.
export const SEARCH_Q_MAX = 120;
export const capQuery = (q: string, max: number = SEARCH_Q_MAX) => (q.length > max ? q.slice(0, max) : q);

// The numeric filters carry values the API refuses if a shared or hand-edited link supplies them:
// a negative price (?minPrice=-5), a fractional room count (?rooms=2.5) or a number that is not
// finite (?maxPrice=1e999) all came back 422, so the page rendered "something went wrong" over a
// Retry that could never succeed. A filter the page cannot send is dropped, like an unknown
// ?purpose value, and the list shows what the rest of the address describes.
export const filterNum = (v: string | null, opts: { int?: boolean } = {}): number | undefined => {
  if (v === null || v.trim() === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return opts.int && !Number.isInteger(n) ? undefined : n;
};
