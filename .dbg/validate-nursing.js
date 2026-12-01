const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..', 'backend', '_seedtmp', 'nursing');
const CATS = ['C_ASSESSMENT', 'C_INTERVENTION', 'C_EVALUATION'];
const files = ['g1', 'g2_g5', 'g3_g6', 'g4'];
let grandScenarios = 0, grandItems = 0, grandSubs = 0;
const seenCodes = new Set();
for (const f of files) {
  const p = path.join(base, f + '.json');
  let j;
  try { j = JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { console.log('JSON ERROR in ' + f + ': ' + e.message); continue; }
  let items = 0, subs = 0, badCat = 0, badNum = 0, missing = [];
  for (const s of j.scenarios || []) {
    if (seenCodes.has(s.code)) console.log('DUP CODE ' + s.code);
    seenCodes.add(s.code);
    const cats = new Set();
    for (const it of s.items || []) {
      items++;
      cats.add(it.category);
      subs += (it.subItems || []).length;
      if (!CATS.includes(it.category)) badCat++;
      if (it.inputType === 'number' && it.defaultValue !== '') badNum++;
      for (const sb of (it.subItems || [])) {
        if (sb.inputType === 'number' && sb.defaultValue !== '') badNum++;
      }
    }
    if (cats.size !== 3) missing.push(s.code + ' [' + [...cats].join(',') + ']');
  }
  grandScenarios += (j.scenarios || []).length;
  grandItems += items;
  grandSubs += subs;
  console.log(f, 'scenarios=' + (j.scenarios || []).length, 'items=' + items, 'subs=' + subs, 'badCat=' + badCat, 'badNum=' + badNum);
  if (missing.length) console.log('  MISSING CATEGORY:', missing.join(' | '));
}
console.log('TOTAL scenarios=' + grandScenarios + ' items=' + grandItems + ' subs=' + grandSubs + ' uniqueCodes=' + seenCodes.size);
