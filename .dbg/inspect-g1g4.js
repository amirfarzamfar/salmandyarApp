const fs = require('fs');
const p = process.argv[2];
const s = fs.readFileSync(p, 'utf8');
const codes = [...s.matchAll(/"code"\s*:\s*"(SCN_[A-Z0-9_]+)"/g)].map(m => m[1]);
console.log('raw code matches:', codes.length);
console.log(codes.join('\n'));
// find bad control chars
for (let i = 0; i < s.length; i++) {
  const c = s.charCodeAt(i);
  if (c < 0x20 && c !== 9 && c !== 10 && c !== 13) {
    console.log('bad ctrl char at', i, 'code', c, JSON.stringify(s.slice(i - 60, i + 20)));
    break;
  }
}
console.log('file length', s.length);
console.log('tail:', JSON.stringify(s.slice(-120)));
