// Renders the pictures the reef preview (ReefScene.tsx) is made of, from the reef world's own art, so
// the preview and the world look the same:
//   public/reef/picture/home-<water>.jpg   Home Reef with nothing on it, in each water
//   public/reef/picture/<id>-<level>.png   each thing on its own, see-through behind
//   src/app/components/reef/sprites.json               each thing's size in world units
// Run after changing the reef world's art or adding an item:
//   npx vite build --config scripts/perf/vite.config.mjs && node scripts/reef-picture.mjs
// Env: CHROME_PATH (defaults to Google Chrome on macOS).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(root, 'node_modules/.tmp/perf-dist/')
const OUT = join(root, 'public/reef/picture/')
const ORIGIN = 'http://perf.local'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }

// Read from the source so neither the items nor the part of the world shown can drift from the app.
const reef = await readFile(join(root, 'src/lib/reef.ts'), 'utf8')
const items = [...reef.matchAll(/id: '([a-z-]+)',\s*kind: '(creature|decor)'/g)].map(([, id]) => id)
const view = Object.fromEntries(
  ['x', 'y', 'w', 'h'].map((key) => [
    key,
    Number(reef.match(new RegExp(`PICTURE = \\{[^}]*\\b${key}: (\\d+)`))[1]),
  ]),
)
/** Pixels per world unit for the things (the reef itself is drawn at 1). */
const SHARP = 1.5

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const context = await browser.newContext({
  viewport: { width: view.w, height: view.h },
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
const settle = () => page.waitForTimeout(250)

/** Opens the world, stops it, and points the camera at (x, y). */
async function open(query, x, y, zoom) {
  await page.goto(`${ORIGIN}/?game=reef-world&mode=teacher&${query}`)
  await page.waitForFunction(() => window.__game?.scene.scenes[0]?.placed)
  await page.waitForTimeout(700)
  await page.evaluate(
    ([x, y, zoom]) => {
      const scene = window.__game.scene.scenes[0]
      scene.scene.pause()
      scene.cameras.main.setZoom(zoom).centerOn(x, y)
      scene.cameras.main.preRender()
      scene.layers.update(scene.cameras.main.scrollX, scene.cameras.main.scrollY, 0)
      // Passing fish and bubbles belong to the moving world, not to a still picture.
      for (const o of scene.children.list)
        if (o.depth >= 0 && o.type === 'Image') o.setVisible(false)
    },
    [x, y, zoom],
  )
  await settle()
}

for (const water of ['deep', 'sunlit', 'twilight', 'glow-night']) {
  await open(`water=${water}`, view.x + view.w / 2, view.y + view.h / 2, 1)
  await page.screenshot({ path: join(OUT, `home-${water}.jpg`), type: 'jpeg', quality: 80 })
  console.log(water)
}

/** One thing on a plain background: the same shot on black and on white gives its transparency. */
async function shotOn(colour) {
  await page.evaluate((colour) => {
    const scene = window.__game.scene.scenes[0]
    for (const o of scene.children.list) o.setVisible(o.type === 'Container' && o.x === 3000)
    scene.cameras.main.setBackgroundColor(colour)
  }, colour)
  await settle()
  return (await page.screenshot()).toString('base64')
}

const sizes = {}
for (const id of items) {
  for (const level of [1, 2, 3]) {
    await open(`cols=1&show=${id}:${level}`, 3000, 1500, SHARP)
    const black = await shotOn('#000000')
    const white = await shotOn('#ffffff')
    const cut = await page.evaluate(
      async ([black, white]) => {
        const pixels = async (data) => {
          const image = new Image()
          image.src = `data:image/png;base64,${data}`
          await image.decode()
          const canvas = new OffscreenCanvas(image.width, image.height)
          const ctx = canvas.getContext('2d')
          ctx.drawImage(image, 0, 0)
          return ctx.getImageData(0, 0, image.width, image.height)
        }
        const [b, w] = [await pixels(black), await pixels(white)]
        const out = new ImageData(b.width, b.height)
        let halfW = 0
        let halfH = 0
        for (let i = 0; i < b.data.length; i += 4) {
          const alpha = 255 - Math.max(0, w.data[i + 1] - b.data[i + 1])
          if (alpha < 6) continue
          for (let c = 0; c < 3; c++) out.data[i + c] = (b.data[i + c] * 255) / alpha
          out.data[i + 3] = alpha
          const x = (i / 4) % b.width
          const y = Math.floor(i / 4 / b.width)
          halfW = Math.max(halfW, Math.abs(x + 0.5 - b.width / 2))
          halfH = Math.max(halfH, Math.abs(y + 0.5 - b.height / 2))
        }
        // Cropped evenly about the middle, so the middle of the picture is where the thing stands.
        const [cw, ch] = [Math.ceil(halfW + 1) * 2, Math.ceil(halfH + 1) * 2]
        const canvas = new OffscreenCanvas(cw, ch)
        canvas.getContext('2d').putImageData(out, (cw - b.width) / 2, (ch - b.height) / 2)
        const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())
        return { w: cw, h: ch, png: [...bytes] }
      },
      [black, white],
    )
    await writeFile(join(OUT, `${id}-${level}.png`), Buffer.from(cut.png))
    ;(sizes[id] ??= []).push([Math.round(cut.w / SHARP), Math.round(cut.h / SHARP)])
  }
  console.log(id, JSON.stringify(sizes[id]))
}
await writeFile(
  join(root, 'src/app/components/reef/sprites.json'),
  `{\n${Object.entries(sizes)
    .map(([id, s]) => `  "${id}": ${JSON.stringify(s).replaceAll(',', ', ')}`)
    .join(',\n')}\n}\n`,
)
await browser.close()
