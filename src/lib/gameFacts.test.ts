import { expect, it } from 'vitest'
import { gameFacts } from '@/lib/gameFacts'

const game = {
  questions: 10,
  timeLimitSeconds: null,
  speedBonus: false,
  lives: null,
  endless: false,
}

it('says only what applies to this game', () => {
  expect(gameFacts(game)).toEqual([
    '10 questions',
    'No timer: take your time',
    'Every 5th question counts double',
  ])
  expect(
    gameFacts({ questions: 1, timeLimitSeconds: 20, speedBonus: true, lives: 3, endless: true }),
  ).toEqual([
    '1 question, again and again',
    '20 seconds each',
    '3 lives',
    'Faster right answers earn more points',
    'Every 5th question counts double',
  ])
})
