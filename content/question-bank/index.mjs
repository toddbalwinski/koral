import { grade3 } from './grade3.mjs'
import { grade4 } from './grade4.mjs'
import { grade5 } from './grade5.mjs'
import { grade6 } from './grade6.mjs'
import { grade7 } from './grade7.mjs'

export const SUBJECTS = ['math', 'reading', 'science', 'social-studies']

const GRADES = [
  [3, grade3],
  [4, grade4],
  [5, grade5],
  [6, grade6],
  [7, grade7],
]

const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// FNV-1a hash, so a question's answer position is "random" but always the same.
function hash(text) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  return h
}

function parseLines(text, where) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [q, a, ...w] = line.split(' | ').map((s) => s.trim())
      if (!q || !a || w.length < 1 || w.length > 3) throw new Error(`${where}: bad line "${line}"`)
      return { q, a, w }
    })
}

/** Puts the right answer at a stable pseudo-random spot. True/False keeps True first. */
function arrange({ a, w }, slug) {
  const isTrueFalse = w.length === 1 && [a, w[0]].sort().join() === 'False,True'
  if (isTrueFalse) return { choices: ['True', 'False'], answerIndex: a === 'True' ? 0 : 1 }
  const index = hash(slug) % (w.length + 1)
  const choices = [...w.slice(0, index), a, ...w.slice(index)]
  return { choices, answerIndex: index }
}

/**
 * Every bank question as a database row (see supabase/migrations/*question_bank*): multiple
 * choice (choices + answer_index), or a typed number (`kind: 'number'` topics: answer, no choices).
 */
export function buildBank() {
  const rows = []
  for (const [grade, topics] of GRADES) {
    for (const t of topics) {
      const where = `grade ${grade} ${t.subject} / ${t.topic}`
      const items = t.generate ? t.generate() : parseLines(t.lines, where)
      items.forEach((item, i) => {
        const slug = `g${grade}-${t.subject}-${slugify(t.topic)}-${String(i + 1).padStart(2, '0')}`
        const base = { slug, grade_level: grade, subject: t.subject, topic: t.topic }
        if (t.kind === 'number') {
          // Typed answer: no choices; the computed answer is what students must type.
          rows.push({
            ...base,
            prompt: `Type the answer: ${item.q}`,
            choices: [],
            answer_index: null,
            answer: item.a,
          })
          return
        }
        const { choices, answerIndex } = arrange(item, slug)
        rows.push({ ...base, prompt: item.q, choices, answer_index: answerIndex, answer: null })
      })
    }
  }
  return rows
}
