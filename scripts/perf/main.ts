// Perf harness (see run.mjs): boots one scene with startGame, answers through the EventBus like a
// student would (1.5 s to read, 7 of 10 right), restarts when a game ends, and records frame times.
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { startReefWorld } from '@/games/reef-world/startReefWorld'
import { PLOTS } from '@/lib/reefWorld'
import { startGame } from '@/games/startGame'
import { COSMETICS } from '@/lib/cosmetics'
import type { EquippedCosmetics } from '@/lib/cosmetics'
import type { GameTemplateId, PlayableQuestionSet } from '@/lib/types'

const params = new URLSearchParams(location.search)
const template = (params.get('game') ?? 'target-shoot') as GameTemplateId
// game=reef-world: the explorable reef (no questions; run.mjs steers the fish with the mouse).
const world = params.get('game') === 'reef-world'
const timeLimitSeconds = params.get('timer') ? Number(params.get('timer')) : null
const speedBonus = params.get('speed') === '1'
const lives = template === 'reef-runner' ? Number(params.get('lives') ?? 2) : null
// manual=1: nobody answers automatically (for keyboard and tap checks driven from outside).
const manual = params.get('manual') === '1'
// cosmetics=id,id: wear these items (e.g. for screenshots of each look).
const cosmetics: EquippedCosmetics = Object.fromEntries(
  (params.get('cosmetics') ?? '')
    .split(',')
    .map((id) => COSMETICS.find((c) => c.id === id))
    .filter((c) => c !== undefined)
    .map((c) => [c.slot, c.id]),
)

// Puffer Launch shows a how-to-play demo on a device's first play; the harness measures play, so
// it skips the demo unless tutorial=1 asks for it.
if (params.get('tutorial') !== '1') localStorage.setItem('koral.tutorial.puffer-launch', '1')

// window.__questionSet (set before load, e.g. by Playwright): play that set instead, to check real
// questions (such as worksheet drafts) in every game.
const injected = (window as unknown as { __questionSet?: PlayableQuestionSet }).__questionSet
const builtIn: PlayableQuestionSet = {
  version: 1,
  title: 'Perf',
  gradeLevel: 4,
  questions: Array.from({ length: 10 }, (_, i) => ({
    id: `q${i}`,
    // long=1: long answers that start the same (worksheet drafts like these), to check labels fit.
    ...(params.get('long') === '1'
      ? {
          prompt: `Which shows ${i + 3} × ${i + 14} with the distributive property?`,
          choices: [
            `(${i + 3} × 10) + (${i + 3} × ${i + 4})`,
            `(${i + 3} × 10) + (${i + 3} × ${i + 14})`,
            `(${i + 3} + 10) × (${i + 3} + ${i + 4})`,
            `${i + 3} × ${i + 104}`,
          ],
        }
      : {
          prompt: `What is ${i + 3} x ${i + 4}?`,
          choices: [
            `${(i + 3) * (i + 4)}`,
            `${(i + 3) * (i + 4) + 2}`,
            `${(i + 3) * (i + 4) - 3}`,
            `${(i + 3) * (i + 5)}`,
          ],
        }),
  })),
}
const questionSet: PlayableQuestionSet = injected ?? builtIn

// 7 of 10 right: answers 2, 5, 8 of every 10 are wrong. The right answer is always choice 0.
let answered = 0
const wantWrong = () => [2, 5, 8].includes(answered % 10)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let scene: any = null
let scheduled = false
let game: ReturnType<typeof startGame> | null = null
const w = window as unknown as Record<string, unknown>
w.__games = 0

onGameEvent('current-scene-ready', (s) => (scene = s))
onGameEvent('answer', (a) => {
  const isCorrect = a.choiceIndex === 0
  answered++
  w.__lastChoice = a.choiceIndex
  w.__answered = answered
  setTimeout(
    () =>
      emitGameEvent('answer-result', {
        questionId: a.questionId,
        chosenIndex: a.choiceIndex,
        isCorrect,
        correctIndex: 0,
        points: isCorrect ? 1000 : 0,
      }),
    120,
  )
})
onGameEvent('game-complete', () => {
  setTimeout(() => {
    game?.destroy(true)
    scene = null
    boot()
  }, 2500)
})

const boots: number[] = []
w.__boots = boots
function boot() {
  boots.push(performance.now())
  w.__games = (w.__games as number) + 1
  if (world) {
    // show=basketball-court:2,lantern:1 puts those (id:level) in a grid near the fish, for
    // screenshots; cols (default 3) and gap (default 380 world units) set the grid.
    const cols = Number(params.get('cols') ?? 3)
    const gap = Number(params.get('gap') ?? 380)
    const entries = (params.get('show') ?? '').split(',').filter(Boolean)
    const rows = Math.ceil(entries.length / cols)
    const show = entries.map((entry, i) => {
      // id:level, or id:level@plot to stand it on that plot.
      const [what, plotId] = entry.split('@')
      const [itemId, level] = what.split(':')
      const plot = PLOTS.find((p) => p.id === plotId)
      return {
        id: `show-${i}`,
        itemId,
        x: plot?.x ?? 3000 + ((i % cols) - (cols - 1) / 2) * gap,
        y: plot?.y ?? 1500 + (Math.floor(i / cols) - (rows - 1) / 2) * gap * 0.7,
        level: Number(level ?? 1),
        addedBy: 'Perf',
        mine: false,
        spent: 0,
        plotId: plot?.id ?? null,
        changedAt: '',
        cheers: 0,
        cheeredToday: false,
      }
    })
    // go=x,y swims there after boot (to photograph anywhere in the world).
    const go = params.get('go')?.split(',').map(Number)
    if (go) setTimeout(() => emitGameEvent('swim-to', { x: go[0], y: go[1] }), 600)
    game = startReefWorld(document.getElementById('game')!, {
      live: { items: show, highlightPlots: [], pickSpot: false, selectedId: null, avatar: null },
      water: params.get('water') ?? 'deep',
      classmates: [],
      lowDetail: params.get('low') === '1',
      // mode=teacher hides the swimmer (scripts/reef-icons.mjs photographs buildings alone).
      mode: params.get('mode') === 'teacher' ? 'teacher' : 'student',
      nameTags: true,
    })
    w.__game = game
    return
  }
  game = startGame(template, document.getElementById('game')!, questionSet, {
    timeLimitSeconds,
    speedBonus,
    lives,
    endless: false,
    bestPoints: 0,
    cosmetics,
  })
  w.__game = game
}

setInterval(() => {
  if (manual || !scene || scheduled) return
  if (template === 'reef-runner') {
    // Steer to the wanted lane during the approach; the gate arrival submits it.
    const target = wantWrong() ? 1 : 0
    if ((scene.phase === 'approach' || scene.phase === 'ready') && scene.lane !== target)
      scene.steerTo(target)
    return
  }
  if (scene.locked || !scene.choices?.length) return
  scheduled = true
  setTimeout(() => {
    scheduled = false
    if (!scene || scene.locked) return
    const pick = scene.choices.find((c: { index: number }) => c.index === (wantWrong() ? 1 : 0))
    if (pick) scene.submit(pick)
  }, 1500)
}, 100)

// Frame recorder.
const frames: number[] = []
w.__frames = frames
let last = performance.now()
w.__record = false
function tick(now: number) {
  if (w.__record) frames.push(now - last, now)
  last = now
  requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
boot()
