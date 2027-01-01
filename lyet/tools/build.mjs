// data/*.txt → src/course.json. Kullanım: node lyet/tools/build.mjs
import { writeFileSync } from 'node:fs';
import { parse } from './parse.mjs';
const dir = new URL('..', import.meta.url).pathname, { units, bad } = parse(dir + 'data');
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
// Cümle başında küçük yazılabilmesi için özel adları topla: cümle ortasında büyük harfle geçenler
const caps = new Set(), all = units.flatMap(u => [...u.lessons.flatMap(l => l.lines.map(s => s.it)), ...u.talk.turns.map(t => t.it)]);
for (const s of all) for (const m of s.matchAll(/(?<=[a-zà-ù,] )(?:[a-z]+')?([A-ZÀ-Ù][\wà-ÿışğ]*)/g)) caps.add(m[1]);
for (const u of units) for (const t of u.talk.turns) caps.add(t.who);
for (const w of 'Garibaldi Manzoni Demir Atatürk De'.split(' ')) caps.add(w);
for (const w of 'La Lei Suo Italiana Romana Romano Comune Quarto Terre Agente Cameriere Cliente Commessa Commesso Conduttore Direttore Direttrice Dottoressa Esperta Guida Impiegata Istruttrice Narratore Nipote Nonna Nonno Prof Proprietaria Ragazzo Responsabile Segretaria Signora Signore Suocera Vicina Vicino'.split(' ')) caps.delete(w);
writeFileSync(dir + 'src/course.json', JSON.stringify({ caps: [...caps].sort(), units }));
console.log(units.length, 'ünite', caps.size, 'özel ad:', [...caps].sort().join(' '));
