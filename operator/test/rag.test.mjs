import assert from 'assert'; import fs from 'fs'; import { NOTES, keyword, fuse, searchText, strayNumbers } from '../src/rag.js'; import { GROUPS } from '../src/knowledge.js';
assert.equal(new Set(NOTES.map(n => n.id)).size, NOTES.length); for (const n of NOTES) { assert(n.x.length > 110 && n.x.length < 560, n.id + ' ' + n.x.length); assert(n.l.length < 21, n.l); assert(GROUPS.some(g => g[0] === n.g)); assert(!/\u2014/.test(n.x)); }
const Q = JSON.parse(fs.readFileSync(new URL('./questions.json', import.meta.url))); let top1 = 0, top5 = 0; const miss = [];
for (const [q, want] of Q) { const h = fuse(keyword(q), [], 5).map(x => x.id); if (want.includes(h[0])) top1++; if (h.some(x => want.includes(x))) top5++; else miss.push([q, h]); }
console.log(`${NOTES.length} passages. Keyword search alone: right passage first ${top1}/${Q.length}, in the top five ${top5}/${Q.length}`); miss.forEach(m => console.log('  missed', m));
assert(top5 / Q.length > 0.85);
assert.equal(searchText('tell me more about that', [{ role: 'user', text: 'What is Meru?' }]), 'What is Meru? tell me more about that'); assert.equal(searchText('What is spot booking worth to Kenko studios?', [{ role: 'user', text: 'x' }]), 'What is spot booking worth to Kenko studios?');
assert.deepEqual(strayNumbers('It saved $25,000 and 40%', 'saved 25000 a year'), ['40']); assert.deepEqual(strayNumbers('At o9 and with bge-m3', 'x'), []); assert.deepEqual(strayNumbers('$1.96M and 3.2 minutes', '$1.96M, 3.2 min'), []); console.log('ok');
