const lines = require('./tec-lines.json');

const filtered = lines.filter(l => {
  if (l.file.includes('test') || l.file.includes('mockData')) return false;
  // skip routes, imports, variables unless they have visible text
  const t = l.text;
  if (/router\./.test(t)) return false;
  if (/^import\s/.test(t)) return false;
  if (/^\/\//.test(t) && !/TEC Committee|Copy from TEC/i.test(t)) return false;
  return /TEC|Technical Evaluation Committee/i.test(t);
});

const grouped = {};
filtered.forEach(item => {
  if (!grouped[item.file]) grouped[item.file] = [];
  grouped[item.file].push(item);
});

Object.entries(grouped).forEach(([file, items]) => {
  console.log(`\n=== ${file} (${items.length}) ===`);
  items.forEach(it => console.log(`  Line ${it.lineNum}: ${it.text}`));
});

