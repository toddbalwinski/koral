import type { DraftQuestion } from '@/lib/questionSetDraft'

/** Element ids in one question builder, unique per builder (`uid` from useId). */
export function builderIds(uid: string) {
  return {
    heading: `${uid}-heading`,
    title: `${uid}-title`,
    grade: `${uid}-grade`,
    addQuestion: `${uid}-add`,
    card: (q: DraftQuestion) => `${uid}-${q.key}-card`,
    body: (q: DraftQuestion) => `${uid}-${q.key}-body`,
    label: (q: DraftQuestion) => `${uid}-${q.key}-label`,
    prompt: (q: DraftQuestion) => `${uid}-${q.key}-prompt`,
    answerName: (q: DraftQuestion) => `${uid}-${q.key}-answer`,
    choice: (q: DraftQuestion, c: number) => `${uid}-${q.key}-choice-${c}`,
    up: (q: DraftQuestion) => `${uid}-${q.key}-up`,
    down: (q: DraftQuestion) => `${uid}-${q.key}-down`,
    error: (key: string) => `${uid}-error-${key}`,
  }
}

export type BuilderIds = ReturnType<typeof builderIds>
