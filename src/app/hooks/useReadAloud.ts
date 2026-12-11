import { useCallback, useEffect, useRef, useState } from 'react'
import { questionSpeech, readAloudOn, setReadAloud, speak, stopSpeaking } from '@/lib/speech'

type ShownQuestion = { prompt: string; choices: string[] }

/**
 * Read-aloud in a game: on when the teacher turned the support on or the player chose it; reads
 * each question as it appears, and the one on screen when turned on. Stops speaking on close.
 */
export function useReadAloud(support: boolean) {
  const [readAloud, setReadAloudState] = useState(() => support || readAloudOn())
  const shownQuestion = useRef<ShownQuestion | null>(null)
  const onQuestionShown = useCallback(
    (question: ShownQuestion) => {
      shownQuestion.current = question
      if (readAloud) speak(questionSpeech(question.prompt, question.choices))
    },
    [readAloud],
  )
  useEffect(() => stopSpeaking, [])

  function toggleReadAloud() {
    const on = !readAloud
    setReadAloud(on)
    setReadAloudState(on)
    const question = shownQuestion.current
    if (on && question) speak(questionSpeech(question.prompt, question.choices))
  }

  return { readAloud, onQuestionShown, toggleReadAloud }
}
