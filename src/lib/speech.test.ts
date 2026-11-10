import { describe, expect, it } from 'vitest'
import { questionSpeech } from '@/lib/speech'

describe('questionSpeech', () => {
  it('reads the blank as "blank" and numbers the choices like the keys', () => {
    expect(questionSpeech('The cat ___ on the mat.', ['sat', 'sit'])).toBe(
      'The cat blank on the mat. 1: sat. 2: sit.',
    )
    expect(questionSpeech('What is 6 x 4?', [])).toBe('What is 6 x 4?')
  })
})
