import { describe, expect, it } from 'vitest'
import type { FinishedPlay } from '@/lib/games'
import type { PlayAnswer } from '@/lib/results'
import {
  bestPlay,
  bestPointsOf,
  homeLede,
  missedQuestionIds,
  playsOfGame,
} from '@/lib/studentPlays'

function play(id: string, game: string, score: number, points: number | null): FinishedPlay {
  return { id, game_instance_id: game, score, total: 10, points } as FinishedPlay
}

function answer(session: string, question: string, right: boolean): PlayAnswer {
  return { session_id: session, question_id: question, is_correct: right } as PlayAnswer
}

// Newest first, as listPlaySessions returns them.
const plays = [play('p3', 'g1', 7, 900), play('p2', 'g2', 9, null), play('p1', 'g1', 7, 1200)]

describe('studentPlays', () => {
  it('keeps one game’s plays in order', () => {
    expect(playsOfGame(plays, 'g1').map((p) => p.id)).toEqual(['p3', 'p1'])
  })

  it('picks the best score, keeping the first of a tie, or null with no plays', () => {
    expect(bestPlay(playsOfGame(plays, 'g1'))?.id).toBe('p3')
    expect(bestPlay([])).toBeNull()
  })

  it('takes the most points, counting old plays without points as 0', () => {
    expect(bestPointsOf(playsOfGame(plays, 'g1'))).toBe(1200)
    expect(bestPointsOf(playsOfGame(plays, 'g2'))).toBe(0)
    expect(bestPointsOf([])).toBe(0)
  })

  it('lists the questions missed in one play only', () => {
    const answers = [answer('p3', 'a', false), answer('p3', 'b', true), answer('p1', 'c', false)]
    expect(missedQuestionIds(plays[0], answers)).toEqual(['a'])
    expect(missedQuestionIds(undefined, answers)).toEqual([])
  })

  it('says what’s next under the greeting', () => {
    expect(homeLede(true, 0, 0)).toBe('Loading your games…')
    expect(homeLede(false, 0, 0)).toMatch(/Type the code/)
    expect(homeLede(false, 1, 0)).toMatch(/No games yet/)
    expect(homeLede(false, 1, 3)).toMatch(/played every game/)
  })
})
