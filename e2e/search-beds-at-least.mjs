// The bedrooms filter offers "2+", "3+", "4+" - at least that many - but the API matched the number
// exactly, so a visitor asking for 2 or more never saw the three-bedroom homes.
import { ownerListingId } from './helpers.mjs';
const API = process.env.API || 'http://localhost:4000/api/v1';
const fails = []; const check = (n, c, d = '') => { console.log((c ? 'ok   ' : 'FAIL ') + n + (d ? ' ' + d : '')); if (!c) fails.push(n); };
// The API caps a page at 50, so walk the pages.
const ids = async (rooms) => {
  const out = new Set(); let page = 1;
  for (;;) {
    const j = await (await fetch(`${API}/properties?rooms=${rooms}&limit=50&page=${page}`)).json();
    for (const p of j.data) out.add(p.id);
    if (page >= (j.pagination.totalPages || 1)) break;
    page++;
  }
  return out;
};
const two = await ids(2); const three = await ids(3); const four = await ids(4);
check('there are homes at each size to compare', two.size > 0 && three.size > 0, JSON.stringify({ two: two.size, three: three.size, four: four.size }));
const missingFrom2 = [...three].filter((id) => !two.has(id));
check('"2 or more" includes every three-bedroom home', missingFrom2.length === 0, JSON.stringify({ three: three.size, missing: missingFrom2.length }));
const missingFrom3 = [...four].filter((id) => !three.has(id));
check('"3 or more" includes every four-bedroom home', missingFrom3.length === 0, JSON.stringify({ four: four.size, missing: missingFrom3.length }));
check('and the sets are not all the same size', new Set([two.size, three.size]).size === 2, JSON.stringify({ two: two.size, three: three.size }));
console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL OK');
process.exit(fails.length ? 1 : 0);
