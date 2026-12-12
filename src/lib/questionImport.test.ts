import { describe, expect, it } from 'vitest'
import { parseRows, toCsv } from '@/lib/csv'
import { importQuestions } from '@/lib/questionImport'
import { questionSetIssues } from '@/lib/questionSet'
import { draftToCandidate } from '@/lib/questionSetDraft'

describe('csv', () => {
  it('reads commas, quotes, tabs from a spreadsheet, and skips blank lines', () => {
    expect(parseRows('a, "b, c" ,"say ""hi"""\n\n d,e\r\n')).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['d', 'e'],
    ])
    expect(parseRows('7 x 8?\t56\t54\n')).toEqual([['7 x 8?', '56', '54']])
    expect(parseRows('"two\nlines",x')).toEqual([['two\nlines', 'x']])
  })

  it('writes fields that need quoting, and reads its own output back', () => {
    const rows = [
      ['Name', 'Note'],
      ['Ana, P.', 'said "hi"'],
      ['Ben', null],
    ]
    expect(toCsv(rows)).toBe('Name,Note\r\n"Ana, P.","said ""hi"""\r\nBen,')
    expect(parseRows(toCsv(rows))).toEqual([
      ['Name', 'Note'],
      ['Ana, P.', 'said "hi"'],
      ['Ben', ''],
    ])
  })

  it('writes text a spreadsheet would run as a formula as plain text', () => {
    expect(
      toCsv([
        ['=HYPERLINK("x")', '+1', '@a', 'Ana'],
        [-3, 7],
      ]),
    ).toBe(`"'=HYPERLINK(""x"")",'+1,'@a,Ana\r\n-3,7`)
  })
})

describe('importQuestions', () => {
  it('makes each kind of question from its row, and skips what it cannot use', () => {
    const { questions, skipped } = importQuestions(
      parseRows(
        [
          'Question,Right,Wrong,Wrong',
          '7 x 8?,56,54,58',
          'The sun is a star.,true,false',
          'The cat ___ on the mat.,sat,sit',
          '___ is the red planet.,Mars',
          'Half of 9?,9/2',
          'Capital of France?,Paris',
          'Lonely question',
          'Too many?,a,b,c,d,e',
        ].join('\n'),
      ),
    )
    expect(questions.map((q) => q.type)).toEqual([
      'choice',
      'choice',
      'blank',
      'text',
      'number',
      'choice',
    ])
    expect(questions[0].choices[questions[0].answerIndex!]).toBe('56')
    expect(questions[1]).toMatchObject({ choices: ['True', 'False'], answerIndex: 0 })
    expect(questions[2].choices[questions[2].answerIndex!]).toBe('sat')
    expect(questions[5].choices).toHaveLength(4)
    expect(skipped.map((s) => s.row)).toEqual([7, 8, 9])
    const candidate = draftToCandidate({
      title: 'Imported',
      gradeLevel: 4,
      subject: null,
      tags: [],
      questions,
    })
    expect(questionSetIssues(candidate)).toEqual([])
  })

  it('spreads the right answer across positions', () => {
    const { questions } = importQuestions(
      parseRows(['a?,1,2,3', 'b?,1,2,3', 'c?,1,2,3'].join('\n')),
    )
    expect(new Set(questions.map((q) => q.answerIndex)).size).toBe(3)
  })
})
