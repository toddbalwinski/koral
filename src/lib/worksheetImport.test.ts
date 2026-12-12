import { describe, expect, it, vi } from 'vitest'
import type { DraftItem, DraftReply } from '../../supabase/functions/_shared/drafting.ts'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
const { profileFor, worksheetDrafts } = await import('@/lib/worksheetImport')

const item = (fields: Partial<DraftItem>): DraftItem => ({
  kind: 'choice',
  prompt: 'Question?',
  answer: '',
  wrong: [],
  also: [],
  items: [],
  pairs: [],
  explanation: '',
  topic: '',
  difficulty: 2,
  check: '',
  ...fields,
})
const reply = (questions: DraftItem[], extra: Partial<DraftReply> = {}): DraftReply => ({
  title: 'Plants',
  subject: 'science',
  notes: '',
  questions,
  ...extra,
})

describe('worksheetDrafts', () => {
  it('keeps choices that differ only in capitals (a capitalization question)', () => {
    const { questions, skipped } = worksheetDrafts(
      reply([
        item({
          prompt: 'Which is capitalized correctly?',
          answer: 'We live in Richmond.',
          wrong: ['We live in richmond.', 'we live in Richmond.', 'We live in Richmond.'],
        }),
      ]),
      profileFor('quiz'),
    )
    expect(skipped).toEqual([])
    expect(questions[0].choices).toHaveLength(3)
    expect(questions[0].choices[questions[0].answerIndex!]).toBe('We live in Richmond.')
  })

  it('turns each kind into the matching question, keeping explanations and topics', () => {
    const { questions, skipped } = worksheetDrafts(
      reply([
        item({
          prompt: '7 x 8?',
          answer: '56',
          wrong: ['54', '58'],
          topic: 'Times tables',
          explanation: '7 eights.',
        }),
        item({ kind: 'truefalse', prompt: 'The sun is a star.', answer: 'true' }),
        item({
          kind: 'blank',
          prompt: 'Roots take in ___.',
          answer: 'water',
          wrong: ['light', 'air'],
        }),
        item({ kind: 'text', prompt: '___ is the red planet.', answer: 'Mars', also: ['mars'] }),
        item({ kind: 'number', prompt: 'Half of 9?', answer: '9/2' }),
      ]),
      // Typed answers are Quiz-only in drafts.
      profileFor('quiz'),
    )
    expect(skipped).toEqual([])
    expect(questions.map((q) => q.type)).toEqual(['choice', 'choice', 'blank', 'text', 'number'])
    expect(questions[0].choices[questions[0].answerIndex!]).toBe('56')
    expect(questions[0].topic).toBe('Times tables')
    expect(questions[0].explanation).toBe('7 eights.')
    expect(questions[1].choices).toEqual(['True', 'False'])
    expect(questions[1].answerIndex).toBe(0)
    expect(questions[2].choices[questions[2].answerIndex!]).toBe('water')
    // Duplicate spellings collapse; every question is marked as AI-drafted.
    expect(questions[3].choices).toEqual(['Mars'])
    expect(questions.every((q) => q.aiDrafted)).toBe(true)
  })

  it('moves the right answer around instead of always putting it first', () => {
    const { questions } = worksheetDrafts(
      reply(
        [0, 1, 2, 3].map((n) => item({ prompt: `Q${n}?`, answer: 'yes', wrong: ['a', 'b', 'c'] })),
      ),
      profileFor('target-shoot'),
    )
    expect(new Set(questions.map((q) => q.answerIndex)).size).toBe(4)
  })

  it('plays Quiz-only kinds in the Quiz, and leaves them out of arcade games', () => {
    const quizOnly = [
      item({
        kind: 'multi',
        prompt: 'Pick the mammals.',
        answer: 'dog',
        also: ['cat'],
        wrong: ['fish'],
      }),
      item({ kind: 'order', prompt: 'Put in order.', items: ['seed', 'sprout', 'flower'] }),
      item({
        kind: 'match',
        prompt: 'Match them.',
        pairs: [
          { left: 'dog', right: 'bark' },
          { left: 'cat', right: 'meow' },
        ],
      }),
    ]
    const quiz = worksheetDrafts(reply(quizOnly), profileFor('quiz'))
    expect(quiz.skipped).toEqual([])
    expect(quiz.questions.map((q) => q.type)).toEqual(['multi', 'order', 'match'])
    const multi = quiz.questions[0]
    expect(multi.answerIndexes.map((i) => multi.choices[i]).sort()).toEqual(['cat', 'dog'])
    const arcade = worksheetDrafts(reply(quizOnly), profileFor('fish-catch'))
    expect(arcade.questions).toEqual([])
    expect(arcade.skipped.map((s) => s.row)).toEqual([1, 2, 3])
    expect(arcade.skipped[0].reason).toMatch(/Fish Catch doesn't play/)
  })

  it("skips items that can't be questions, numbering them as the teacher counts", () => {
    const { questions, skipped } = worksheetDrafts(
      reply([
        item({ prompt: 'Name a mammal.', answer: 'dog' }),
        item({ kind: 'truefalse', prompt: 'Maybe?', answer: 'sometimes' }),
        item({ kind: 'blank', prompt: 'No gap here.', answer: 'x', wrong: ['y'] }),
        item({ prompt: '2 + 2?', answer: '4', wrong: ['3', '5'] }),
      ]),
      profileFor(null),
    )
    expect(skipped.map((s) => s.row)).toEqual([1, 2, 3])
    expect(skipped[0].reason).toMatch(/wrong answer/)
    expect(questions).toHaveLength(1)
  })

  it("flags answers too long for the game and passes the model's own checks on", () => {
    const { checks } = worksheetDrafts(
      reply([
        item({
          prompt: 'Which?',
          answer: 'photosynthesis happens',
          wrong: ['no'],
          check: 'two answers could be right',
        }),
      ]),
      profileFor('puffer-launch'),
    )
    expect(checks.map((c) => c.check)).toEqual([
      'two answers could be right',
      '“photosynthesis happens” is long for Puffer Launch (best under 12 letters)',
    ])
  })

  it('suggests the title and subject the model gave (no subject for "other")', () => {
    expect(worksheetDrafts(reply([]), profileFor(null))).toMatchObject({
      title: 'Plants',
      subject: 'science',
    })
    expect(worksheetDrafts(reply([], { subject: 'other' }), profileFor(null)).subject).toBeNull()
  })

  it("turns the older function's plain rows into questions too", async () => {
    const { parseDraftReply } = await import('../../supabase/functions/_shared/drafting.ts')
    const old = parseDraftReply(
      JSON.stringify({
        questions: [
          {
            prompt: '7 x 18 = ?',
            answer: '126',
            wrong: ['116', '136'],
            explanation: '',
            check: '',
          },
          { prompt: '10 x 25 = ?', answer: '250', wrong: [], explanation: '', check: '' },
        ],
        notes: '',
        leftToday: 19,
      }),
    )!
    const { questions, skipped } = worksheetDrafts(old, profileFor('fish-catch'))
    expect(skipped).toEqual([])
    // For an arcade game the numeric row becomes multiple choice (nearby wrong numbers).
    expect(questions.map((q) => q.type)).toEqual(['choice', 'choice'])
  })

  it('leaves out "wrong" answers that are really right, and says so', () => {
    const { questions, checks, skipped } = worksheetDrafts(
      reply([
        item({
          prompt: 'Which shows 10 × 25 rewritten correctly?',
          answer: '10 × (20 + 5)',
          wrong: ['10 × (25 + 0)', '10 × (2 + 5)', '10 × (5 + 20)'],
        }),
        item({
          kind: 'multi',
          prompt: 'Select all correct ways for 9 × 27.',
          answer: '9 × (20+7)',
          also: ['9 × (30-3)'],
          wrong: ['9 × (25+2)', '9 × (2+7)'],
        }),
        item({ prompt: 'Which equals 4 × 43?', answer: '172', wrong: ['4 × (50 - 7)'] }),
      ]),
      profileFor('quiz'),
    )
    expect(questions[0].choices.sort()).toEqual(['10 × (2 + 5)', '10 × (20 + 5)'])
    expect(questions[1].choices).not.toContain('9 × (25+2)')
    expect(checks.map((c) => c.check)).toEqual([
      'left out “10 × (25 + 0)”, “10 × (5 + 20)”: they are also right',
      'left out “9 × (25+2)”: it is also right',
      // Its only wrong answer was right, so it gets made-up numbers instead of being dropped.
      "wrong answers added by Koral (173, 171): make sure they're wrong",
      'left out “4 × (50 - 7)”: it is also right',
    ])
    expect(skipped).toEqual([])
    expect(questions[2].choices).toEqual(expect.arrayContaining(['172', '173', '171']))
  })

  it('gives arcade games answers to pick from: a typed number becomes 4 choices', () => {
    const { questions, checks, skipped } = worksheetDrafts(
      reply([
        item({ kind: 'number', prompt: 'What is 7 × 18?', answer: '126' }),
        item({ kind: 'text', prompt: '___ is the red planet.', answer: 'Mars' }),
        item({ prompt: '4 × 43?', answer: '172', wrong: ['162'] }),
        item({ prompt: 'Which planet is red?', answer: 'Mars', wrong: ['Venus'] }),
      ]),
      profileFor('puffer-launch'),
    )
    expect(questions[0].type).toBe('choice')
    expect(questions[0].choices).toHaveLength(4)
    expect(questions[0].choices[questions[0].answerIndex!]).toBe('126')
    expect([...questions[0].choices].sort()).toEqual(['125', '126', '127', '136'])
    // A typed word can't be guessed into choices: left out for an arcade game.
    expect(skipped).toEqual([
      { row: 2, reason: "Puffer Launch doesn't play this kind of question." },
    ])
    // Too few choices for Puffer Launch's 4 castles: numbers are topped up, words can't be.
    expect(questions[1].choices).toHaveLength(4)
    expect(questions[1].choices).toContain('162')
    expect(questions[2].choices).toEqual(expect.arrayContaining(['Mars', 'Venus']))
    expect(checks.filter((c) => c.check.startsWith('wrong answers added by Koral'))).toHaveLength(2)
  })

  it('makes nearby wrong numbers, never the answer, a negative or a fraction', async () => {
    const { nearbyNumbers } = await import('@/lib/worksheetImport')
    expect(nearbyNumbers('126', 3)).toEqual(['127', '125', '136'])
    expect(nearbyNumbers('0', 3)).toEqual(['1', '10', '2'])
    expect(nearbyNumbers('2.5', 2)).toEqual(['2.6', '2.4'])
    expect(nearbyNumbers('126', 2, ['127'])).toEqual(['125', '136'])
    expect(nearbyNumbers('3/4', 3)).toBeNull()
    expect(nearbyNumbers('Mars', 3)).toBeNull()
  })

  it('keeps an equal-value wrong answer when the question asks for simplest form', () => {
    const { questions, checks } = worksheetDrafts(
      reply([
        item({
          prompt: 'Convert 2 2/4 to an improper fraction in simplest form.',
          answer: '5/2',
          wrong: ['10/4', '8/4', '6/2'],
        }),
      ]),
      profileFor('fish-catch'),
    )
    expect(questions[0].choices).toContain('10/4')
    expect(checks).toEqual([])
  })

  it('reads any run of underscores as the gap', () => {
    const { questions, skipped } = worksheetDrafts(
      reply([
        item({
          kind: 'blank',
          prompt: '2 × 79 = 2 × (__ + 9)',
          answer: '70',
          wrong: ['60', '80', '90'],
        }),
      ]),
      profileFor('boat-race'),
    )
    expect(skipped).toEqual([])
    expect(questions[0].prompt).toBe('2 × 79 = 2 × (___ + 9)')
  })
})
