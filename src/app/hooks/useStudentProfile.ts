import { useAsync } from '@/app/hooks/useAsync'
import { isForStudent } from '@/lib/assignments'
import type { ClassStudent } from '@/lib/classes'
import { listPlaySessions } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { skillAccuracy, studentQuestions } from '@/lib/insights'
import { tryParseQuestionSet } from '@/lib/questionSet'
import { averagePercent, listGoalProgress, listPlayAnswers } from '@/lib/results'

/**
 * One student's numbers in a class: their games and plays (oldest first), answers, goal
 * progress, practice rounds, and the questions and skills they find hard or easy.
 */
export function useStudentProfile(
  classId: string,
  student: ClassStudent,
  classGames: ClassGame[],
  plays: FinishedPlay[],
) {
  // Only the games meant for this student (a group's review isn't theirs to play).
  const games = classGames.filter((g) => isForStudent(g, student.studentId))
  const own = plays
    .filter((p) => p.student_id === student.studentId)
    .sort((a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime())
  const sessionIds = own.map((p) => p.id)
  const answers = useAsync(() => listPlayAnswers(sessionIds), [sessionIds.join(',')])
  // Completed means the goal was met (game-design §9).
  const progress = useAsync(() => listGoalProgress(classId), [classId, plays.length])
  const gameIds = games.map((g) => g.id)
  // Practice rounds (missed questions, played from home) are kept out of scores; shown apart here.
  const practice = useAsync(
    () => listPlaySessions(gameIds, { practice: true }),
    [gameIds.join(',')],
  )
  const ownPractice = (practice.data ?? []).filter((p) => p.student_id === student.studentId)
  const average = averagePercent(own)
  const playedGames = new Set(own.map((p) => p.game_instance_id))
  const last = own.at(-1)
  const questionSets = games.flatMap((g) => {
    const set = tryParseQuestionSet(g.questionSet)
    return set ? [{ title: g.title, questions: set.questions }] : []
  })
  const { toWorkOn, strengths } = studentQuestions(questionSets, answers.data ?? [])
  const skills = skillAccuracy(
    games.map((g) => ({
      id: g.id,
      questions: tryParseQuestionSet(g.questionSet)?.questions ?? [],
    })),
    own,
    answers.data ?? [],
  )
  // The last 12 plays keep the chart readable.
  const recent = own.slice(-12)

  return {
    games,
    own,
    answers,
    progress,
    practice,
    ownPractice,
    average,
    playedGames,
    last,
    toWorkOn,
    strengths,
    skills,
    recent,
  }
}

export type StudentProfileData = ReturnType<typeof useStudentProfile>
