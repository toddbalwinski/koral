import type { QuestionSet } from '@/lib/types'

// Hardcoded content until worksheet import and AI generation exist.

export const SAMPLE_ADDITION: QuestionSet = {
  version: 1,
  title: 'Adding and subtracting',
  gradeLevel: 3,
  questions: [
    { id: 'add-1', prompt: '7 + 5 = ?', choices: ['11', '12', '13', '10'], answerIndex: 1 },
    { id: 'add-2', prompt: '15 − 8 = ?', choices: ['6', '9', '7', '8'], answerIndex: 2 },
    { id: 'add-3', prompt: '23 + 19 = ?', choices: ['42', '32', '41', '44'], answerIndex: 0 },
    { id: 'add-4', prompt: '50 − 26 = ?', choices: ['34', '26', '22', '24'], answerIndex: 3 },
    { id: 'add-5', prompt: '36 + 47 = ?', choices: ['73', '83', '84', '81'], answerIndex: 1 },
  ],
}

export const SAMPLE_MULTIPLICATION: QuestionSet = {
  version: 1,
  title: 'Times tables',
  gradeLevel: 4,
  questions: [
    { id: 'mul-1', prompt: '6 × 4 = ?', choices: ['20', '24', '28', '26'], answerIndex: 1 },
    { id: 'mul-2', prompt: '7 × 8 = ?', choices: ['54', '48', '56', '64'], answerIndex: 2 },
    { id: 'mul-3', prompt: '9 × 3 = ?', choices: ['27', '24', '21', '36'], answerIndex: 0 },
    { id: 'mul-4', prompt: '12 × 5 = ?', choices: ['55', '50', '65', '60'], answerIndex: 3 },
    { id: 'mul-5', prompt: '48 ÷ 6 = ?', choices: ['6', '8', '7', '9'], answerIndex: 1 },
  ],
}

export const SAMPLE_QUESTION_SETS = [SAMPLE_ADDITION, SAMPLE_MULTIPLICATION] as const
