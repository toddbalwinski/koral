import { Fragment } from 'react'
import { BLANK } from '@/lib/questionSet'

/** The prompt, with each ___ drawn as a blank, filled in once there is an answer to show. */
export function QuizPrompt({ text, fill }: { text: string; fill: string | null }) {
  const parts = text.split(BLANK)
  return (
    <h2 className="quiz-prompt">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && (
            <span className={fill ? 'quiz-blank quiz-blank--filled' : 'quiz-blank'}>
              {fill ?? <span className="visually-hidden">blank</span>}
            </span>
          )}
        </Fragment>
      ))}
    </h2>
  )
}
