// Reads the course text files and turns them into plain data, refusing anything malformed.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const cut = (s) => s.split('|').map((x) => x.trim())

export function parse(dir) {
  const units = []
  const bad = []
  let u, l
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
    readFileSync(join(dir, f), 'utf8').split('\n').forEach((raw, i) => {
      const line = raw.trim()
      const at = `${f}:${i + 1}`
      const no = (why) => bad.push(`${at} ${why}: ${line}`)
      if (!line) return
      if (line.startsWith('# ')) {
        const p = cut(line.slice(2))
        if (p.length !== 4) no('unit head')
        u = { n: +p[0], level: p[1], title: p[2], can: p[3], lessons: [], talk: null }
        l = null
        units.push(u)
      } else if (line.startsWith('## ')) {
        l = { title: line.slice(3), note: '', words: [], lines: [] }
        u.lessons.push(l)
      } else if (line.startsWith('! ')) {
        if (l.note) no('second note')
        l.note = line.slice(2)
      } else if (line.startsWith('> ')) {
        const p = cut(line.slice(2).replace(/\[([^\]]*)\]/g, (m) => m.replaceAll('|', '¦')))
        if (p.length !== 2) no('sentence')
        const [body, ...alt] = p[0].split(' = ').map((x) => x.trim())
        const gap = body.match(/\[([^\]]*)\]/)
        const s = { it: body.replace(/\[([^¦\]]*)[^\]]*\]/g, '$1'), tr: p[1] }
        if (gap) {
          const o = gap[1].split('¦').map((x) => x.trim())
          if (o.length !== 3 || new Set(o).size !== 3 || o.some((x) => !x)) no('gap')
          s.gap = { a: gap.index, n: o[0].length, no: o.slice(1) }
          if (s.it.slice(s.gap.a, s.gap.a + s.gap.n) !== o[0]) no('gap place')
        }
        if (alt.length) s.alt = alt
        l.lines.push(s)
      } else if (line.startsWith('@ ')) {
        u.talk = { title: line.slice(2), turns: [], ask: [] }
        l = null
      } else if (line.startsWith('? ')) {
        const p = cut(line.slice(2))
        if (p.length !== 4 || new Set(p).size !== 4) no('question')
        u.talk.ask.push({ q: p[0], a: p[1], no: p.slice(2) })
      } else if (u.talk) {
        const m = line.match(/^([^:|]{2,16}): (.+?) \| (.+)$/)
        if (!m) return no('turn')
        u.talk.turns.push({ who: m[1], it: m[2].trim(), tr: m[3].trim() })
      } else {
        const p = cut(line)
        if (p.length < 2 || p.length > 3 || p.some((x) => !x)) return no('word')
        l.words.push(p[2] && p[2] !== p[1] ? { it: p[0], tr: p[1], en: p[2] } : { it: p[0], tr: p[1] })
      }
    })
  }
  units.forEach((u, i) => {
    const w = `unit ${u.n}`
    if (u.n !== i + 1) bad.push(`${w} out of order`)
    if (!['A1', 'A2', 'B1', 'B2'].includes(u.level)) bad.push(`${w} level`)
    if (u.lessons.length !== 5) bad.push(`${w} has ${u.lessons.length} lessons`)
    for (const l of u.lessons) {
      if (!l.note) bad.push(`${w} ${l.title}: no note`)
      if (l.words.length !== 7) bad.push(`${w} ${l.title}: ${l.words.length} words`)
      if (l.lines.length !== 5) bad.push(`${w} ${l.title}: ${l.lines.length} sentences`)
      if (!l.lines.some((s) => s.gap)) bad.push(`${w} ${l.title}: no gap`)
      if ((l.note.match(/\*\*/g) || []).length % 2) bad.push(`${w} ${l.title}: bold`)
    }
    if (!u.talk || u.talk.turns.length < 4 || u.talk.ask.length !== 2) bad.push(`${w} talk`)
  })
  return { units, bad }
}
