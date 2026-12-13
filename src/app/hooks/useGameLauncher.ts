import { useEffect, useState } from 'react'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import { match, navigate } from '@/app/router'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import { viewingAs } from '@/lib/viewAs'
import { getGameForPlay } from '@/lib/games'
import type { GameInstance, PlayableGame } from '@/lib/games'

/** The game open over the home page. */
export type OpenGame = {
  gameId: string
  game: PlayableGame
  bestPoints: number
  previousBest: { score: number; points: number } | null
  /** A practice round of just these questions, or undefined for the whole game. */
  practiceIds?: string[]
  /** A daily review (the practice round moves due questions on and pays coins). */
  review?: boolean
  // Fixed when the game opens, so a coin reload after the play can't restart the game.
  cosmetics: EquippedCosmetics | undefined
  showCoins: boolean
}

/**
 * Opens a game (whole, practice or review) and keeps it in step with the URL: /play/<game>
 * opens that game from a refresh, a shared link, or the forward button.
 */
export function useGameLauncher(data: StudentGames, path: string) {
  const [playing, setPlaying] = useState<OpenGame | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [playError, setPlayError] = useState<string | null>(null)
  // Where a game was opened from (home or a class page), to go back to on Exit.
  const [from, setFrom] = useState('/')

  async function play(game: GameInstance, practiceIds?: string[], review = false) {
    setPlayError(null)
    const back = match('/play/:gameId', path) ? '/' : path
    setFrom(back)
    if (viewingAs()) {
      setPlayError("Games can't be started while you're viewing a student's account.")
      navigate(back, { replace: true })
      return
    }
    // A link, bookmark or the back button can reach a game its card won't start; the server
    // would refuse every answer, so say why instead of opening it. Practice and review rounds
    // aren't limited.
    const lock = practiceIds ? null : data.lockOf(game)
    if (lock) {
      setPlayError(`${game.title} can't be played right now (${lock}).`)
      navigate(back, { replace: true })
      return
    }
    setOpening(game.id)
    try {
      const playable = await getGameForPlay(game.id)
      const best = data.bestScore(game.id)
      setPlaying({
        gameId: game.id,
        practiceIds,
        review,
        game: playable,
        bestPoints: data.bestPoints(game.id),
        previousBest: best ? { score: best.score, points: data.bestPoints(game.id) } : null,
        cosmetics: data.mine.data?.equipped,
        showCoins: data.classList.some((c) => c.id === game.class_id && c.rewards_enabled),
      })
      navigate(`/play/${game.id}`)
    } catch {
      setPlayError("Oops! We couldn't open that game. Try again, or tell your teacher.")
      navigate(back, { replace: true })
    } finally {
      setOpening(null)
    }
  }

  const routeGameId = match('/play/:gameId', path)?.gameId ?? null
  const routeGame = (data.games.data ?? []).find((g) => g.id === routeGameId)
  useEffect(() => {
    // Syncing with the URL (an outside system): loading the game is async and sets state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (routeGame && playing?.gameId !== routeGame.id && opening === null) void play(routeGame)
    // play() reads state that changes as it runs; re-run only when the route or games change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeGame])

  function closeGame() {
    setPlaying(null)
    navigate(from)
  }

  return { playing, opening, playError, play, closeGame, routeGameId }
}
