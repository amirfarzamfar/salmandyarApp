const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..', 'backend', '_seedtmp', 'nursing');
const out = path.join(__dirname, '..', 'backend', 'src', 'Salmandyar.Infrastructure', 'Persistence', 'SeedData', 'nursing-report-library.json');

const files = ['g1', 'g2_g5', 'g3_g6', 'g4'];
const scenarios = [];
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(base, f + '.json'), 'utf8'));
  for (const s of j.scenarios) scenarios.push(s);
}
scenarios.sort((a, b) => a.order - b.order);

const categories = [
  { code: 'C_ASSESSMENT', title: 'ارزیابی وضعیت بیمار', order: 1 },
  { code: 'C_INTERVENTION', title: 'اقدامات پرستاری', order: 2 },
  { code: 'C_EVALUATION', title: 'نتیجه اقدامات و پیگیری', order: 3 }
];

const groups = [
  { key: 'G1', title: 'سالمندان و مراقبت عمومی', order: 1 },
  { key: 'G2', title: 'بیماران تنفسی و مراقبت‌های پیشرفته', order: 2 },
  { key: 'G3', title: 'بیماران داخلی و بیماری‌های مزمن', order: 3 },
  { key: 'G4', title: 'زخم و مراقبت‌های پوستی', order: 4 },
  { key: 'G5', title: 'تغذیه، لوله‌ها و تجهیزات پزشکی', order: 5 },
  { key: 'G6', title: 'مراقبت‌های تخصصی و پس از جراحی', order: 6 }
];

const result = { categories, groups, scenarios };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result, null, 2), 'utf8');
console.log('written', out);
console.log('scenarios', scenarios.length, 'groups', groups.length, 'categories', categories.length);
