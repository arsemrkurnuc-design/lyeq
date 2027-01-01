import { parse } from './parse.mjs'
const { units, bad } = parse(new URL('../data', import.meta.url).pathname)
console.log(bad.join('\n') || 'format ok')
const seen = new Map(), sents = new Map()
let dup = 0
for (const u of units) for (const l of u.lessons) {
  for (const w of l.words) { const k = w.it; const s = seen.get(k); if (s) { dup++; console.log(`dup word ${u.n} ${l.title}: ${w.it} = ${w.tr}  <- ${s}`) } else seen.set(k, `${u.n} ${w.tr}`) }
  for (const s of l.lines) { const k = s.it.toLowerCase(); if (sents.has(k)) console.log(`dup line ${u.n}: ${s.it} <- ${sents.get(k)}`); sents.set(k, u.n) }
}
console.log(units.length, 'units', seen.size, 'words', sents.size, 'lines', dup, 'dups')
