// Renders each reef building's own art (src/games/reef-world/buildings) to a small PNG for the shop
// cards: public/reef/<id>.png. Run after changing a building's art:
//   vite build --config scripts/perf/vite.config.mjs && node scripts/reef-icons.mjs
// Uses the perf harness: one building at level 1 in open water, no swimmer, reduced motion so idle
// animations hold still. Env: CHROME_PATH (defaults to Google Chrome on macOS).
import { mkdir, readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(root, 'node_modules/.tmp/perf-dist/')
const OUT = join(root, 'public/reef/')
const ORIGIN = 'http://perf.local'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

// The catalogue's buildings (items with a plot size) and their footprints, read from the source so
// this list can't drift from the game.
const reef = await readFile(join(root, 'src/lib/reef.ts'), 'utf8')
const buildings = [...reef.matchAll(/id: '([a-z-]+)'[^}]*size: '(small|medium|large)'/g)].map(
  ([, id, size]) => ({ id, size }),
)
const FOOTPRINT = { small: 120, medium: 220, large: 360 }

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const context = await browser.newContext({
  viewport: { width: 1366, height: 768 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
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
await mkdir(OUT, { recursive: true })
const page = await context.newPage()
for (const { id, size } of buildings) {
  // The building stands at the camera's centre (the harness's grid of one is at x 3000, y 1500).
  await page.goto(`${ORIGIN}/?game=reef-world&mode=teacher&cols=1&show=${id}:1`)
  await page.waitForTimeout(1500)
  const zoom = await page.evaluate(() => window.__game.scene.scenes[0].cameras.main.zoom)
  const cam = await page.evaluate(() => {
    const c = window.__game.scene.scenes[0].cameras.main
    return { x: c.worldView.x, y: c.worldView.y }
  })
  const side = FOOTPRINT[size] * 0.95 * zoom
  const cx = (3000 - cam.x) * zoom
  const cy = (1500 - cam.y) * zoom
  await page.screenshot({
    path: join(OUT, `${id}.png`),
    clip: { x: cx - side / 2, y: cy - side * 0.42, width: side, height: side * 0.84 },
  })
  console.log(id)
}
await browser.close()
