// Browser smoke test (npm run e2e): the real app, built against e2e/supabase-mock.ts, in
// headless Chrome. A signed-in student plays a game to the end with the keyboard and sees the
// end screen; a teacher lands on the dashboard. Exits non-zero on the first failed check.
// Env: CHROME_PATH (defaults to Google Chrome on macOS).
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { chromium } from 'playwright-core'

const DIST = fileURLToPath(new URL('../node_modules/.tmp/e2e-dist/', import.meta.url))
// https, so crypto.randomUUID exists; nothing is fetched from the network.
const ORIGIN = 'https://koral.e2e'
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
// The host's real security headers (Content-Security-Policy included), so a page that breaks
// the policy fails here: Chrome logs each refused resource as a console error.
const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
const HEADERS = Object.fromEntries(
  vercel.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]),
)

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--headless=new'],
})
let failures = 0
function check(ok, what) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
  if (!ok) failures++
}

async function open(as, query = '', { tour = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } })
  // The first-visit walkthrough covers the page; only the tour checks below see it.
  if (!tour) {
    await context.addInitScript(() => {
      localStorage.setItem('koral:tour-teacher', 'done')
      localStorage.setItem('koral:tour-student', 'done')
    })
  }
  await context.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname
    // Like a real host: files by path, and the app for every other path (deep links).
    const file = join(DIST, extname(path) ? path : 'index.html')
    try {
      await route.fulfill({
        body: await readFile(file),
        contentType: TYPES[extname(file)],
        headers: HEADERS,
      })
    } catch {
      await route.fulfill({ status: 404, body: '' })
    }
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on(
    'console',
    (m) => m.type() === 'error' && !m.text().includes('ERR_NAME') && errors.push(m.text()),
  )
  await page.goto(`${ORIGIN}/?as=${as}${query}`)
  return { context, page, errors }
}

/** From the student's home into a class. */
async function enterClass(page, name = 'Room 5') {
  await page.getByRole('link', { name, exact: true }).click()
  await page.getByRole('heading', { level: 1, name }).waitFor()
}

/** Every game waits on its start screen; nothing runs until Start. */
async function pressStart(page) {
  await page.getByRole('button', { name: 'Start', exact: true }).click()
}

try {
  // Signed out: the landing page, then Sign in (top right) opens the sign-in card, and back.
  {
    const { context, page, errors } = await open('signed-out')
    await page.getByRole('heading', { level: 1, name: /Turn the worksheets/ }).waitFor()
    check(true, 'a signed-out visitor lands on the front page')
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click()
    await page.getByRole('button', { name: 'Sign in with Google' }).waitFor()
    check(new URL(page.url()).pathname === '/sign-in', 'Sign in in the top bar opens /sign-in')
    await page.getByRole('link', { name: /About Koral/ }).click()
    await page.getByRole('heading', { level: 1, name: /Turn the worksheets/ }).waitFor()
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click()
    await page.getByRole('heading', { level: 1, name: 'Privacy' }).waitFor()
    check(new URL(page.url()).pathname === '/privacy', 'the footer opens the privacy page')
    check(
      errors.length === 0,
      `the front page and sign-in have no page errors (${errors.join('; ')})`,
    )
    await context.close()
  }

  // Leaving a game early: Exit asks first, and leaving counts the play with what was answered.
  // The Quiz, so answering is a click with no timing to wait out.
  {
    const { context, page, errors } = await open('student')
    await enterClass(page)
    await page.locator('.play-card').filter({ hasText: 'Mixed review' }).click()
    await pressStart(page)
    const quiz = page.locator('.game-player')
    // The first question is a word bank: tapping a word answers it.
    await quiz.getByRole('button', { name: 'sat', exact: true }).click()
    await quiz.getByText('Right!').waitFor()
    await page.getByRole('button', { name: 'Exit', exact: true }).click()
    const ask = page.getByRole('alertdialog', { name: 'Leave the game?' })
    await ask.waitFor()
    check(
      (await ask.innerText()).includes("You've answered 1 question"),
      'Exit after an answer asks before leaving, and says it counts',
    )
    await ask.getByRole('button', { name: 'Keep playing' }).click()
    check(
      (await ask.count()) === 0 && (await quiz.count()) === 1,
      'Keep playing goes back to the game',
    )
    await page.getByRole('button', { name: 'Exit', exact: true }).click()
    await ask.getByRole('button', { name: 'Leave and count it' }).click()
    await quiz.waitFor({ state: 'detached' })
    await page.getByRole('button', { name: /^Finished/ }).click()
    check(
      (await page.locator('.play-card').filter({ hasText: 'Mixed review' }).innerText()).includes(
        'Best: 1 of 6',
      ),
      'leaving counts the play, scored out of every question',
    )
    check(errors.length === 0, `leaving early has no page errors (${errors.join('; ')})`)
    await context.close()
  }

  // The teacher removes the student, or deletes the game, mid-play: the game says so and lets them out.
  for (const [what, change, says] of [
    [
      'removes the student from the class',
      // The play just started is the newest; its student leaves the class.
      `const play = db.play_sessions.at(-1)
       db.class_members = db.class_members.filter((m) => m.student_id !== play.student_id)`,
      "You're not in this class anymore",
    ],
    [
      'deletes the game',
      // The game goes, and its plays with it (the foreign key's cascade).
      `const game = db.play_sessions.at(-1).game_instance_id
       db.game_instances = db.game_instances.filter((g) => g.id !== game)
       db.play_sessions = db.play_sessions.filter((s) => s.game_instance_id !== game)`,
      "This game isn't here anymore",
    ],
  ]) {
    const { context, page } = await open('student')
    await enterClass(page)
    await page.locator('.play-card').filter({ hasText: 'Mixed review' }).click()
    await pressStart(page)
    const quiz = page.locator('.game-player')
    await quiz.getByRole('button', { name: 'sat', exact: true }).waitFor()
    // Start began the play on the server; now the teacher changes things.
    await page.waitForFunction(() =>
      window.__mockDb.play_sessions.some((s) => !s.completed_at && s.practice_ids == null),
    )
    await page.evaluate((change) => new Function('db', change)(window.__mockDb), change)
    await quiz.getByRole('button', { name: 'sat', exact: true }).click()
    const stopped = page.getByRole('alertdialog', { name: 'This game stopped' })
    await stopped.waitFor()
    check(
      (await stopped.innerText()).includes(says),
      `a teacher ${what} mid-play: the game says so`,
    )
    await stopped.getByRole('button', { name: 'Back to my classes' }).click()
    await quiz.waitFor({ state: 'detached' })
    check(true, `a teacher ${what} mid-play: the student gets back out`)
    await context.close()
  }

  // Student: their own folders, pins and archive.
  {
    const { context, page, errors } = await open('student')
    await enterClass(page)
    const mixed = page.locator('.play-item', { hasText: 'Mixed review' })
    await mixed.waitFor()
    const todoCount = await page.locator('.play-item').count()
    await page.getByRole('button', { name: '+ New folder' }).click()
    await page.getByLabel('New folder name').fill('Hard ones')
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: /^Hard ones\s*0$/ }).waitFor()
    await page.getByRole('button', { name: /^To do/ }).click()
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Move to Hard ones' }).click()
    await page.getByRole('button', { name: /^Hard ones\s*1$/ }).waitFor()
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Pin to top' }).click()
    await mixed.getByText('Pinned:').waitFor({ state: 'attached' })
    check(
      (await page.locator('.play-card-title').first().textContent())?.includes('Mixed review'),
      'a student files a game in their own folder and pins it to the top',
    )
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Archive' }).click()
    await page.getByRole('button', { name: /^Archived\s*1$/ }).waitFor()
    check(
      (await page.locator('.play-item').count()) === todoCount - 1,
      'an archived game leaves their To do',
    )
    await page.getByRole('button', { name: /^Archived/ }).click()
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Restore' }).click()
    await page.getByRole('button', { name: /^Archived\s*0$/ }).waitFor()
    await page.getByRole('button', { name: /^Hard ones/ }).click()
    page.once('dialog', (dialog) => void dialog.accept())
    await page.getByRole('button', { name: 'Delete folder' }).click()
    await page.getByRole('button', { name: /^Hard ones/ }).waitFor({ state: 'detached' })
    check(
      (await page.locator('.play-item').count()) === todoCount,
      'a student restores the game and deletes their folder; the game stays',
    )
    check(errors.length === 0, `a student's own marks have no page errors (${errors.join('; ')})`)
    await context.close()
  }

  // Student: home, play with the keyboard, end screen, back home.
  {
    const { context, page, errors } = await open('student')
    await page.getByRole('heading', { name: 'Room 5' }).waitFor()
    check(true, 'student lands on home, with a card for each class')
    const reef = page.getByRole('region', { name: "Room 5's reef" })
    await enterClass(page)
    await reef.waitFor()
    check(
      (await reef.innerText()).includes('1 thing') && (await reef.innerText()).includes('Starfish'),
      'the class reef shows what classmates added and what unlocks next',
    )
    check(
      (await page.getByRole('button', { name: /New game/ }).count()) === 0,
      'student sees no teacher tools',
    )
    await page.getByRole('link', { name: '← All classes' }).click()
    // A wrong class code joins nothing and says so (the server counts wrong tries).
    await page.getByLabel('Class code from your teacher').fill('NOPE22')
    await page.getByRole('button', { name: 'Join class' }).click()
    await page.getByRole('alert').filter({ hasText: 'No class has that code' }).waitFor()
    check(true, 'a wrong class code shows "No class has that code"')
    await page.getByLabel('Class code from your teacher').fill('')
    // Reading options: the dyslexia font loads from the app itself (the CSP allows no font host).
    await page.getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('radio', { name: /OpenDyslexic/ }).check()
    await page.getByRole('switch', { name: /Strong colours/ }).check()
    check(
      await page.evaluate(async () => {
        await document.fonts.load('16px OpenDyslexic')
        const root = document.documentElement.dataset
        return (
          root.font === 'dyslexic' &&
          root.contrast === 'high' &&
          document.fonts.check('16px OpenDyslexic')
        )
      }),
      'a student switches to the OpenDyslexic font and strong colours',
    )
    await page.getByRole('radio', { name: /Standard/ }).check()
    await page.getByRole('switch', { name: /Strong colours/ }).uncheck()
    // Deleting an account takes the whole phrase, typed.
    await page.getByRole('button', { name: /Delete my account/ }).click()
    const deleting = page.getByRole('dialog', { name: 'Delete your account?' })
    const forGood = deleting.getByRole('button', { name: 'Delete for good' })
    await deleting.getByRole('textbox').fill('delete')
    const early = await forGood.isDisabled()
    await deleting.getByRole('textbox').fill('delete my account')
    check(
      early && (await forGood.isEnabled()),
      'a student finds Delete account under Settings, and has to type the phrase',
    )
    await deleting.getByRole('button', { name: 'Keep my account' }).click()
    await page.getByRole('link', { name: 'Home' }).click()

    await enterClass(page)
    await page.getByRole('button', { name: /^Finished/ }).click()
    const closed = page.getByRole('button', { name: /Spelling check/ })
    check(
      (await closed.isDisabled()) && (await closed.innerText()).includes('Closed'),
      'a closed game cannot be started and says Closed',
    )
    // A link to it (a bookmark, the back button) says why instead of opening a game the server
    // would refuse. Reloading starts the mock over, which is fine before the first play.
    // Speech is recorded rather than spoken, for the read-aloud check below.
    await page.addInitScript(() => {
      window.__spoken = []
      if (window.speechSynthesis) speechSynthesis.speak = (u) => window.__spoken.push(u.text)
    })
    await page.goto(`${ORIGIN}/play/d0000000-0000-0000-0000-0000000000c1?as=student`)
    await page.getByRole('status').getByText("You can't play Spelling check right now").waitFor()
    check(
      (await page.locator('canvas').count()) === 0 && new URL(page.url()).pathname === '/',
      'a link to a closed game says it is closed instead of opening it',
    )
    await enterClass(page)
    await page
      .getByRole('button', { name: /Times tables/ })
      .first()
      .click()
    await page.getByRole('heading', { name: 'How to play' }).waitFor()
    check(
      (await page.locator('canvas').count()) === 0,
      'a game waits on its start screen, which says how to play it',
    )
    await pressStart(page)
    await page.locator('canvas').waitFor()
    check(/^\/play\/[^/]+$/.test(new URL(page.url()).pathname), 'a game has its own URL')
    await page.waitForTimeout(800)
    // Keyboard focus stays in the game, not the hidden page behind it.
    await page.keyboard.press('Tab')
    check(
      await page.evaluate(() => Boolean(document.activeElement?.closest('.game-player'))),
      'Tab moves through the game, not the page behind it',
    )
    // Read aloud reads an arcade game's question (and is turned off again for the rest).
    await page.getByRole('button', { name: 'Read aloud' }).click()
    await page.getByRole('button', { name: 'Read aloud' }).click()
    check(
      (await page.evaluate(() => window.__spoken)).some((t) => t.startsWith('What is 3 x 4?')),
      'read aloud reads the question in an arcade game',
    )
    await page.locator('.game-player').focus()
    await page.keyboard.press('Space') // skip "Ready?"
    // "?" explains the game while it waits: the picture holds still, and moves again after.
    await page.waitForTimeout(500)
    const arcade = page.locator('.game-player canvas')
    await page.getByRole('button', { name: 'How to play' }).click()
    const help = page.getByRole('dialog', { name: 'How to play Target Shoot' })
    await help.waitFor()
    await page.waitForTimeout(300)
    const held = await arcade.screenshot()
    await page.waitForTimeout(700)
    const stillHeld = held.equals(await arcade.screenshot())
    await help.getByRole('button', { name: 'Back to the game' }).click()
    await page.waitForTimeout(700)
    check(
      stillHeld && !held.equals(await arcade.screenshot()),
      '"?" explains the game and pauses it until you go back',
    )
    await page.locator('.game-player').focus()
    // Always answer 1: right except question 3, so 4 of 5. Keys while locked are ignored.
    const deadline = Date.now() + 90_000
    while (Date.now() < deadline && (await page.locator('.end-screen h2').count()) === 0) {
      await page.keyboard.press('Digit1')
      await page.waitForTimeout(400)
    }
    await page.waitForFunction(() => {
      const h = document.querySelector('.end-screen h2')
      return h && !h.textContent.includes('Saving')
    })
    const card = await page.locator('.end-screen').innerText()
    check(card.includes('You got 4 of 5 right'), 'end screen leads with what they got right')
    check(
      (await page.locator('.end-screen-stars').getAttribute('aria-label')) === '2 of 3 stars',
      'end screen shows 2 stars for 80%',
    )
    check(
      card.includes('+50 coins for 4 new right answers and 2 new stars'),
      'end screen shows the coins earned',
    )
    check(card.includes('What is 5 x 4?'), 'end screen lists the missed question to practice')
    check(
      (await page.locator('.end-screen .button--primary').innerText()).includes(
        'Practice 1 missed',
      ),
      'practicing is the main button',
    )

    await page.getByRole('button', { name: 'Done' }).click()
    await page.getByRole('heading', { level: 1, name: 'Room 5' }).waitFor()
    await page.getByRole('button', { name: /^Finished/ }).click()
    check(
      (await page.getByText(/Best: 4 of 5/).count()) > 0,
      'Done returns to the class, and the played game is under Finished with its best score',
    )
    await reef.getByText(/Staghorn coral/).waitFor()
    check(true, "the student's new stars unlock more of the reef shop")

    await page.getByRole('link', { name: '← All classes' }).click()
    // Today's review: last week's missed question comes back; a right answer pays 5 coins.
    const reviewCard = page.getByRole('region', { name: "Today's review" })
    check(
      (await reviewCard.innerText()).includes('Times tables') &&
        (await reviewCard.innerText()).includes('1 question'),
      'home shows the questions due for review today',
    )
    await reviewCard.getByRole('button', { name: 'Review' }).click()
    await pressStart(page)
    await page.locator('canvas').waitFor()
    await page.waitForTimeout(800)
    await page.keyboard.press('Space')
    const reviewDeadline = Date.now() + 30_000
    while (Date.now() < reviewDeadline && (await page.locator('.end-screen h2').count()) === 0) {
      await page.keyboard.press('Digit1')
      await page.waitForTimeout(400)
    }
    await page.waitForFunction(() => {
      const h = document.querySelector('.end-screen h2')
      return h && !h.textContent.includes('Saving')
    })
    const reviewEnd = await page.locator('.end-screen').innerText()
    check(
      reviewEnd.includes('Review done! You got 1 of 1 right') &&
        reviewEnd.includes('+5 coins for reviewing'),
      'a review round pays coins for right answers',
    )
    await page.getByRole('button', { name: 'Done' }).click()
    await page.getByRole('heading', { name: 'Room 5' }).waitFor()
    check(
      (await page.getByRole('region', { name: "Today's review" }).count()) === 0,
      'the reviewed question leaves today’s review',
    )

    // My progress, and flashcards of the questions already answered.
    await page.getByRole('link', { name: 'My progress' }).click()
    await page.getByRole('heading', { name: 'My progress' }).waitFor()
    check(
      (await page.getByLabel('2 of 3 stars').count()) === 1,
      'my progress shows the stars earned in each game',
    )
    check(
      (await page.locator('.badge--earned', { hasText: 'First dive' }).count()) === 1 &&
        (await page.locator('.badge:not(.badge--earned)', { hasText: 'Superstar' }).count()) === 1,
      'my progress shows the badges earned and the ones still to get',
    )
    await page
      .locator('tr', { hasText: 'Times tables' })
      .getByRole('link', { name: 'Study' })
      .click()
    const studyCard = page.locator('.study-card')
    await studyCard.waitFor()
    check(
      (await studyCard.innerText()).includes('What is 3 x 4?'),
      'study mode starts on a question',
    )
    await studyCard.click()
    check((await studyCard.innerText()).includes('12'), 'flipping a card shows the right answer')
    await page.getByRole('link', { name: 'Home' }).click()
    await page.getByRole('heading', { name: 'Room 5' }).waitFor()

    // Practice what you missed, from the finished game's card.
    await enterClass(page)
    await page.getByRole('button', { name: /^Finished/ }).click()
    const practice = page.getByRole('button', { name: 'Practice 1 missed' })
    await practice.waitFor()
    check(true, 'a finished game offers practice for the question missed in the latest play')
    await practice.click()
    await pressStart(page)
    await page.locator('canvas').waitFor()
    check(
      (await page.locator('.game-player-score').innerText()).includes('/ 1'),
      'the practice round has just the missed question',
    )
    await page.getByRole('button', { name: 'Exit' }).click()
    await page.getByRole('link', { name: '← All classes' }).click()

    // Shop: spend the coins (50 from the play, 5 from the review) on a 40-coin item and wear it.
    const coins = page.getByRole('region', { name: 'Your coins' })
    await coins.getByText('55', { exact: true }).waitFor()
    check(true, 'home shows the coins earned')
    await coins.getByRole('button', { name: /shop/ }).click()
    const shop = page.getByRole('dialog', { name: 'Shop' })
    await shop.getByText('You have 55 coins').waitFor()
    const item = shop.locator('li', { hasText: 'Coral crosshair' })
    await item.getByRole('button', { name: 'Buy for 40 coins' }).click()
    await shop.getByText('You have 15 coins').waitFor()
    check(true, 'buying lowers the coins by the price')
    const pricey = shop
      .locator('li', { hasText: 'Galaxy shell' })
      .getByRole('button', { name: '100 coins' })
    check(await pricey.isDisabled(), 'items that cost too much are disabled')
    await item.getByRole('button', { name: 'Wear' }).click()
    await item.getByRole('button', { name: 'Wearing' }).waitFor()
    check(
      (await item.locator('svg').count()) === 1,
      'a bought item can be worn, and the shop pictures it',
    )
    await shop.getByRole('button', { name: 'Close' }).click()
    await enterClass(page)

    // Quiz: one question of each new type (word bank, typed word, number, pick all).
    await page
      .getByRole('button', { name: /Mixed review/ })
      .first()
      .click()
    await pressStart(page)
    const quiz = page.locator('.quiz')
    await quiz.waitFor()
    await quiz.getByRole('button', { name: 'sat', exact: true }).click()
    await quiz.getByText('Right!').waitFor()
    check(
      (await quiz.locator('.quiz-blank--filled').innerText()) === 'sat',
      'the word fills the blank',
    )
    await quiz.getByRole('button', { name: 'Next question' }).click()
    await quiz.getByLabel('Your answer').fill('  mars ')
    await quiz.getByRole('button', { name: 'Check' }).click()
    await quiz.getByText('Right!').waitFor()
    check(true, 'a typed word is graded without case or extra spaces')
    await quiz.getByRole('button', { name: 'Next question' }).click()
    check(
      (await quiz.getByRole('img', { name: 'Nine apples in a row' }).count()) === 1,
      'a question picture shows in the Quiz with its description',
    )
    await quiz.getByLabel('Your number').fill('4.5')
    await quiz.getByRole('button', { name: 'Check' }).click()
    await quiz.getByText('Right!').waitFor()
    check(true, 'a typed number is graded by value (4.5 = 9/2)')
    await quiz.getByRole('button', { name: 'Next question' }).click()
    await quiz.getByRole('button', { name: '2', exact: true }).click()
    await quiz.getByRole('button', { name: 'Check' }).click()
    await quiz.getByText(/Not quite/).waitFor()
    check(true, 'a partial pick-all answer is wrong')
    await quiz.getByRole('button', { name: 'Next question' }).click()
    // Put in order: shown 12, 7, 3; arranged to 3, 7, 12 with the move buttons.
    await quiz.getByRole('button', { name: 'Move 3 up' }).click()
    await quiz.getByRole('button', { name: 'Move 3 up' }).click()
    await quiz.getByRole('button', { name: 'Move 12 down' }).click()
    await quiz.getByRole('button', { name: 'Check' }).click()
    await quiz.getByText('Right!').waitFor()
    check(true, 'putting items in order with the move buttons is graded right')
    await quiz.getByRole('button', { name: 'Next question' }).click()
    await quiz.getByLabel('Match for cat').selectOption('kitten')
    await quiz.getByLabel('Match for dog').selectOption('puppy')
    await quiz.getByLabel('Match for cow').selectOption('calf')
    await quiz.getByRole('button', { name: 'Check' }).click()
    await quiz.getByText('Right!').waitFor()
    check(true, 'matching each item is graded right')
    await quiz.getByRole('button', { name: 'Finish' }).click()
    await page.locator('.end-screen h2', { hasText: 'You got 5 of 6 right' }).waitFor()
    check(true, 'the quiz ends on the end screen with the score')
    await page.getByRole('button', { name: 'Done' }).click()

    // Reef shop: spend coins on the class's shared reef.
    await reef.getByRole('link', { name: 'Add to the reef' }).click()
    await page.getByRole('heading', { name: "Room 5's reef" }).waitFor()
    await page.getByRole('region', { name: 'New since your last visit' }).waitFor()
    check(
      (await page.getByRole('region', { name: 'New since your last visit' }).innerText()).includes(
        'Maya C. added a clownfish',
      ),
      'the reef says what classmates added since the last visit',
    )
    // The coins show in the page header, or beside the title in the reef world.
    const reefCoins = async () =>
      parseInt(
        (
          await page.locator('.reef-page-coins strong, .world-title .num').first().innerText()
        ).replace(/,/g, ''),
      )
    const before = await reefCoins()
    check(
      (await page.locator('.reef-shop-item', { hasText: 'Octopus' }).innerText()).includes(
        'Class needs',
      ),
      'reef items the class has not unlocked yet say what unlocks them',
    )
    await page.getByRole('button', { name: 'Buy Treasure chest for 30 coins' }).click()
    await page.getByText('Tap the reef where the treasure chest goes.').waitFor()
    const stage = page.locator('.reef-stage svg')
    const box = await stage.boundingBox()
    await stage.click({ position: { x: box.width * 0.25, y: box.height * 0.7 } })
    await page.getByText('You added a treasure chest!').waitFor()
    check(
      (await reefCoins()) === before - 30 &&
        (await page
          .getByRole('button', { name: 'Treasure chest, level 1, added by you' })
          .count()) === 1,
      'a student buys a treasure chest and places it on the reef where they tap',
    )
    await page.getByRole('button', { name: 'Clownfish, level 1, added by Maya C.' }).click()
    check(
      (await page.getByRole('button', { name: /Make it bigger · 25 coins/ }).count()) === 1,
      "a classmate's item can be made bigger for coins",
    )
    await page.getByRole('button', { name: 'Cheer', exact: true }).click()
    await page.getByText('You cheered the clownfish!').waitFor()
    check(
      (await page.getByRole('button', { name: /Cheered today/ }).count()) === 1,
      "a student cheers a classmate's reef item, once a day",
    )
    await page.getByRole('button', { name: 'Explore the reef world' }).click()
    await page.locator('.reef-world canvas').waitFor()
    check(true, 'the reef world opens on a canvas')
    await page.getByRole('heading', { name: 'Make your fish!' }).waitFor()
    await page.getByRole('radio', { name: 'Pufferfish' }).check()
    await page.getByRole('radio', { name: 'Pink' }).check()
    await page.getByRole('button', { name: 'Save my fish' }).click()
    await page.getByRole('button', { name: 'Change my fish' }).waitFor()
    check(
      (await page.getByRole('heading', { name: 'Make your fish!' }).count()) === 0,
      'a first visit asks the student to make their fish, and saves it',
    )
    // Saving a fish restarts the world; let the new canvas settle before measuring.
    await page.locator('.reef-world canvas').waitFor()
    await page.waitForTimeout(1000)
    // Swim: the canvas has the keys without a click; hold D and the camera follows the fish.
    const canvas = page.locator('.reef-world canvas')
    check(
      await canvas.evaluate((el) => el === document.activeElement),
      'the reef world takes the keys as soon as it opens',
    )
    const seaBefore = await canvas.screenshot()
    await page.keyboard.down('d')
    await page.waitForTimeout(1200)
    await page.keyboard.up('d')
    check(!seaBefore.equals(await canvas.screenshot()), 'the fish swims when a key is held')
    const seaBeforeTrip = await canvas.screenshot()
    await page
      .getByRole('combobox', { name: 'Take me to a district' })
      .selectOption({ label: 'Sports Cove' })
    await page.waitForTimeout(1500)
    check(
      !seaBeforeTrip.equals(await canvas.screenshot()) &&
        (await page.locator('.reef-minimap').count()) === 1,
      '"Take me to" swims to a district, and the minimap shows the world',
    )
    // Pointing at the minimap opens it up, with the districts named.
    const map = page.locator('.reef-minimap')
    const small = (await map.boundingBox()).width
    await map.hover()
    await page.waitForTimeout(400)
    check(
      (await map.boundingBox()).width > small * 2 && (await map.getByText('Café Row').isVisible()),
      'pointing at the minimap opens it up with every district named',
    )
    await page.mouse.move(300, 300)
    // The free starter: a hammock on a plot, no coins spent, offered only once.
    const coinsBeforeStarter = await reefCoins()
    const build = page.getByRole('button', { name: 'Build', exact: true })
    await build.click()
    await page.getByRole('button', { name: 'Hammock', exact: true }).click()
    await page.getByRole('combobox', { name: 'Plot' }).selectOption({ index: 0 })
    await page.getByRole('button', { name: 'Place it here' }).click()
    await page.getByText('Your free hammock is on the reef!').waitFor()
    await build.click()
    check(
      (await reefCoins()) === coinsBeforeStarter &&
        (await page.getByRole('heading', { name: 'Your free starter' }).count()) === 0,
      'a student claims the free starter once, without spending coins',
    )
    // Buildings: buy a bench onto a plot from the list (no swimming needed).
    const coinsBeforeBench = await reefCoins()
    await page.getByRole('button', { name: 'Buy Bench for 25 coins' }).click()
    await page.getByText(/Tap a glowing plot for the bench/).waitFor()
    await page.getByRole('combobox', { name: 'Plot' }).selectOption({ index: 0 })
    await page.getByRole('button', { name: 'Place it here' }).click()
    await page.getByText('You built a bench!').waitFor()
    await build.click()
    check(
      (await reefCoins()) === coinsBeforeBench - 25 &&
        (await page.getByRole('button', { name: /^Bench, level 1, added by you, in / }).count()) ===
          1,
      'a student buys a building onto a plot, is charged, and finds it in the list',
    )
    // Decor: move the treasure chest by tapping the open sea (a world point, sent as integers).
    await page.getByRole('button', { name: /^Treasure chest, level 1, added by you/ }).click()
    await page.getByRole('button', { name: 'Move it' }).click()
    await page.getByText('Tap the sea where the treasure chest should go.').waitFor()
    const sea = await canvas.boundingBox()
    await canvas.click({ position: { x: sea.width * 0.35, y: sea.height * 0.35 } })
    await page.getByText('Moved!').waitFor()
    check(true, 'a student moves their decor in the reef world by tapping the sea')
    await page.getByRole('button', { name: 'Back to the reef picture' }).click()
    check(
      (await page.locator('.reef-world').count()) === 0 && (await stage.count()) === 1,
      'the reef picture comes back and the world is gone',
    )
    await page.getByRole('link', { name: '← Room 5' }).click()
    await page.getByRole('heading', { name: 'Room 5' }).waitFor()
    check((await reef.innerText()).includes('4 things'), 'the class page shows the new reef items')
    check(errors.length === 0, `no page errors (${errors.join('; ')})`)
    await context.close()
  }

  // First visit: the walkthrough opens by itself, steps through the page, and can be replayed.
  {
    const { context, page, errors } = await open('teacher', '', { tour: true })
    const tour = page.getByRole('dialog', { name: 'Your classes' })
    await tour.waitFor()
    check(true, 'a new teacher gets the walkthrough')
    const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')
    check((await focused()) === 'Next', 'the walkthrough starts with focus on Next')
    // The page behind is inert: Tab cycles the card's buttons (and, in some browsers, the browser's
    // own controls), never the page.
    let reachedPage = false
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab')
      reachedPage ||= await page.evaluate(() => {
        const el = document.activeElement
        return !!el && el !== document.body && !el.closest('dialog.tour')
      })
    }
    check(!reachedPage, 'Tab never reaches the page behind the walkthrough')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('dialog', { name: 'All your classes at once' }).waitFor()
    await page.getByRole('button', { name: 'Skip tour' }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    check(
      (await page.evaluate(() => localStorage.getItem('koral:tour-teacher'))) === 'done',
      'a skipped walkthrough stays closed on this device',
    )
    await page.getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Take the tour' }).click()
    await page.getByRole('dialog', { name: 'Your classes' }).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    check(true, 'Settings -> Take the tour replays it, and Escape closes it')
    check(errors.length === 0, `the teacher walkthrough has no page errors (${errors.join('; ')})`)
    await context.close()
  }
  {
    const { context, page, errors } = await open('student', '', { tour: true })
    await page.getByRole('dialog', { name: 'Your home' }).waitFor()
    let steps = 1
    while (
      (await page.getByRole('button', { name: 'Next', exact: true }).count()) > 0 &&
      steps < 10
    ) {
      await page.getByRole('button', { name: 'Next', exact: true }).click()
      steps++
    }
    await page.getByRole('button', { name: 'Done' }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    check(steps >= 4, `a new student walks through their home (${steps} steps)`)
    check(errors.length === 0, `the student walkthrough has no page errors (${errors.join('; ')})`)
    await context.close()
  }

  // The account remembers the walkthrough, so a new device (or a cleared browser) doesn't show it.
  {
    const { context, page } = await open('teacher', '&toured', { tour: true })
    await page.getByRole('link', { name: 'Open class' }).waitFor()
    await page.waitForTimeout(800)
    check(
      (await page.getByRole('dialog').count()) === 0,
      'signing in on another device does not replay the walkthrough',
    )
    await context.close()
  }
  // It belongs to signing in, never to coming back from a game.
  {
    const { context, page } = await open('student', '', { tour: true })
    await page.getByRole('dialog', { name: 'Your home' }).waitFor()
    await page.evaluate(() => localStorage.clear())
    await page.goto(`${ORIGIN}/play/9a000000-0000-0000-0000-000000000001?as=student`)
    await page.getByRole('button', { name: 'Start', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Exit' }).click()
    await page.getByRole('heading', { name: 'Hi, Ana' }).waitFor()
    await page.waitForTimeout(800)
    check(
      (await page.getByRole('dialog').count()) === 0,
      'the walkthrough does not open after a game',
    )
    await context.close()
  }

  // A new account becomes a teacher only with an invite code (#128). The mock always accepts
  // TEACHER123 (demo and tests only); a wrong code gets a plain message and no role.
  {
    const { context, page, errors } = await open('no-role')
    await page.getByRole('button', { name: /I'm a teacher/ }).click()
    await page.getByLabel('Invite code').fill('wrong123')
    await page.getByRole('button', { name: 'Continue as a teacher' }).click()
    const alert = await page.getByRole('alert').textContent()
    check(/didn't work/.test(alert ?? ''), 'a wrong teacher invite code is refused kindly')
    await page.getByLabel('Invite code').fill('teacher123')
    await page.getByRole('button', { name: 'Continue as a teacher' }).click()
    await page.getByRole('complementary', { name: 'Your classes' }).waitFor()
    // The new teacher can invite the next one.
    await page.getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('button', { name: 'Invite a teacher' }).click()
    const dialog = page.getByRole('dialog', { name: 'Invite a teacher' })
    await dialog.getByRole('button', { name: 'Make an invite code' }).click()
    await dialog.getByText('No open invites.').waitFor({ state: 'detached' })
    check(
      (await dialog.locator('.invite-list li').count()) === 1,
      'a new teacher joins with an invite code and makes one for a colleague',
    )
    check(errors.length === 0, `no page errors choosing teacher (${errors.join('; ')})`)
    await context.close()
  }

  // A student whose name the teacher flagged chooses a new one.
  {
    const { context, page, errors } = await open('student', '&flagged')
    const card = page.getByRole('form', { name: 'Choose a new name' })
    await card.getByLabel('Your name').fill('Ana P')
    await card.getByRole('button', { name: 'Save my name' }).click()
    await card.waitFor({ state: 'detached' })
    check(errors.length === 0, 'a student with a flagged name chooses a new one')
    await context.close()
  }

  // Teacher: lands on the dashboard (roles route to their own tools).
  {
    // A paused reef: students can look around but not build.
    const paused = await open('student&reef=paused')
    await enterClass(paused.page)
    await paused.page
      .getByRole('region', { name: "Room 5's reef" })
      .getByRole('link', { name: 'Add to the reef' })
      .click()
    await paused.page.getByText('Your teacher has paused the reef').waitFor()
    check(
      (await paused.page.getByRole('button', { name: /^Buy / }).count()) === 0 &&
        (await paused.page.getByRole('heading', { name: 'Your free starter' }).count()) === 0,
      'a paused reef shows a banner and nothing can be bought',
    )
    check(
      paused.errors.length === 0,
      `no page errors on the paused reef (${paused.errors.join('; ')})`,
    )
    await paused.context.close()
  }

  {
    const { context, page, errors } = await open('teacher')
    await page.getByRole('complementary', { name: 'Your classes' }).waitFor()
    check(true, 'teacher lands on the teacher dashboard')
    // Home: a card for the class with its reef, which opens the reef itself.
    await page.getByRole('link', { name: "Explore Room 5's reef" }).click()
    await page.getByRole('dialog', { name: "Room 5's reef world" }).waitFor()
    check(true, "the teacher opens a class's reef straight from home")
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: 'Home' }).click()
    await page.getByRole('link', { name: 'Open class' }).click()
    await page.getByRole('heading', { level: 1, name: 'Room 5' }).waitFor()
    check(true, 'teacher opens their class')

    // Folders and the archive.
    await page.getByRole('button', { name: '+ New folder' }).click()
    await page.getByLabel('New folder name').fill('Unit 1')
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: /^Unit 1/ }).waitFor()
    await page.getByRole('button', { name: /^All games/ }).click()
    const mixed = page.locator('.game-row', { hasText: /Mixed review|Unit 1 check/ })
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Name, folder and label' }).click()
    const organize = page.getByRole('form', { name: 'Name, folder and label' })
    await organize.getByLabel('Game name').fill('Unit 1 check')
    await organize.getByLabel('Folder', { exact: true }).selectOption({ label: 'Unit 1' })
    await organize.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('button', { name: /^Unit 1\s*1$/ }).click()
    check(
      (await page.locator('.game-row').count()) === 1 &&
        (await page.locator('.game-row', { hasText: 'Unit 1 check' }).count()) === 1,
      'a teacher names a game and files it in a folder',
    )
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Archive' }).click()
    await page.getByRole('button', { name: /^Archived\s*1$/ }).click()
    await page.locator('.game-row', { hasText: 'Unit 1 check' }).waitFor()
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Restore' }).click()
    await page.getByRole('button', { name: /^Archived\s*0$/ }).waitFor()
    check(true, 'a teacher archives a game and restores it')
    await page.getByRole('button', { name: /^All games/ }).click()

    // Marks: a label, a pin (first in the list), done (and back, so students still have it to do).
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Name, folder and label' }).click()
    await organize.getByLabel('Label').selectOption({ label: 'Quiz' })
    await organize.getByRole('button', { name: 'Save' }).click()
    await mixed.locator('.game-label', { hasText: 'Quiz' }).waitFor()
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Pin to top' }).click()
    await mixed.getByText('Pinned:').waitFor({ state: 'attached' })
    await page.getByRole('combobox', { name: 'Sort' }).selectOption({ label: 'Name, A to Z' })
    check(
      (await page.locator('.game-row h3').first().textContent())?.includes('Unit 1 check'),
      'a teacher labels a game and pins it to the top',
    )
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Mark done' }).click()
    await mixed.locator('.pill', { hasText: 'Done' }).waitFor()
    await mixed.getByText('More').click()
    await mixed.getByRole('button', { name: 'Mark not done' }).click()
    await mixed.locator('.pill', { hasText: 'Done' }).waitFor({ state: 'detached' })
    check(true, 'a teacher marks a game done and not done')

    // Question builder: opens full screen, lists every question, jumps to one, closes.
    const timesTables = page.locator('.game-row', { hasText: 'Times tables' })
    await timesTables.getByText('More').click()
    await timesTables.getByRole('button', { name: 'Edit questions' }).click()
    const toc = page.getByRole('navigation', { name: 'Questions' })
    await toc.waitFor()
    check((await toc.getByRole('listitem').count()) === 5, 'the builder lists all 5 questions')
    await toc.getByRole('button', { name: /What is 5 x 4/ }).click()
    check(
      (await page.getByRole('textbox', { name: 'Question 3', exact: true }).inputValue()) ===
        'What is 5 x 4?',
      'picking a question in the list opens it',
    )
    await page.getByRole('button', { name: 'Back' }).click()
    check((await page.locator('dialog.builder').count()) === 0, 'Back closes the builder')

    // Editing saves through save_question_set() and the change is there when reopened.
    await timesTables.getByText('More').click()
    await timesTables.getByRole('button', { name: 'Edit questions' }).click()
    await toc.getByRole('button', { name: /What is 7 x 4/ }).click()
    await page.getByRole('textbox', { name: 'Question 5', exact: true }).fill('What is 4 x 7?')
    await page.getByRole('button', { name: 'Save questions' }).click()
    await page.locator('dialog.builder').waitFor({ state: 'detached' })
    await timesTables.getByText('More').click()
    await timesTables.getByRole('button', { name: 'Edit questions' }).click()
    check(
      (await toc.getByRole('button', { name: /What is 4 x 7/ }).count()) === 1,
      'edited questions are saved',
    )
    await page.getByRole('button', { name: 'Back' }).click()

    // URLs: the tab and an open results view survive a reload; Back goes back.
    await page.getByRole('tab', { name: /Students/ }).click()
    check(
      /\/classes\/[^/]+\/students$/.test(new URL(page.url()).pathname),
      'the Students tab has its own URL',
    )
    await page.reload()
    await page.getByRole('tab', { name: /Students/, selected: true }).waitFor()
    check(true, 'a reload stays on the Students tab')
    await page.goBack()
    await page.getByRole('tab', { name: /Games/, selected: true }).waitFor()
    check(true, 'Back returns to the Games tab')
    await timesTables.getByRole('button', { name: 'Results' }).click()
    await page.reload()
    await page.getByRole('heading', { name: /Results: Times tables/ }).waitFor()
    check(
      /\/games\/[^/]+\/results$/.test(new URL(page.url()).pathname),
      'results have a URL that survives a reload',
    )

    // The Reef tab: the class's reef, its switches and its goal.
    await page.getByRole('tab', { name: 'Reef' }).click()
    await page.getByRole('region', { name: "Room 5's reef" }).waitFor()
    check(true, "the teacher's class page has a Reef tab")
    await page.getByRole('button', { name: 'Clownfish, level 1, added by Maya C.' }).click()
    page.once('dialog', (d) => void d.accept())
    await page.getByRole('button', { name: 'Remove and refund' }).click()
    await page.getByText('Students fill it').waitFor()
    check(true, 'the teacher sees who added a reef item and removes it')
    const teacherReef = page.getByRole('region', { name: "Room 5's reef" })
    await teacherReef.getByRole('button', { name: 'Explore the reef world' }).click()
    const world = page.getByRole('dialog', { name: "Room 5's reef world" })
    await world.locator('.reef-world canvas').waitFor()
    await world.getByRole('button', { name: 'Take the class tour' }).click()
    await world.getByRole('button', { name: 'Stop the tour' }).click()
    check(
      (await world.getByRole('button', { name: 'Take the class tour' }).count()) === 1,
      'the teacher opens the reef world and starts and stops the class tour',
    )
    await page.keyboard.press('Escape')
    check((await world.count()) === 0, 'Esc leaves the reef world')
    await teacherReef.getByRole('button', { name: 'Pause building' }).click()
    await teacherReef.getByRole('button', { name: 'Hide names on fish' }).click()
    check(
      (await teacherReef.getByRole('button', { name: 'Let students build again' }).count()) === 1 &&
        (await teacherReef.getByRole('button', { name: 'Show names on fish' }).count()) === 1,
      'the teacher pauses building and hides name tags',
    )
    await teacherReef.getByRole('button', { name: 'Set a class goal' }).click()
    const goalForm = teacherReef.getByRole('form', { name: 'Class reef goal' })
    await goalForm.getByLabel('Average stars').fill('2')
    await goalForm.getByLabel('Reward').fill('Extra recess')
    await goalForm.getByRole('button', { name: 'Save goal' }).click()
    await teacherReef.getByText(/Class goal:/).waitFor()
    check(
      (await teacherReef.locator('.reef-goal').innerText()).includes('for Extra recess'),
      'the teacher sets a class reef goal with a reward',
    )
    const codeTile = page.locator('.tile--code')
    const oldCode = await codeTile.locator('.join-code-value').innerText()
    page.once('dialog', (d) => void d.accept())
    await codeTile.getByRole('button', { name: 'New code' }).click()
    await page.waitForFunction(
      (old) => document.querySelector('.join-code-value')?.textContent !== old,
      oldCode,
    )
    await codeTile.getByRole('button', { name: 'Close joining' }).click()
    check(
      (await codeTile.getByText('Closed to new students').count()) === 1 &&
        (await codeTile.getByRole('button', { name: 'Reopen joining' }).count()) === 1,
      'the teacher refreshes the class code and closes joining',
    )
    await codeTile.getByRole('button', { name: 'Reopen joining' }).click()
    // Insights: who needs help, common wrong answers, and a student's profile.
    await page.getByRole('tab', { name: 'Insights' }).click()
    await page.getByRole('heading', { name: /Students who may need help/ }).waitFor()
    const caleb = page.locator('.help-row', { hasText: 'Caleb Okafor' })
    check(
      (await caleb.innerText()).includes('Scored 50% on their only play'),
      'insights flag a struggling student with the reason',
    )
    check(
      (await page.getByRole('region', { name: 'Skills' }).first().innerText()).includes('Halves'),
      'insights show how the class does on each skill',
    )
    await caleb.getByRole('link').click()
    await page.getByRole('heading', { name: 'Questions to work on' }).waitFor()
    check(
      (await page.locator('.work-row', { hasText: 'What is 1/2 of 4?' }).innerText()).includes(
        'Answered 3',
      ),
      "a student's profile shows the questions they missed and what they answered",
    )
    check(
      (await page.getByText('1 practice round, 2 of 3 questions right').count()) === 1,
      "a student's profile shows their practice rounds apart from scores",
    )
    await page.getByRole('tab', { name: /Games/ }).click()
    await page
      .locator('.game-row', { hasText: 'Fractions' })
      .getByRole('button', { name: 'Results' })
      .click()
    await page.locator('.wrong-chip').first().waitFor()
    check(true, 'results list the common wrong answers')

    // From results: a review of the missed questions for just the students who missed them.
    const reviewMaker = page.getByRole('region', { name: 'Review what they missed' })
    await reviewMaker.getByRole('button', { name: /^Make a review for [1-9]/ }).click()
    await reviewMaker.getByText(/is ready for/).waitFor()
    await page.locator('.results').getByRole('button', { name: 'Close' }).first().click()
    await page.locator('.game-row', { hasText: 'Review: Fractions' }).waitFor()
    check(
      (await page
        .locator('.game-row', { hasText: 'Review: Fractions' })
        .getByText(/^For \d+ students?$/)
        .count()) === 1,
      'a teacher turns missed questions into a review for the students who missed them',
    )

    // Preview Fish Catch: its typed question comes up in the answer panel over the game.
    await page
      .locator('.game-row', { hasText: 'Fractions of a set' })
      .first()
      .getByRole('button', { name: 'Preview' })
      .click()
    await pressStart(page)
    await page.locator('canvas').waitFor()
    await page.waitForTimeout(800)
    await page.keyboard.press('Space')
    let typedSeen = false
    const previewDeadline = Date.now() + 90_000
    while (Date.now() < previewDeadline && (await page.locator('.end-screen h2').count()) === 0) {
      const panel = page.locator('.typed-panel')
      if (await panel.getByRole('button', { name: 'Check' }).isVisible()) {
        typedSeen = true
        await panel.getByLabel('Your number').fill('10')
        await panel.getByRole('button', { name: 'Check' }).click()
        await panel.getByText('Right!').waitFor()
      } else {
        await page.keyboard.press('Digit1')
      }
      await page.waitForTimeout(400)
    }
    check(typedSeen, 'an arcade game asks a typed question in its answer panel')
    await page.getByRole('button', { name: 'Done' }).click()

    // Supports: double time and read-aloud for one student.
    await page.getByRole('tab', { name: /Students/ }).click()
    await page.getByRole('button', { name: 'Change supports for Caleb Okafor' }).click()
    const supports = page.getByRole('form', { name: 'Supports for Caleb Okafor' })
    await supports.getByRole('combobox').selectOption('2')
    await supports.getByRole('checkbox', { name: 'Read questions aloud' }).check()
    await supports.getByRole('button', { name: 'Save' }).click()
    await page.getByText('2× time · read aloud').waitFor()
    check(true, "a teacher sets a student's supports (extra time, read-aloud)")

    // Gradebook export.
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download gradebook (CSV)' }).click(),
    ])
    const csv = await readFile(await download.path(), 'utf8')
    check(
      download.suggestedFilename() === 'Room 5 gradebook.csv' &&
        csv.includes('Caleb Okafor,1,50,') &&
        csv.includes('Scored 50% on their only play') &&
        csv.includes('Fractions of a set: best'),
      'the gradebook downloads as CSV with each student and game',
    )

    // Names: a teacher renames one student (locked) and flags another (hidden from classmates).
    const roster = page.locator('.table').first()
    await page.getByText('More for Ben', { exact: false }).click()
    await page.getByRole('button', { name: 'Change name' }).click()
    const nameForm = page.getByRole('form', { name: 'New name for Ben' })
    await nameForm.getByLabel('Name').fill('  Benji   ')
    await nameForm.getByRole('button', { name: 'Save name' }).click()
    await roster.getByText('Name set by you').waitFor()
    check(
      await roster.getByRole('link', { name: /Benji/ }).isVisible(),
      'a teacher renames a student',
    )
    await page.getByText('More for Maya Chen', { exact: false }).click()
    await page.getByRole('button', { name: 'Flag name' }).click()
    await roster.getByText('Name flagged').waitFor()
    check(true, "a teacher flags a student's name")
    await page.getByText('More for Maya Chen', { exact: false }).click()
    await page.getByRole('button', { name: 'Unflag name' }).click()
    await roster.getByText('Name flagged').waitFor({ state: 'detached' })

    // Import questions from a spreadsheet paste into a new game's questions.
    await page.getByRole('tab', { name: /Games/ }).click()
    await page.getByRole('button', { name: /New game/ }).click()
    const source = page.getByRole('combobox', { name: 'Questions', exact: true })
    await source.selectOption('new')
    await page.getByRole('button', { name: 'Import from a spreadsheet' }).click()
    await page
      .getByLabel(/Paste rows/)
      .fill('7 x 8?\t56\t54\t58\nThe sun is a star.\tTrue\tFalse\n___ is red.\tMars')
    await page.getByRole('button', { name: 'Add 3 questions' }).click()
    // Add a picture to the first imported question.
    await page
      .getByLabel('Add a picture to question 1')
      .setInputFiles({ name: 'tri.png', mimeType: 'image/png', buffer: Buffer.from('png') })
    await page.getByRole('button', { name: 'Remove picture' }).waitFor()
    check(true, 'a teacher can add a picture to a question')
    check(
      (await page.getByRole('navigation', { name: 'Questions' }).getByRole('listitem').count()) ===
        3,
      'pasted spreadsheet rows become questions in the builder',
    )
    // Draft questions from a worksheet (the mock's draft-questions function answers with two).
    await page.getByRole('button', { name: 'From a worksheet' }).click()
    await page.getByLabel(/Worksheet PDF/).setInputFiles({
      name: 'sheet.png',
      mimeType: 'image/png',
      buffer: Buffer.from('png'),
    })
    check(await page.getByText('Use a PDF.').isVisible(), 'a worksheet must be a PDF')
    await page.getByLabel(/Worksheet PDF/).setInputFiles({
      name: 'sheet.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF'),
    })
    await page.getByText('20 of 20 drafts left today').waitFor()
    check(true, 'the worksheet panel shows how many drafts are left today')
    // A draft keeps going with the panel closed; a toast says when it's ready, and Review opens it.
    await page.evaluate(() => {
      window.__draftDelayMs = 1500
    })
    await page.getByRole('button', { name: 'Draft questions' }).click()
    await page.getByRole('progressbar', { name: 'Drafting questions' }).waitFor()
    check(true, 'a worksheet draft shows its progress')
    await page
      .getByRole('region', { name: 'From a worksheet' })
      .getByRole('button', { name: 'Close' })
      .click()
    const toast = page.getByRole('status', { name: 'Worksheet draft' })
    await toast.getByText('Writing questions…').waitFor()
    await toast.getByText('2 questions ready').waitFor({ timeout: 10000 })
    await toast.getByRole('button', { name: 'Review' }).click()
    await page.getByRole('button', { name: 'Add 2 questions' }).click()
    check((await toast.count()) === 0, 'Review opens the finished draft and the toast goes')
    await page.evaluate(() => {
      window.__draftDelayMs = 0
    })
    check(
      (await page.getByRole('navigation', { name: 'Questions' }).getByRole('listitem').count()) ===
        5,
      'a worksheet becomes draft questions in the builder',
    )
    // Label the set, keep a question in the teacher's own bank, and borrow a shared one.
    await page.getByLabel('Tags (optional)').fill('space, review')
    await page.getByRole('button', { name: 'Save question 2 to your bank' }).click()
    await page.getByText('Question 2 is in your bank').waitFor()
    check(true, 'a teacher saves a question to their own bank')
    await page.getByRole('button', { name: 'From the question bank' }).click()
    const picker = page.getByRole('region', { name: 'Question bank' })
    await picker.getByRole('button', { name: 'My questions' }).click()
    await picker.getByText('The sun is a star.').waitFor()
    check(true, 'the saved question is under My questions')
    await picker.getByRole('button', { name: 'Shared by teachers' }).click()
    await picker.getByLabel(/What is 9 x 6\?/).check()
    await picker.getByRole('button', { name: 'Add 1 question to my set' }).click()
    check(
      (await page.getByRole('navigation', { name: 'Questions' }).getByRole('listitem').count()) ===
        6,
      "a teacher adds another teacher's shared question",
    )
    // An SOL practice test: grade 6 math, one question per SOL strand in turn.
    if (!(await picker.isVisible())) {
      await page.getByRole('button', { name: 'From the question bank' }).click()
    }
    await picker.getByRole('button', { name: 'Koral bank' }).click()
    await picker.getByLabel('Grade').selectOption('6')
    await picker.getByLabel('Subject').selectOption('math')
    await picker.getByRole('button', { name: /SOL practice test/ }).click()
    await picker.getByRole('button', { name: 'Add 4 questions to my set' }).click()
    check(
      (await page.getByRole('navigation', { name: 'Questions' }).getByRole('listitem').count()) ===
        10,
      'a teacher adds an SOL practice test from the bank',
    )
    await page.getByRole('button', { name: 'Done' }).click()
    check(errors.length === 0, `no page errors (${errors.join('; ')})`)
    await context.close()
  }

  // A student in two classes: each has its own card, page, and progress.
  {
    const { context, page, errors } = await open('student', '&second-class')
    await page.getByRole('link', { name: 'Science', exact: true }).waitFor()
    check(
      (await page.locator('.class-card').count()) === 2 &&
        (await page.locator('.class-card', { hasText: 'Science' }).innerText()).includes(
          'Mr. Diaz',
        ),
      'home has a card for each class, with its teacher',
    )
    await enterClass(page, 'Science')
    check(
      (await page.locator('.play-grid > li').count()) === 1,
      'a class page shows only that class’s games',
    )
    await page.getByRole('link', { name: 'My progress' }).click()
    await page.getByRole('heading', { name: 'By class' }).waitFor()
    await page.getByRole('link', { name: 'Science', exact: true }).first().click()
    await page.waitForURL(/\/progress\/[^/]+$/)
    check(
      (await page.locator('tr', { hasText: 'Plant parts' }).count()) === 1 &&
        (await page.locator('tr', { hasText: 'Times tables' }).count()) === 0,
      'my progress shows one class on its own',
    )
    check(errors.length === 0, `no page errors with two classes (${errors.join('; ')})`)
    await context.close()
  }

  // Admins: everything in one place, and the app as someone else sees it.
  {
    const { context, page, errors } = await open('admin')
    await page.getByRole('link', { name: 'Admin' }).click()
    await page.getByRole('heading', { name: 'Everything in Koral' }).waitFor()
    await page.getByRole('tab', { name: 'Classes' }).click()
    await page.getByRole('button', { name: 'Manage' }).click()
    await page.getByLabel('Class name').fill('Room 6')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('heading', { name: 'Room 6' }).waitFor()
    check(true, 'an admin renames a class')
    await page.getByRole('tab', { name: 'People' }).click()
    await page.getByLabel('Name or email').fill('ana')
    await page.getByRole('button', { name: 'Search' }).click()
    await page.locator('tbody tr').nth(1).waitFor({ state: 'detached' })
    await page.getByRole('button', { name: /^View as/ }).click()
    await page.getByRole('heading', { name: 'Hi, Ana' }).waitFor()
    const banner = page.getByRole('status').filter({ hasText: 'Viewing as Ana Perez' })
    check(
      (await banner.innerText()).includes('Nothing you do here is saved'),
      'an admin opens the app as a student, with a bar that says whose account it is',
    )
    // They can play: graded in the browser as a preview, since this view can't save anything.
    await enterClass(page)
    await page
      .getByRole('button', { name: /Times tables/ })
      .first()
      .click()
    await pressStart(page)
    await page.locator('canvas').waitFor()
    check(
      (await page.getByRole('dialog').getByText('Preview', { exact: true }).count()) === 1,
      'an admin viewing as a student can play their games, and nothing is saved',
    )
    await page.getByRole('dialog').getByRole('button', { name: 'Exit' }).click()
    await banner.getByRole('button', { name: 'Back to admin' }).click()
    await page.getByRole('heading', { name: 'Everything in Koral' }).waitFor()
    // Their own student side: classes they teach aren't ones they joined, so the games are previews,
    // and their students' plays aren't theirs.
    await page.goto(`${ORIGIN}/admin?as=admin&teaches&toured`)
    await page.getByRole('button', { name: 'Student side' }).click()
    await enterClass(page)
    await page.getByText('Play a game to see your average.').waitFor()
    check(
      (await page.getByRole('button', { name: 'Finished 0' }).count()) === 1,
      "an admin's student side doesn't count their students' plays as their own",
    )
    await page
      .getByRole('button', { name: /Times tables/ })
      .first()
      .click()
    await pressStart(page)
    await page.locator('canvas').waitFor()
    check(
      (await page.getByRole('dialog').getByText('Preview', { exact: true }).count()) === 1,
      'an admin plays games from a class they teach on their own student side',
    )
    check(errors.length === 0, `no page errors for an admin (${errors.join('; ')})`)
    await context.close()
  }
  {
    const { context, page } = await open('teacher')
    await page.getByRole('link', { name: 'Open class' }).waitFor()
    const link = await page.getByRole('link', { name: 'Admin' }).count()
    await page.goto(`${ORIGIN}/admin?as=teacher`)
    await page.getByRole('link', { name: 'Open class' }).waitFor()
    check(
      link === 0 &&
        (await page.getByRole('heading', { name: 'Everything in Koral' }).count()) === 0,
      'a teacher who is not an admin gets no admin link and no admin page',
    )
    await context.close()
  }
} catch (error) {
  check(false, `smoke test crashed: ${error.message.split('\n')[0]}`)
}

await browser.close()
console.log(failures === 0 ? 'Smoke test passed.' : `${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
