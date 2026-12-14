import { useCallback, useEffect, useState } from 'react'
import type { Notice } from '@/app/components/NoticeToast'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import { match, navigate } from '@/app/router'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import { viewingAs } from '@/lib/viewAs'
import { getGameForPlay } from '@/lib/games'
import type { GameInstance, PlayableGame } from '@/lib/games'
import { adminGameQuestions } from '@/lib/adminApi'
import { previewRound, studentRound } from '@/lib/play'
import type { PlayRound } from '@/lib/play'
import { lockMessage } from '@/lib/playLimits'
import { toPlayable } from '@/lib/questionSet'

/** The game open over the home page. */
export type OpenGame = {
  gameId: string
  game: PlayableGame
  bestPoints: number
  previousBest: { score: number; points: number } | null
  /** A practice round of just these questions, or undefined for the whole game. */
  practiceIds?: string[]
  /** Makes each round: graded and saved by the server, or not saved while an admin is viewing. */
  newRound: (onlyIds?: string[]) => PlayRound
  // Fixed when the game opens, so a coin reload after the play can't restart the game.
  cosmetics: EquippedCosmetics | undefined
  showCoins: boolean
}

/**
 * Loads a game and how its rounds are graded: a student's by the server, which saves them. An admin
 * can also play where no play can be saved: viewing as a student (read-only), or on their own student
 * side in a class they teach (they aren't in it, so the server won't open its games to them). Those
 * rounds run like a teacher's preview: graded here, nothing saved.
 */
async function loadGame(
  game: GameInstance,
  review: boolean,
  teaches: boolean,
): Promise<Pick<OpenGame, 'game' | 'newRound'>> {
  const asStudent = await getGameForPlay(game.id).catch((error: unknown) => {
    if (teaches) return null
    throw error
  })
  if (asStudent && !viewingAs())
    return { game: asStudent, newRound: (ids) => studentRound(game.id, ids, { review }) }
  const questionSet = await adminGameQuestions(game.id)
  const playable = asStudent ?? {
    title: game.title,
    template: game.template,
    revealAnswers: game.reveal_answers,
    shuffleQuestions: game.shuffle_questions,
    shuffleChoices: game.shuffle_choices,
    speedBonus: game.speed_bonus,
    timeLimitSeconds: game.time_limit_seconds,
    lives: game.lives,
    endless: game.endless,
    questionSet: toPlayable(questionSet),
    readAloud: false,
  }
  // The student's own time limit (they may have extra time).
  const rules = { ...game, time_limit_seconds: playable.timeLimitSeconds }
  return { game: playable, newRound: (ids) => previewRound(questionSet, rules, ids) }
}

let noticeId = 0

/**
 * Opens a game (whole, practice or review) and keeps it in step with the URL: /play/<game>
 * opens that game from a refresh, a shared link, or the forward button.
 */
export function useGameLauncher(data: StudentGames, path: string) {
  const [playing, setPlaying] = useState<OpenGame | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const closeNotice = useCallback(() => setNotice(null), [])
  const say = (title: string, text: string) => setNotice({ id: ++noticeId, title, text })
  // Where a game was opened from (home or a class page), to go back to on Exit.
  const [from, setFrom] = useState('/')

  async function play(game: GameInstance, practiceIds?: string[], review = false) {
    setNotice(null)
    const back = match('/play/:gameId', path) ? '/' : path
    setFrom(back)
    // A link, bookmark or the back button can reach a game its card won't start; the server
    // would refuse every answer, so say why instead of opening it. Practice and review rounds
    // aren't limited.
    const lock = practiceIds ? null : data.lockOf(game)
    if (lock) {
      say(`You can't play ${game.title} right now`, lockMessage(lock))
      navigate(back, { replace: true })
      return
    }
    setOpening(game.id)
    try {
      const loaded = await loadGame(game, review, data.teaches(game.class_id))
      const best = data.bestScore(game.id)
      setPlaying({
        gameId: game.id,
        practiceIds,
        ...loaded,
        bestPoints: data.bestPoints(game.id),
        previousBest: best ? { score: best.score, points: data.bestPoints(game.id) } : null,
        cosmetics: data.mine.data?.equipped,
        showCoins: data.classList.some((c) => c.id === game.class_id && c.rewards_enabled),
      })
      navigate(`/play/${game.id}`)
    } catch {
      say(`We couldn't open ${game.title}`, 'Try again in a moment, or tell your teacher.')
      navigate(back, { replace: true })
    } finally {
      setOpening(null)
    }
  }

  const routeGameId = match('/play/:gameId', path)?.gameId ?? null
  const routeGame = (data.games.data ?? []).find((g) => g.id === routeGameId)
  // Until the student's plays are in, a game with no tries left looks playable.
  const playsLoaded = data.sessions.fresh
  useEffect(() => {
    // Syncing with the URL (an outside system): loading the game is async and sets state.
    if (!routeGame || !playsLoaded || playing?.gameId === routeGame.id || opening !== null) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void play(routeGame)
    // play() reads state that changes as it runs; re-run only when the route, games or plays change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeGame, playsLoaded])

  function closeGame() {
    setPlaying(null)
    navigate(from)
  }

  return { playing, opening, notice, closeNotice, play, closeGame, routeGameId }
}
