// Photographs real Koral screens (the e2e build's ?demo class) for the landing page, at 2x, into
// public/landing/*.jpg (JPEG at 2x keeps text sharp and files small). Re-run after a UI change:
//   vite build --config e2e/vite.config.mjs && node scripts/landing-shots.mjs
// Needs Google Chrome (or CHROME_PATH).
import { mkdir, readFile, rm } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(root, 'node_modules/.tmp/e2e-dist/')
const OUT = join(root, 'public/landing')
const ORIGIN = 'https://koral.e2e'
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--headless=new'],
})
await rm(OUT, { recursive: true, force: true })
await mkdir(OUT, { recursive: true })

async function open(as, path, { width, height, scale }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    reducedMotion: 'reduce',
  })
  await context.route(`${ORIGIN}/**`, async (route) => {
    const p = new URL(route.request().url()).pathname
    const file = join(DIST, extname(p) ? p : 'index.html')
    try {
      await route.fulfill({ body: await readFile(file), contentType: TYPES[extname(file)] })
    } catch {
      // public/ files (reef pictures) aren't in the e2e build output.
      try {
        await route.fulfill({
          body: await readFile(join(root, 'public', p)),
          contentType: TYPES[extname(p)],
        })
      } catch {
        await route.fulfill({ status: 404, body: '' })
      }
    }
  })
  // No walkthrough in the photographs.
  await context.addInitScript(() => {
    localStorage.setItem('koral:tour-teacher', 'done')
    localStorage.setItem('koral:tour-student', 'done')
  })
  const page = await context.newPage()
  await page.goto(`${ORIGIN}${path}?as=${as}&demo`)
  await page.waitForTimeout(1200)
  return { page, close: () => context.close() }
}

/** Desktop shots at 2x, and phone-width shots at 3x (served to small screens, readable there). */
const SIZES = [
  { suffix: '', width: 1280, height: 800, scale: 2 },
  { suffix: '-phone', width: 390, height: 720, scale: 3 },
]

for (const size of SIZES) {
  async function shoot(page, name, clip) {
    await page.screenshot({
      path: join(OUT, `${name}${size.suffix}.jpg`),
      type: 'jpeg',
      quality: 80,
      ...(clip ? { clip } : {}),
    })
    console.log(`ok ${name}${size.suffix}.jpg`)
  }
  const phone = size.suffix === '-phone'

  // Teacher: the class page, then a game's results with their heading in view.
  {
    const { page, close } = await open('teacher', '/', size)
    await shoot(page, 'teacher-class')
    await page.getByRole('button', { name: 'Results' }).last().click()
    await page.waitForTimeout(1000)
    await page
      .getByText('Results: Fractions of a set')
      .evaluate((e) => e.scrollIntoView({ block: 'start' }))
    await page.evaluate(() => window.scrollBy(0, -24))
    await page.waitForTimeout(400)
    await shoot(page, 'teacher-results')
    await close()
  }

  // Teacher: the question builder with a worksheet's questions, scrolled to its top.
  {
    const { page, close } = await open('teacher', '/', size)
    await page.getByRole('button', { name: /New game/ }).click()
    await page.getByRole('combobox').first().selectOption('new')
    await page.getByRole('button', { name: 'Import from a spreadsheet' }).click()
    await page
      .getByLabel(/Paste rows/)
      .fill(
        'Which fraction is bigger?\t1/3\t1/4\t1/5\nWhat is 3/4 of 12?\t9\nHalf of 8 is ___.\t4\nA whole is 4/4.\tTrue\tFalse',
      )
    await page.getByRole('button', { name: /Add 4 questions/ }).click()
    await page.waitForTimeout(600)
    await page.evaluate(() => {
      window.scrollTo(0, 0)
      document.querySelector('.builder-main')?.scrollTo(0, 0)
    })
    await page.waitForTimeout(300)
    await shoot(page, 'teacher-builder')
    await close()
  }

  // Student: home (tall enough for whole game cards on desktop), then a Quiz mid-round.
  {
    const tall = phone ? size : { ...size, height: 960 }
    const { page, close } = await open('student', '/', tall)
    await page.evaluate(() => localStorage.removeItem('koral:student-class'))
    await page.reload()
    await page.waitForTimeout(1200)
    await shoot(page, 'student-home')
    await page.getByRole('button', { name: /Mixed review Quiz/ }).click()
    await page.waitForTimeout(800)
    await page.keyboard.press('Digit1')
    await page.waitForTimeout(900)
    await page.getByRole('button', { name: 'Next question' }).click()
    await page.waitForTimeout(800)
    // Just the question card, with a little of the navy stage around it.
    const box = await page.locator('.quiz').boundingBox()
    const pad = phone ? 12 : 32
    await shoot(page, 'student-quiz', {
      x: Math.max(0, box.x - pad),
      y: Math.max(0, box.y - pad),
      width: Math.min(size.width, box.width + 2 * pad),
      height: box.height + 2 * pad,
    })
    await close()
  }

  // The reef world from the teacher's free camera: no fish to make, nothing selected.
  {
    const { page, close } = await open('teacher', '/', size)
    await page.getByRole('tab', { name: /Insights/ }).click()
    await page.getByRole('button', { name: 'Explore the reef world' }).click()
    await page.waitForTimeout(4000)
    await shoot(page, 'reef-world')
    await close()
  }
}

await browser.close()
