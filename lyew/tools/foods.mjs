// data/foods.txt + ingredients.txt + usda.tsv  →  src/foods.json
// Her yemeğin 100 g değerleri: ya USDA satırının kendisi ya da tarifin toplamı.
import { readFileSync, writeFileSync } from 'node:fs'
const d = new URL('../data/', import.meta.url)
const rows = n => readFileSync(new URL(n, d), 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#'))
const usda = new Map(rows('usda.tsv').map(l => { const [id, , ...v] = l.split('\t'); return [id, v.map(Number)] }))
const ing = new Map(rows('ingredients.txt').map(l => { const [k, id] = l.split(' '); return [k, id === '0' ? [0, 0, 0, 0] : usda.get(id)] }))
for (const [k, v] of ing) if (!v) throw Error('malzeme yok: ' + k)
const get = (k, n) => { const v = ing.get(k); if (!v) throw Error(`${n}: "${k}" malzemesi tanımsız`); return v }
const r1 = x => Math.round(x * 10) / 10
let cat = ''
const out = [], ids = new Set(), labels = []
for (const l of rows('foods.txt')) {
  if (l.startsWith('@')) { cat = l.slice(2); continue }
  const [name, tr, it, por, comp, photo] = l.split('|').map(s => s.trim())
  if (!comp) throw Error('eksik: ' + l)
  const id = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (ids.has(id)) throw Error('çift: ' + id); ids.add(id)
  let v, est = 0
  if (comp[0] === '=') v = get(comp.slice(1), name)
  else {
    est = 1
    const t = comp.split(/\s+/); let g = 0; v = [0, 0, 0, 0]
    if (t.length % 2) throw Error('tarif: ' + l)
    for (let i = 0; i < t.length; i += 2) { const n = +t[i + 1]; if (!(n > 0)) throw Error('gram: ' + l); g += n; get(t[i], name).forEach((x, j) => v[j] += x * n) }
    v = v.map(x => x / g)
    // tarifin toplamı porsiyonu tutmalı
    const want = parseFloat(por.replace(/^[^\d]*/, ''))
    if (process.argv[2] && !/^spoon/.test(por) && Math.abs(g / want - 1) > .06) console.log('ağırlık', name, g, por)
  }
  const m = por.match(/^(?:([a-z]+) )?([\d.]+)(?:x(\d+))?$/); if (!m) throw Error('porsiyon: ' + l)
  out.push({ id, n: name, tr, it, c: cat, v: [Math.round(v[0]), r1(v[1]), r1(v[2]), r1(v[3])], g: +m[2], ...(m[1] ? { u: m[1], q: +(m[3] ?? 1) } : {}), ...(est ? { e: 1 } : {}) })
  if (photo !== '-') labels.push([id, photo || name.toLowerCase()])
  if (process.argv[2]) { const k = out.at(-1), t = k.g * (k.q ?? 1), a = v[1] * 4 + v[2] * 4 + v[3] * 9; console.log(String(Math.round(v[0])).padStart(4), String(Math.round(v[0] * t / 100)).padStart(5), name, Math.abs(a - v[0]) > Math.max(12, v[0] * .13) ? `  !! ${Math.round(a)}` : '') }
}
writeFileSync(new URL('../src/foods.json', import.meta.url), '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n')
writeFileSync(new URL('labels.json', d), JSON.stringify(labels, null, 0))
console.log(out.length, 'yemek,', labels.length, 'fotoğraflı')
