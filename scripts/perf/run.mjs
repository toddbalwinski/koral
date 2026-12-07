// Measures frame times for each game in headless Chrome with CPU throttling.
//   npm run perf                    all eight games, WebGL (SwiftShader), 4x throttle, 60 s each
//   npm run perf -- reef-runner     one game
//   npm run perf -- reef-world      the explorable reef (not in the default list; the mouse is held
//                                   down and moved in circles so the fish swims and the camera follows)
// Env: PERF_SECONDS (60), THROTTLE (4), RENDERER (swiftshader | canvas | gpu), REDUCED=1 for reduced motion,
//      CHROME_PATH (defaults to Google Chrome on macOS).
// The build is served from disk through request interception, so no local port is opened.
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { chromium } from 'playwright-core'

const DIST = fileURLToPath(new URL('../../node_modules/.tmp/perf-dist/', import.meta.url))
const ORIGIN = 'http://perf.local'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const GAMES = [
  'target-shoot',
  'fish-catch',
  'boat-race',
  'reef-runner',
  'bubble-pop',
  'pearl-drop',
  'angler-light',
  'reef-defense',
  'puffer-launch',
]
const RENDERERS = {
  swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  canvas: [],
  gpu: ['--use-angle=metal', '--enable-gpu'],
}

const seconds = Number(process.env.PERF_SECONDS ?? 60)
const throttle = Number(process.env.THROTTLE ?? 4)
const renderer = process.env.RENDERER ?? 'swiftshader'
const reduced = process.env.REDUCED === '1'
const games = process.argv.slice(2).length ? process.argv.slice(2) : GAMES

async function measure(game) {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
    args: ['--headless=new', '--autoplay-policy=no-user-gesture-required', ...RENDERERS[renderer]],
  })
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    deviceScaleFactor: 1,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  await context.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname
    const file = join(DIST, path === '/' ? 'index.html' : path)
    try {
      await route.fulfill({ body: await readFile(file), contentType: TYPES[extname(file)] })
    } catch {
      await route.fulfill({ status: 404, body: '' })
    }
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  // The favicon request can't be intercepted and always fails; ignore it.
  page.on(
    'console',
    (m) => m.type() === 'error' && !m.text().includes('ERR_NAME') && errors.push(m.text()),
  )
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
  await page.goto(`${ORIGIN}/?game=${game}`)
  await page.waitForTimeout(3000) // boot, textures, first question
  await page.evaluate(() => {
    window.__frames.length = 0
    window.__record = true
  })
  if (game.startsWith('reef-world')) {
    // Hold the mouse and circle it, so the fish swims in a loop and the whole scene scrolls.
    await page.mouse.move(683, 384)
    await page.mouse.down()
    const end = Date.now() + seconds * 1000
    for (let a = 0; Date.now() < end; a += 0.35) {
      await page.mouse.move(683 + Math.cos(a) * 300, 384 + Math.sin(a) * 200)
      await page.waitForTimeout(250)
    }
    await page.mouse.up()
  } else {
    await page.waitForTimeout(seconds * 1000)
  }
  const run = await page.evaluate(() => ({
    raw: [...window.__frames],
    boots: [...window.__boots],
    games: window.__boots.length,
    answered: window.__answered,
    renderType: { 1: 'canvas', 2: 'webgl' }[window.__game?.renderer?.type] ?? 'unknown',
  }))
  await browser.close()

  // raw is [delta, timestamp, delta, timestamp, ...]. "In play" leaves out the 1.5 s after a
  // game (re)starts, when Phaser boots and generates textures.
  const frames = []
  const inPlay = []
  for (let i = 0; i < run.raw.length; i += 2) {
    frames.push(run.raw[i])
    if (!run.boots.some((b) => run.raw[i + 1] >= b && run.raw[i + 1] < b + 1500))
      inPlay.push(run.raw[i])
  }
  const sorted = [...frames].sort((a, b) => a - b)
  const at = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]
  const round = (n) => Math.round(n * 10) / 10
  return {
    game,
    renderer: run.renderType,
    throttle,
    reduced,
    avgFps: round(frames.length / (frames.reduce((a, b) => a + b, 0) / 1000)),
    worstMs: round(sorted.at(-1)),
    worstInPlayMs: round(Math.max(...inPlay)),
    p95Ms: round(at(0.95)),
    p99Ms: round(at(0.99)),
    over20ms: frames.filter((f) => f > 20).length,
    frames: frames.length,
    games: run.games,
    answered: run.answered,
    errors,
  }
}

for (const game of games) console.log(JSON.stringify(await measure(game)))
