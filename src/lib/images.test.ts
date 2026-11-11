import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
const { imageProblem, MAX_IMAGE_BYTES } = await import('@/lib/images')
import { IMAGE_PATH, playsInArcade } from '@/lib/questionSet'

describe('question pictures', () => {
  it('accept common image types under 2 MB', () => {
    expect(imageProblem({ type: 'image/png', size: 1000 })).toBeNull()
    expect(imageProblem({ type: 'image/svg+xml', size: 1000 })).toMatch(/PNG/)
    expect(imageProblem({ type: 'image/jpeg', size: MAX_IMAGE_BYTES + 1 })).toMatch(/2 MB/)
  })

  it('must be a path in the teacher folder, and send the question to the Quiz game', () => {
    const id = '11111111-1111-1111-1111-111111111111'
    expect(IMAGE_PATH.test(`${id}/${id}.png`)).toBe(true)
    expect(IMAGE_PATH.test('../secret.png')).toBe(false)
    expect(IMAGE_PATH.test(`${id}/${id}.svg`)).toBe(false)
    expect(playsInArcade({})).toBe(true)
    expect(playsInArcade({ image: `${id}/${id}.png` })).toBe(false)
  })
})
