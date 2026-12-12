import { describe, expect, it, vi } from 'vitest'
import { practiceTest } from '../../src/lib/questionBank'
import { questionSetIssues } from '../../src/lib/questionSet'
import {
  addBankQuestions,
  draftFrom,
  draftToCandidate,
  emptyDraft,
} from '../../src/lib/questionSetDraft'
import { SAMPLE_QUESTION_SETS } from '../../src/lib/sampleQuestionSets'
import { buildBank, SUBJECTS } from './index.mjs'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const rows = buildBank()

describe('question bank content', () => {
  it('has a healthy amount of content for every grade and subject', () => {
    for (const grade of [3, 4, 5, 6, 7]) {
      for (const subject of SUBJECTS) {
        const n = rows.filter((r) => r.grade_level === grade && r.subject === subject).length
        expect(n, `grade ${grade} ${subject}`).toBeGreaterThanOrEqual(30)
      }
    }
  })

  it('has unique slugs and unique prompts within a grade and subject', () => {
    expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length)
    const keys = rows.map((r) => `${r.grade_level}|${r.subject}|${r.prompt}`)
    const duplicates = keys.filter((k, i) => keys.indexOf(k) !== i)
    expect(duplicates).toEqual([])
  })

  it('fits the database and question set limits', () => {
    for (const r of rows.filter((row) => row.answer === null)) {
      expect(r.topic.length, r.slug).toBeLessThanOrEqual(80)
      expect(r.prompt.length, r.slug).toBeLessThanOrEqual(200)
      expect(r.choices.length, r.slug).toBeGreaterThanOrEqual(2)
      expect(r.choices.length, r.slug).toBeLessThanOrEqual(4)
      expect(r.answer_index, r.slug).toBeLessThan(r.choices.length)
      for (const c of r.choices) {
        expect(c.trim(), r.slug).not.toBe('')
        expect(c.length, `${r.slug}: ${c}`).toBeLessThanOrEqual(60)
      }
      expect(new Set(r.choices).size, `${r.slug} has repeated choices`).toBe(r.choices.length)
    }
  })

  it('keeps true/false questions in True, False order', () => {
    const tf = rows.filter((r) => r.choices.includes('True'))
    expect(tf.length).toBeGreaterThan(0)
    for (const r of tf) expect(r.choices, r.slug).toEqual(['True', 'False'])
  })

  it('typed number questions have a computed answer and no choices', () => {
    const typed = rows.filter((r) => r.answer !== null)
    expect(typed.length).toBeGreaterThanOrEqual(50)
    for (const r of typed) {
      expect(r.choices, r.slug).toEqual([])
      expect(r.answer_index, r.slug).toBeNull()
      expect(r.prompt.length, r.slug).toBeLessThanOrEqual(200)
      expect(r.answer, r.slug).toMatch(/^-?\d+(\.\d+)?$/)
      // Plain arithmetic is checked like the multiple-choice sums above.
      const sum = /^Type the answer: (\d+(?:\.\d+)?) ([+−×÷]) (\d+(?:\.\d+)?) = \?$/.exec(r.prompt)
      if (sum) {
        const [x, op, y] = [Number(sum[1]), sum[2], Number(sum[3])]
        const want = { '+': x + y, '−': x - y, '×': x * y, '÷': x / y }[op]
        expect(Number(r.answer), r.prompt).toBeCloseTo(want, 6)
      }
    }
  })

  it('spreads the right answer across positions', () => {
    const four = rows.filter((r) => r.choices.length === 4)
    for (let i = 0; i < 4; i++) {
      const share = four.filter((r) => r.answer_index === i).length / four.length
      expect(share, `position ${i}`).toBeGreaterThan(0.15)
    }
  })

  it('arithmetic questions have the correct answer', () => {
    const sums = rows.filter((r) => /^\d+ [+−×÷] \d+ = \?$/.test(r.prompt))
    expect(sums.length).toBeGreaterThan(50)
    for (const r of sums) {
      const [a, op, b] = r.prompt.replace(' = ?', '').split(' ')
      const x = Number(a)
      const y = Number(b)
      const want = { '+': x + y, '−': x - y, '×': x * y, '÷': x / y }[op]
      expect(Number(r.choices[r.answer_index]), r.prompt).toBe(want)
    }
  })

  // What a teacher gets from the bank picker: every question, and every SOL practice test, must pass
  // the New game form's checks as added (a 40-character skill limit once failed 226 of them).
  const asBank = (r) => ({
    id: r.slug,
    gradeLevel: r.grade_level,
    subject: r.subject,
    topic: r.topic,
    prompt: r.prompt,
    choices: r.choices ?? [],
    answerIndex: r.answer_index ?? null,
    answer: r.answer ?? null,
  })
  const issuesWhenAdded = (questions) =>
    questionSetIssues(
      draftToCandidate(
        addBankQuestions({ ...emptyDraft(questions[0].gradeLevel), title: 'Bank' }, questions),
      ),
    ).map((issue) => issue.message)

  it('every question passes the game checks when a teacher adds it', () => {
    for (const q of rows.map(asBank)) expect(issuesWhenAdded([q]), `${q.id}`).toEqual([])
  })

  it('every SOL practice test passes the game checks', () => {
    const bank = rows.map(asBank)
    for (const grade of [3, 4, 5, 6, 7]) {
      for (const subject of SUBJECTS) {
        const test = practiceTest(bank, grade, subject)
        expect(issuesWhenAdded(test), `grade ${grade} ${subject}`).toEqual([])
      }
    }
  })

  it('the sample question sets pass the game checks', () => {
    for (const sample of SAMPLE_QUESTION_SETS) {
      const issues = questionSetIssues(draftToCandidate(draftFrom(sample, { copy: true })))
      expect(issues, sample.title).toEqual([])
    }
  })
})
