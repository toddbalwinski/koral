// In-memory stand-in for the Supabase client, swapped in for src/lib/supabase.ts by
// e2e/vite.config.mjs. Enough of the query builder and RPCs for a teacher to load the
// dashboard and a student to play a game to the end. Grading, stars, and coins follow the
// server's rules (via the client mirrors), so the screens show realistic results.
// Signed in as ?as=student (default) or ?as=teacher; for first-run screens also ?as=new-teacher,
// ?as=new-student (no classes yet), ?as=no-role (role not picked), ?as=admin (a teacher with no
// classes who is also one of Koral's admins), or ?as=signed-out. ?second-class puts Ana in two classes.
import { playCoins } from '@/lib/coins'
import { COSMETICS } from '@/lib/cosmetics'
import { goalMet } from '@/lib/gamePresets'
import { correctAnswerText, gradeAnswer, revealFor } from '@/lib/grading'
import { classmateName } from '@/lib/names'
import { REEF_PER_STUDENT, STARTER_ITEMS, reefCatalogItem, reefItemsFor } from '@/lib/reef'
import { PLOTS, classCap } from '@/lib/reefWorld'
import { playStars } from '@/lib/stars'
import { viewingAs } from '@/lib/viewAs'
import type { ViewAs } from '@/lib/viewAs'
import type { Question } from '@/lib/types'

type Row = Record<string, unknown>

/** A class member with no accommodations (class_members' column defaults). */
const NO_SUPPORTS = { extra_time: 1, read_aloud: false, fewer_choices: false }

const TEACHER = '11111111-1111-1111-1111-111111111111'
/** Demo and test only: this invite code always works in the mock (never on a real database). */
const DEMO_INVITE = 'TEACHER123'
const ANA = '22222222-2222-2222-2222-222222222222'
const BEN = '33333333-3333-3333-3333-333333333333'
const DIAZ = '88888888-8888-8888-8888-888888888888'
const CLASS = 'c0000000-0000-0000-0000-000000000001'
const CONTENT = 'c1000000-0000-0000-0000-000000000001'
const GAME = '9a000000-0000-0000-0000-000000000001'
// A second, past-due game the other students have played, so screens show real density.
const CALEB = '44444444-4444-4444-4444-444444444444'
const MAYA = '55555555-5555-5555-5555-555555555555'
const CONTENT2 = 'c1000000-0000-0000-0000-000000000002'
const GAME2 = '9a000000-0000-0000-0000-000000000002'
// A Quiz game with one question of each new type.
const CONTENT3 = 'c1000000-0000-0000-0000-000000000003'
const GAME3 = '9a000000-0000-0000-0000-000000000003'
const MIXED: Question[] = [
  {
    id: 'w',
    type: 'blank',
    prompt: 'The cat ___ on the mat.',
    choices: ['sat', 'sit'],
    answerIndex: 0,
  },
  {
    id: 't',
    type: 'text',
    prompt: '___ is the red planet.',
    answers: ['Mars'],
    explanation: 'Mars looks red because of rusty iron in its dust.',
  },
  {
    id: 'n',
    type: 'number',
    prompt: 'What is half of 9?',
    answer: '9/2',
    image: `${TEACHER}/9b000000-0000-0000-0000-000000000001.png`,
    imageAlt: 'Nine apples in a row',
  },
  {
    id: 'm',
    type: 'multi',
    prompt: 'Pick the even numbers.',
    choices: ['2', '3', '4'],
    answerIndexes: [0, 2],
  },
  {
    id: 'o',
    type: 'order',
    prompt: 'Put these in order, smallest first.',
    items: ['3', '7', '12'],
  },
  {
    id: 'p',
    type: 'match',
    prompt: 'Match each animal to its baby.',
    pairs: [
      { left: 'cat', right: 'kitten' },
      { left: 'dog', right: 'puppy' },
      { left: 'cow', right: 'calf' },
    ],
  },
]
const DUE_PAST = '2026-11-03T23:59:00.000Z'
const NOW = '2026-11-05T12:00:00.000Z'

// Every right answer is choice 1 (index 0) except question 3.
const QUESTIONS = Array.from({ length: 5 }, (_, i) => ({
  id: `q${i + 1}`,
  prompt: `What is ${i + 3} x 4?`,
  choices:
    i === 2 ? [`${(i + 3) * 4 + 1}`, `${(i + 3) * 4}`] : [`${(i + 3) * 4}`, `${(i + 3) * 4 + 2}`],
  answerIndex: i === 2 ? 1 : 0,
}))

const db: Record<string, Row[]> = {
  profiles: [
    { id: TEACHER, role: 'teacher', display_name: 'Tina Teacher', created_at: NOW },
    { id: ANA, role: 'student', display_name: 'Ana Perez', created_at: NOW },
    { id: BEN, role: 'student', display_name: 'Ben', created_at: NOW },
    { id: CALEB, role: 'student', display_name: 'Caleb Okafor', created_at: NOW },
    { id: MAYA, role: 'student', display_name: 'Maya Chen', created_at: NOW },
  ],
  classes: [
    {
      id: CLASS,
      teacher_id: TEACHER,
      name: 'Room 5',
      grade_level: 4,
      join_code: 'ABC234',
      leaderboard_enabled: false,
      rewards_enabled: true,
      reef_enabled: true,
      reef_unlocked: 0,
      reef_paused: new URLSearchParams(location.search).get('reef') === 'paused',
      reef_name_tags: true,
      join_locked: false,
      reef_goal_stars: null,
      reef_goal_reward: null,
      reef_goal_by: null,
      created_at: NOW,
    },
  ],
  class_members: [
    { class_id: CLASS, student_id: ANA, joined_at: NOW, ...NO_SUPPORTS },
    { class_id: CLASS, student_id: BEN, joined_at: NOW, ...NO_SUPPORTS },
    { class_id: CLASS, student_id: CALEB, joined_at: NOW, ...NO_SUPPORTS },
    { class_id: CLASS, student_id: MAYA, joined_at: NOW, ...NO_SUPPORTS },
  ],
  game_content: [
    {
      id: CONTENT,
      teacher_id: TEACHER,
      title: 'Times tables',
      question_set: { version: 1, title: 'Times tables', gradeLevel: 4, questions: QUESTIONS },
      archived_at: null,
      subject: null,
      tags: [],
      created_at: NOW,
    },
    {
      id: CONTENT2,
      teacher_id: TEACHER,
      title: 'Fractions of a set',
      question_set: {
        version: 1,
        title: 'Fractions of a set',
        gradeLevel: 4,
        questions: [
          ...Array.from({ length: 6 }, (_, i) => ({
            id: `f${i + 1}`,
            prompt: `What is 1/2 of ${(i + 2) * 2}?`,
            choices: [`${i + 2}`, `${i + 3}`],
            answerIndex: 0,
            topic: 'Halves',
          })),
          // Typed, so Fish Catch asks it in the answer panel over the game.
          { id: 'f7', type: 'number', prompt: 'Type half of 20.', answer: '10', topic: 'Halves' },
        ],
      },
      archived_at: null,
      subject: null,
      tags: [],
      created_at: NOW,
    },
    {
      id: CONTENT3,
      teacher_id: TEACHER,
      title: 'Mixed review',
      question_set: { version: 1, title: 'Mixed review', gradeLevel: 4, questions: MIXED },
      archived_at: null,
      subject: null,
      tags: [],
      created_at: NOW,
    },
  ],
  game_instances: [
    {
      id: GAME,
      class_id: CLASS,
      content_id: CONTENT,
      template: 'target-shoot',
      title: 'Times tables',
      reveal_answers: true,
      shuffle_questions: false,
      shuffle_choices: false,
      speed_bonus: false,
      time_limit_seconds: 30,
      lives: null,
      endless: false,
      due_at: null,
      goal_percent: null,
      goal_finish_percent: 50,
      endless_star_rounds: 2,
      created_at: NOW,
    },
    {
      id: GAME2,
      class_id: CLASS,
      content_id: CONTENT2,
      template: 'fish-catch',
      title: 'Fractions of a set',
      reveal_answers: true,
      shuffle_questions: true,
      shuffle_choices: true,
      speed_bonus: true,
      time_limit_seconds: null,
      lives: null,
      endless: false,
      due_at: DUE_PAST,
      goal_percent: null,
      goal_finish_percent: 50,
      endless_star_rounds: 2,
      created_at: NOW,
    },
    {
      id: GAME3,
      class_id: CLASS,
      content_id: CONTENT3,
      template: 'quiz',
      title: 'Mixed review',
      reveal_answers: true,
      shuffle_questions: false,
      shuffle_choices: false,
      speed_bonus: false,
      time_limit_seconds: null,
      lives: null,
      endless: false,
      due_at: null,
      goal_percent: null,
      goal_finish_percent: 50,
      endless_star_rounds: 2,
      created_at: '2026-11-05T12:00:01.000Z',
    },
  ],
  play_sessions: [
    // Caleb practised the three Fractions questions he missed, from home.
    {
      id: 'f0000000-0000-0000-0000-000000000009',
      game_instance_id: GAME2,
      student_id: CALEB,
      content_id: CONTENT2,
      total: 3,
      score: 2,
      points: null,
      stars: null,
      practice_ids: ['f1', 'f2', 'f4'],
      started_at: DUE_PAST,
      completed_at: DUE_PAST,
    },
    ...[
      [BEN, 5, 5200, 2],
      [CALEB, 3, 3100, 1],
      [MAYA, 6, 6400, 3],
    ].map(([student_id, score, points, stars], i) => ({
      id: `f0000000-0000-0000-0000-00000000000${i + 1}`,
      game_instance_id: GAME2,
      student_id,
      content_id: CONTENT2,
      total: 6,
      score,
      points,
      stars,
      practice_ids: null,
      started_at: DUE_PAST,
      completed_at: DUE_PAST,
    })),
  ],
  // Answers for the seeded Fractions plays (sessions 1-3 are Ben, Caleb, Maya): Ben missed
  // f3, Caleb f1, f2 and f4, each picking the wrong choice (1); Maya none.
  play_answers: (
    [
      [1, ['f3']],
      [2, ['f1', 'f2', 'f4']],
      [3, []],
    ] as [number, string[]][]
  ).flatMap(([session, missed]) =>
    Array.from({ length: 6 }, (_, i) => {
      const wrong = missed.includes(`f${i + 1}`)
      return {
        session_id: `f0000000-0000-0000-0000-00000000000${session}`,
        question_id: `f${i + 1}`,
        round: 0,
        chosen_index: wrong ? 1 : 0,
        answer_text: null,
        chosen_indexes: null,
        is_correct: !wrong,
        points: wrong ? 0 : 1000,
        // In order, a few seconds each, for the attempt history.
        answered_at: new Date(new Date(DUE_PAST).getTime() + i * 6000).toISOString(),
        elapsed_ms: 3000 + i * 700,
        speed_points: 0,
        streak_points: 0,
      }
    }),
  ),
  // A few grade 6 SOL bank questions, for the SOL practice test.
  question_bank: [
    {
      id: 'qb-1',
      slug: 'g6-1',
      grade_level: 6,
      subject: 'math',
      topic: 'Percents (SOL 6.NS)',
      prompt: 'What is 10% of 50?',
      choices: ['1', '2'],
      answer_index: 0,
      answer: null,
    },
    {
      id: 'qb-2',
      slug: 'g6-2',
      grade_level: 6,
      subject: 'math',
      topic: 'Percents (SOL 6.NS)',
      prompt: 'What is 50% of 80?',
      choices: ['1', '2'],
      answer_index: 0,
      answer: null,
    },
    {
      id: 'qb-3',
      slug: 'g6-3',
      grade_level: 6,
      subject: 'math',
      topic: 'Integers (SOL 6.NS)',
      prompt: '−3 + 5 = ?',
      choices: ['1', '2'],
      answer_index: 0,
      answer: null,
    },
    {
      id: 'qb-4',
      slug: 'g6-4',
      grade_level: 6,
      subject: 'math',
      topic: 'Integers (SOL 6.NS)',
      prompt: '4 − 9 = ?',
      choices: ['1', '2'],
      answer_index: 0,
      answer: null,
    },
    {
      id: 'qb-5',
      slug: 'g6-5',
      grade_level: 6,
      subject: 'reading',
      topic: 'Word meanings and roots (SOL 6.RV)',
      prompt: '"Reluctant" most nearly means',
      choices: ['1', '2'],
      answer_index: 0,
      answer: null,
    },
  ],
  // A question another teacher shared (teacher_bank); the signed-in teacher's own start empty.
  teacher_questions: [
    {
      id: 'tq-shared-1',
      teacher_id: 'other-teacher',
      question: {
        id: 'sq1',
        prompt: 'What is 9 x 6?',
        choices: ['54', '56', '45'],
        answerIndex: 0,
      },
      grade_level: 4,
      subject: 'math',
      tags: ['times tables'],
      shared: true,
      created_at: NOW,
    },
  ],
  student_cosmetics: [],
  game_folders: [],
  student_folders: [],
  student_game_marks: [],
  admin_log: [],
  teacher_invites: [],
  student_equipped: [],
  // Two classmates already have fish; the signed-in student makes theirs on the first visit.
  student_avatars: [
    {
      student_id: MAYA,
      species: 'clownfish',
      colour: '#f97316',
      pattern: 'stripes',
      accessory: 'crown',
    },
    {
      student_id: CALEB,
      species: 'angelfish',
      colour: '#8b5cf6', // taste-skill-ignore: test data, a student's fish colour
      pattern: 'plain',
      accessory: null,
    },
  ],
  // The student last looked at Room 5's reef before Maya added her clownfish.
  reef_last_seen: [{ student_id: ANA, class_id: CLASS, seen_at: '2026-01-01T00:00:00Z' }],
  reef_starter_claims: [],
  reef_cheers: [],
  // The student missed Times tables' first question last week: it's due for review today.
  review_items: [{ student_id: ANA, game_id: GAME, question_id: 'q1', due: true }],
  // Maya put a clownfish on Room 5's reef (25 coins).
  reef_items: [
    {
      id: 'e0000000-0000-0000-0000-000000000001',
      class_id: CLASS,
      item_id: 'clownfish',
      x: 3200, // the old picture's (300, 100) in world units
      y: 1500,
      level: 1,
      plot_id: null,
      changed_at: NOW,
      owner_id: MAYA,
      spent: 25,
    },
  ],
}
/** Coins: earned when a play finishes (play_rewards), spent in the shop. */
let coins = 0

// ?demo (npm run demo): this tab stays in the demo, as teacher or student, across reloads and in-app
// links (which drop the query string). sessionStorage is per tab, so two tabs can be two roles.
const DEMO_ROLE = 'koral-demo-as'
const params = new URLSearchParams(location.search)
if (params.has('demo')) {
  sessionStorage.setItem(
    DEMO_ROLE,
    params.get('as') === 'student'
      ? 'student'
      : params.get('as') === 'teacher'
        ? 'teacher'
        : (sessionStorage.getItem(DEMO_ROLE) ?? 'teacher'),
  )
}
const demoAs = sessionStorage.getItem(DEMO_ROLE)
const as = params.get('as') ?? demoAs ?? 'student'
const ADMIN = '77777777-7777-7777-7777-777777777777'
// Like api_pre_request(): an admin viewing as someone is answered as that person.
const viewing = as === 'admin' ? viewingAs() : null
const role = viewing?.role ?? (as.endsWith('teacher') || as === 'admin' ? 'teacher' : 'student')
const NEWCOMER = '66666666-6666-6666-6666-666666666666'
const me =
  viewing?.id ??
  (as === 'teacher' ? TEACHER : as === 'student' ? ANA : as === 'admin' ? ADMIN : NEWCOMER)
// ?flagged: the teacher flagged the student's name, so home asks them to choose another.
if (new URLSearchParams(location.search).has('flagged')) {
  Object.assign(
    db.profiles.find((p) => p.id === me)!,
    { name_flagged: true },
  )
}

// ?demo: a lively class for showing the app off (the smoke test never sets it). The class has
// unlocked everything, classmates have built across the reef world, and the student has coins.
if (demoAs !== null) {
  coins = 640
  // An 80% goal on Fractions, so the roster shows Completed next to "Goal not met yet".
  db.game_instances.find((g) => g.id === GAME2)!.goal_percent = 80
  const klass = db.classes.find((c) => c.id === CLASS)!
  Object.assign(klass, {
    reef_unlocked: 12,
    reef_goal_stars: 2.5,
    reef_goal_reward: 'Extra recess',
    reef_goal_by: '2026-11-20',
  })
  db.student_avatars.push({
    student_id: BEN,
    species: 'pufferfish',
    colour: '#22c55e',
    pattern: 'spots',
    accessory: 'party-hat',
  })
  const builders = [MAYA, BEN, CALEB]
  const onPlots: [string, string, number][] = [
    ['library', 'home-1', 2],
    ['arcade', 'home-2', 1],
    ['bench', 'home-3', 1],
    ['bubble-fountain', 'home-4', 3],
    ['basketball-court', 'sports-cove-1', 3],
    ['swim-lanes', 'sports-cove-3', 2],
    ['beach-ball', 'sports-cove-5', 1],
    ['yoga-studio', 'wellness-grotto-1', 2],
    ['bubble-spa', 'wellness-grotto-3', 1],
    ['meditation-garden', 'wellness-grotto-4', 2],
    ['lantern', 'wellness-grotto-5', 3],
    ['concert-stage', 'arts-reef-1', 1],
    ['gallery', 'arts-reef-2', 2],
    ['painting-studio', 'arts-reef-3', 3],
    ['coffee-reef-cafe', 'cafe-row-1', 2],
    ['bakery', 'cafe-row-3', 1],
    ['ice-cream-cart', 'cafe-row-5', 3],
    ['treasure-vault', 'wreck-yard-1', 1],
    ['lighthouse', 'wreck-yard-3', 2],
    ['kelp-treehouse', 'kelp-forest-3', 2],
    ['hammock', 'kelp-forest-5', 1],
    ['observatory', 'deep-trench-1', 1],
  ]
  // Free decor in the middle of Home Reef, where the reef picture shows it too.
  const decor: [string, number, number, number][] = [
    ['seagrass', 2700, 1640, 2],
    ['sandcastle', 2790, 1645, 2],
    ['brain-coral', 2900, 1625, 1],
    ['treasure-chest', 3150, 1635, 2],
    ['starfish', 3060, 1655, 1],
    ['staghorn-coral', 3260, 1610, 3],
    ['octopus', 3340, 1640, 2],
    ['kelp', 2650, 1570, 2],
    ['sea-turtle', 3000, 1460, 2],
    ['minnows', 2840, 1420, 3],
    ['seahorse', 3360, 1500, 1],
  ]
  const add = (itemId: string, x: number, y: number, level: number, plotId: string | null) => {
    const item = reefCatalogItem(itemId)!
    db.reef_items.push({
      id: `e0000000-0000-0000-0000-${String(db.reef_items.length + 1).padStart(12, '0')}`,
      class_id: CLASS,
      item_id: itemId,
      x,
      y,
      level,
      plot_id: plotId,
      changed_at: NOW,
      owner_id: builders[db.reef_items.length % builders.length],
      spent: item.price * level,
    })
  }
  for (const [itemId, plotId, level] of onPlots) {
    const plot = PLOTS.find((p) => p.id === plotId)!
    add(itemId, plot.x, plot.y, level, plotId)
  }
  for (const [itemId, x, y, level] of decor) add(itemId, x, y, level, null)
  // A few cheers from classmates.
  for (const item of db.reef_items.slice(0, 8)) {
    db.reef_cheers.push({ reef_item_id: item.id, student_id: item.owner_id === MAYA ? BEN : MAYA })
  }
  // A second and third class, so the student home shows how it handles several.
  for (const [n, name, template, title] of [
    [2, 'Science with Mr. Diaz', 'quiz', 'Plant parts'],
    [3, 'Reading group', 'fish-catch', 'Main idea'],
  ] as const) {
    const id = `c0000000-0000-0000-0000-00000000000${n}`
    db.classes.push({
      ...klass,
      id,
      name,
      join_code: `DEM${n}23`,
      reef_enabled: false,
      reef_unlocked: 0,
      reef_goal_stars: null,
      reef_goal_reward: null,
      reef_goal_by: null,
    })
    db.class_members.push({ class_id: id, student_id: ANA, joined_at: NOW, ...NO_SUPPORTS })
    db.game_instances.push({
      ...db.game_instances[0],
      id: `d0000000-0000-0000-0000-00000000000${n}`,
      class_id: id,
      template,
      title,
      due_at: null,
    })
  }
}
// Ana's class also has a game that closed yesterday (start_play refuses it; the card says so).
if (me === ANA) {
  db.game_instances.push({
    ...db.game_instances[0],
    id: 'd0000000-0000-0000-0000-0000000000c1',
    title: 'Spelling check',
    closes_at: DUE_PAST,
  })
}
// A second class with another teacher, for the student's class cards and per-class progress.
if (params.has('second-class')) {
  const id = 'c0000000-0000-0000-0000-000000000002'
  db.profiles.push({ id: DIAZ, role: 'teacher', display_name: 'Mr. Diaz', created_at: NOW })
  db.classes.push({
    ...db.classes[0],
    id,
    teacher_id: DIAZ,
    name: 'Science',
    join_code: 'SCI234',
    reef_enabled: false,
  })
  db.class_members.push({ class_id: id, student_id: ANA, joined_at: NOW, ...NO_SUPPORTS })
  db.game_instances.push({
    ...db.game_instances[0],
    id: 'd0000000-0000-0000-0000-000000000002',
    class_id: id,
    title: 'Plant parts',
  })
}
if (as === 'admin') {
  db.profiles.push({ id: ADMIN, role: 'teacher', display_name: 'Ada Admin', created_at: NOW })
}
// ?teaches: the admin teaches the class (for their own student side, where they aren't in it).
if (as === 'admin' && params.has('teaches')) db.classes[0].teacher_id = ADMIN
// Columns the database fills in by default.
// (?toured: the signed-in account saw its walkthrough on another device.)
for (const p of db.profiles) p.tours_seen ??= params.has('toured') ? ['teacher', 'student'] : []
for (const g of db.game_instances) {
  g.folder_id ??= null
  g.archived_at ??= null
  g.pinned ??= false
  g.label ??= null
  g.done_at ??= null
}
if (me === NEWCOMER) {
  db.profiles.push({
    id: NEWCOMER,
    role: as === 'no-role' ? null : role,
    display_name: 'Sam Rivera',
    tours_seen: [],
    created_at: NOW,
  })
}
let nextId = 1
const newId = () => `00000000-0000-0000-0000-${String(nextId++).padStart(12, '0')}`

type Result = { data: unknown; error: null | { message: string } }

/** Joins for `rel(cols)` in a select: which column of the row points at the related table. */
const EMBEDS: Record<string, string> = { profiles: 'student_id', game_content: 'content_id' }

class Query implements PromiseLike<Result> {
  private filters: ((row: Row) => boolean)[] = []
  private sort: { column: string; ascending: boolean }[] = []
  private columns = '*'
  private mode: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select'
  private payload: Row | Row[] | null = null
  private one: 'single' | 'maybe' | null = null

  constructor(private table: string) {}

  select(columns = '*') {
    this.columns = columns
    return this
  }
  eq(column: string, value: unknown) {
    this.filters.push((r) => r[column] === value)
    return this
  }
  in(column: string, values: unknown[]) {
    this.filters.push((r) => values.includes(r[column]))
    return this
  }
  gt(column: string, value: unknown) {
    this.filters.push((r) => String(r[column] ?? '') > String(value))
    return this
  }
  is(column: string, value: unknown) {
    this.filters.push((r) => (r[column] ?? null) === value)
    return this
  }
  not(column: string, _op: 'is', value: unknown) {
    this.filters.push((r) => (r[column] ?? null) !== value)
    return this
  }
  order(column: string, options: { ascending?: boolean } = {}) {
    this.sort.push({ column, ascending: options.ascending ?? true })
    return this
  }
  range() {
    return this
  }
  limit() {
    return this
  }
  insert(rows: Row | Row[]) {
    this.mode = 'insert'
    this.payload = rows
    return this
  }
  private conflict: string[] | null = null
  /** Replaces the row with the same student (and class, or the `onConflict` columns), or adds it. */
  upsert(row: Row, options?: { onConflict?: string }) {
    this.mode = 'upsert'
    this.payload = row
    this.conflict = options?.onConflict?.split(',') ?? null
    return this
  }
  update(patch: Row) {
    this.mode = 'update'
    this.payload = patch
    return this
  }
  delete() {
    this.mode = 'delete'
    return this
  }
  single() {
    this.one = 'single'
    return this
  }
  maybeSingle() {
    this.one = 'maybe'
    return this
  }

  private run(): Result {
    const table = (db[this.table] ??= [])
    let rows: Row[]
    if (this.mode === 'insert') {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload!]
      // Column defaults the database fills in.
      const defaults: Row =
        this.table === 'classes'
          ? {
              teacher_id: me,
              join_code: 'KRL' + String(nextId).padStart(3, '7'),
              leaderboard_enabled: false,
            }
          : this.table === 'game_content'
            ? { teacher_id: me, subject: null, tags: [], archived_at: null }
            : this.table === 'teacher_questions'
              ? { teacher_id: me, grade_level: null, subject: null, tags: [], shared: false }
              : this.table === 'game_instances'
                ? { folder_id: null, archived_at: null, pinned: false, label: null, done_at: null }
                : this.table === 'student_folders'
                  ? { student_id: me }
                  : {}
      rows = list.map((r) => ({ id: newId(), created_at: NOW, ...defaults, ...r }))
      table.push(...rows)
    } else if (this.mode === 'upsert') {
      // student_game_marks: the database fills in who, and the rest of a new row.
      const row =
        this.table === 'student_game_marks'
          ? { student_id: me, ...(this.payload as Row) }
          : (this.payload as Row)
      const keys = this.conflict
      const same = keys
        ? table.find((r) => keys.every((k) => r[k] === row[k]))
        : table.find(
            (r) =>
              r.student_id === row.student_id && (r.class_id ?? null) === (row.class_id ?? null),
          )
      if (!same && this.table === 'student_game_marks') {
        Object.assign(row, { pinned: false, archived_at: null, folder_id: null, ...row })
      }
      rows = [same ? Object.assign(same, row) : row]
      if (!same) table.push(row)
    } else {
      rows = table.filter((r) => this.filters.every((f) => f(r)))
      // RLS: a student reads only their own plays; classes are the teacher's own or joined.
      // A game for a group is only visible to its students (and the teacher).
      if (this.table === 'game_instances' && role === 'student') {
        rows = rows.filter((r) => !r.student_ids || (r.student_ids as string[]).includes(me))
      }
      if (this.table === 'play_sessions' && role === 'student') {
        rows = rows.filter((r) => r.student_id === me)
      }
      if (
        this.table === 'student_avatars' ||
        this.table === 'student_folders' ||
        this.table === 'student_game_marks' ||
        this.table === 'reef_starter_claims' ||
        this.table === 'reef_last_seen'
      )
        rows = rows.filter((r) => r.student_id === me)
      if (this.table === 'class_members' && role === 'student') {
        rows = rows.filter((r) => r.student_id === me)
      }
      if (this.table === 'teacher_invites') rows = rows.filter((r) => r.created_by === me)
      if (this.table === 'classes') {
        rows = rows.filter(
          (r) =>
            r.teacher_id === me ||
            db.class_members.some((m) => m.class_id === r.id && m.student_id === me),
        )
      }
      if (this.mode === 'update') {
        rows.forEach((r) => Object.assign(r, this.payload))
        // Like guard_profile_name(): a student choosing a new name clears the teacher's flag.
        if (this.table === 'profiles' && 'display_name' in (this.payload as Row)) {
          rows.forEach((r) => Object.assign(r, { name_flagged: false }))
        }
      }
      if (this.mode === 'delete') {
        db[this.table] = table.filter((r) => !rows.includes(r))
        // Like the foreign key: a deleted folder's games stay, in no folder.
        if (this.table === 'game_folders') {
          for (const g of db.game_instances)
            if (rows.some((f) => f.id === g.folder_id)) g.folder_id = null
        }
        if (this.table === 'student_folders') {
          for (const m of db.student_game_marks)
            if (rows.some((f) => f.id === m.folder_id)) m.folder_id = null
        }
        // Like the foreign keys: a deleted game's plays (and their answers) go with it.
        if (this.table === 'game_instances') {
          const gone = new Set(
            db.play_sessions
              .filter((s) => rows.some((g) => g.id === s.game_instance_id))
              .map((s) => s.id),
          )
          db.play_sessions = db.play_sessions.filter((s) => !gone.has(s.id))
          db.play_answers = db.play_answers.filter((a) => !gone.has(a.session_id))
        }
      }
    }
    for (const { column, ascending } of [...this.sort].reverse()) {
      rows = [...rows].sort((a, b) => {
        const x = String(a[column] ?? '')
        const y = String(b[column] ?? '')
        return (x < y ? -1 : x > y ? 1 : 0) * (ascending ? 1 : -1)
      })
    }
    const embeds = [...this.columns.matchAll(/(\w+)\(([^)]*)\)/g)].map((m) => m[1])
    const shaped = rows.map((r) => {
      const out: Row = { ...r }
      for (const rel of embeds) {
        out[rel] = (db[rel] ?? []).find((x) => x.id === r[EMBEDS[rel]]) ?? null
      }
      return out
    })
    if (this.one) {
      if (shaped.length === 0 && this.one === 'single') {
        return { data: null, error: { message: 'No rows' } }
      }
      return { data: shaped[0] ?? null, error: null }
    }
    return { data: shaped, error: null }
  }

  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    const result = this.run()
    if (this.mode !== 'select') demoChanged()
    return Promise.resolve(result).then(onFulfilled, onRejected)
  }
}

/** An RPC result that can also be read with .single() / .maybeSingle(). */
function reply(data: unknown) {
  const done = Promise.resolve({ data, error: null })
  const first = Promise.resolve({
    data: Array.isArray(data) ? (data[0] ?? null) : data,
    error: null,
  })
  return { then: done.then.bind(done), single: () => first, maybeSingle: () => first }
}

/** Postgres refuses a fraction for an integer argument (e.g. a reef spot's at_x/at_y). */
function notInteger(...values: unknown[]) {
  const bad = values.find((v) => v != null && !Number.isInteger(v))
  return bad === undefined ? null : fail(`invalid input syntax for type integer: "${String(bad)}"`)
}

function fail(message: string) {
  const done = Promise.resolve({ data: null, error: { message } })
  return { then: done.then.bind(done), single: () => done, maybeSingle: () => done }
}

const nameOf = (id: unknown) => String(db.profiles.find((p) => p.id === id)?.display_name ?? '')
const classNameOf = (id: unknown) => String(db.classes.find((c) => c.id === id)?.name ?? '')
const emailOf = (p: Row | undefined) =>
  p
    ? `${String(p.display_name)
        .toLowerCase()
        .replace(/[^a-z]+/g, '.')}@e2e.test`
    : ''
const matches = (search: unknown, ...fields: unknown[]) =>
  fields.some((f) =>
    String(f)
      .toLowerCase()
      .includes(String(search ?? '').toLowerCase()),
  )

function patch(table: string, id: unknown, changes: Row) {
  Object.assign(db[table].find((r) => r.id === id) ?? {}, changes)
  return null
}

/** Runs an admin RPC: refused for anyone else, and (with an action) written to the log. */
function admin(action: string | null, detail: string, run: () => unknown, person?: unknown) {
  if (me !== ADMIN) return fail('Only admins can do that.')
  const result = run()
  if (action) {
    db.admin_log.push({
      id: nextId++,
      admin: 'Ada Admin',
      action,
      detail,
      person: person ? nameOf(person) : null,
      at: new Date().toISOString(),
    })
  }
  return reply(result)
}

/** The questions in a saved question set. */
function questionsOf(contentId: string): Question[] {
  const content = db.game_content.find((c) => c.id === contentId)
  return (content?.question_set as { questions: Question[] } | undefined)?.questions ?? []
}

function sessionRow(id: unknown) {
  return db.play_sessions.find((s) => s.id === id)
}

/**
 * Like submit_answer() and finish_play(): the play must exist, be the student's, and be in a
 * class they're still in. Null when it is.
 */
function playGone(id: unknown) {
  const play = sessionRow(id)
  const game = db.game_instances.find((g) => g.id === play?.game_instance_id)
  const member = db.class_members.some((m) => m.class_id === game?.class_id && m.student_id === me)
  return play && play.student_id === me && member ? null : fail('Play session not found.')
}

// Worksheet drafts this visit, for worksheet_draft_allowance (one draft at a time is the app's job).
let draftsUsed = 0
const win = () => window as unknown as Record<string, unknown>
// Tests change the data through this mid-play, e.g. a teacher deleting the game being played.
win().__mockDb = db

const rpcs: Record<string, (args: Row) => ReturnType<typeof reply>> = {
  // window.__draftAllowance (set by a test) replaces the answer, e.g. to show a limit.
  worksheet_draft_allowance: () =>
    reply(
      win().__draftAllowance ?? {
        allowed: draftsUsed < 8,
        reason: draftsUsed < 8 ? null : 'hour',
        retryAfter: draftsUsed < 8 ? 0 : 1800,
        leftToday: 20 - draftsUsed,
        dailyLimit: 20,
        leftThisHour: Math.max(8 - draftsUsed, 0),
        hourlyLimit: 8,
      },
    ),
  get_game_for_play: ({ game_id }) => {
    const game = db.game_instances.find((g) => g.id === game_id)
    const content = db.game_content.find((c) => c.id === game?.content_id)
    if (!game || !content) return reply([])
    const set = content.question_set as { questions: Question[] }
    // Like the server: an allow-list, so no answer key of any type reaches the student.
    const member = db.class_members.find((m) => m.class_id === game.class_id && m.student_id === me)
    if (!member) return reply([])
    return reply([
      {
        ...game,
        read_aloud: Boolean(member?.read_aloud),
        question_set: {
          ...set,
          // Put-in-order and matching are shuffled on the server; reversed here so tests know the order.
          questions: set.questions.map((q) => ({
            id: q.id,
            ...(q.type && { type: q.type }),
            prompt: q.prompt,
            ...(q.image && { image: q.image, imageAlt: q.imageAlt }),
            ...(q.type === 'match' && { lefts: q.pairs.map((p) => p.left) }),
            choices:
              q.type === 'order'
                ? [...q.items].reverse()
                : q.type === 'match'
                  ? q.pairs.map((p) => p.right).reverse()
                  : 'choices' in q
                    ? q.choices
                    : [],
          })),
        },
      },
    ])
  },
  start_play: ({ game_id, only_ids }) => {
    // Like the server: a student's view is read-only for an admin.
    if (viewing) return fail('cannot execute INSERT in a read-only transaction')
    // Like the server: a whole play of a closed game is refused (practice rounds aren't).
    const playing = db.game_instances.find((g) => g.id === game_id)
    if (!only_ids && playing?.archived_at) return fail('Your teacher has put this game away.')
    const closes = playing?.closes_at as string | undefined
    if (!only_ids && closes && Date.now() >= new Date(closes).getTime()) {
      return fail('This game is closed.')
    }
    const id = newId()
    const contentId = db.game_instances.find((g) => g.id === game_id)?.content_id ?? CONTENT
    const questions = (only_ids as string[] | undefined)?.length ?? questionsOf(contentId).length
    db.play_sessions.push({
      id,
      game_instance_id: game_id,
      student_id: me,
      content_id: contentId,
      total: questions,
      score: null,
      points: null,
      stars: null,
      practice_ids: only_ids ?? null,
      started_at: NOW,
      completed_at: null,
    })
    return reply(id)
  },
  submit_answer: ({
    session_id,
    question_id,
    chosen_index,
    round_number,
    answer_text,
    chosen_indexes,
    answer_list,
    elapsed_ms,
  }) => {
    // Like supabase-js when the device is offline: the request never reaches the server.
    if (!navigator.onLine) return fail('TypeError: Failed to fetch')
    const gone = playGone(session_id)
    if (gone) return gone
    const previous = db.play_answers.find(
      (a) =>
        a.session_id === session_id &&
        a.question_id === question_id &&
        a.round === (round_number ?? 0),
    )
    const content = sessionRow(session_id)?.content_id as string
    const question = questionsOf(content).find((q) => q.id === question_id)
    if (!question) return fail('That question is not in this game.')
    // Grades like submit_answer() on the server, through the client mirror.
    const right = gradeAnswer(question, {
      questionId: String(question_id),
      choiceIndex: chosen_index as number | undefined,
      text: answer_text as string | undefined,
      choiceIndexes: chosen_indexes as number[] | undefined,
      list: answer_list as string[] | undefined,
    })
    // Every fifth answer in a play is a Big question, worth double (submit_answer()).
    const big = (db.play_answers.filter((a) => a.session_id === session_id).length + 1) % 5 === 0
    const row = previous ?? {
      session_id,
      question_id,
      round: round_number ?? 0,
      chosen_index: chosen_index ?? null,
      answer_text: answer_text ?? null,
      chosen_indexes: chosen_indexes ?? null,
      answer_list: answer_list ?? null,
      is_correct: right,
      points: right ? (big ? 2000 : 1000) : 0,
      big,
      shielded: false,
      answered_at: new Date().toISOString(),
      elapsed_ms: (elapsed_ms as number | undefined) ?? null,
      speed_points: 0,
      streak_points: 0,
    }
    if (!previous) db.play_answers.push(row)
    const reveal = revealFor(question)
    return reply({
      is_correct: row.is_correct,
      correct_index: reveal.correctIndex,
      correct_indexes: reveal.correctIndexes,
      correct_text: reveal.correctText,
      explanation: row.is_correct ? null : (question.explanation ?? null),
      recorded_index: row.chosen_index,
      points: row.points,
      big: row.big,
      shield: false,
      shielded: false,
    })
  },
  finish_play: ({ session_id }) => {
    const gone = playGone(session_id)
    if (gone) return gone
    const play = sessionRow(session_id)!
    if (play.completed_at) return reply(play)
    const answers = db.play_answers.filter((a) => a.session_id === session_id)
    const right = answers.filter((a) => a.is_correct)
    play.score = right.length
    play.total = Math.max(Number(play.total), answers.length)
    play.points = right.length * 1000
    play.completed_at = new Date().toISOString()
    if (!play.practice_ids) {
      play.stars = playStars({
        correct: right.length,
        questions: questionsOf(String(play.content_id)).length,
        endless: false,
      })
    }
    return reply(play)
  },
  play_rewards: ({ session_id }) => {
    const play = sessionRow(session_id)!
    if (play.rewards === undefined) {
      const earlier = db.play_sessions.filter(
        (s) =>
          s !== play &&
          s.student_id === play.student_id &&
          s.game_instance_id === play.game_instance_id &&
          s.completed_at &&
          !s.practice_ids,
      )
      const ids = (sessions: Row[]) =>
        db.play_answers
          .filter((a) => a.is_correct && sessions.some((s) => s.id === a.session_id))
          .map((a) => String(a.question_id))
      const previousBestStars = Math.max(0, ...earlier.map((s) => Number(s.stars ?? 0)))
      const awarded = playCoins({
        rightIds: ids([play]),
        alreadyRightIds: ids(earlier),
        stars: Number(play.stars ?? 0),
        previousBestStars,
      }).coins
      coins += awarded
      play.rewards = {
        stars: play.stars,
        coins_awarded: awarded,
        previous_best_stars: previousBestStars,
      }
    }
    return reply([play.rewards])
  },
  my_coin_balance: () => reply(coins),
  buy_cosmetic: ({ item_id }) => {
    const item = COSMETICS.find((c) => c.id === item_id)
    if (!item) return fail('No such item.')
    if (db.student_cosmetics.some((r) => r.item_id === item_id))
      return fail('You already have that.')
    if (coins < item.price) return fail('Not enough coins.')
    coins -= item.price
    db.student_cosmetics.push({ student_id: me, item_id, bought_at: NOW })
    return reply(coins)
  },
  equip_cosmetic: ({ slot, item_id }) => {
    db.student_equipped = db.student_equipped.filter((r) => r.slot !== slot)
    if (item_id) db.student_equipped.push({ student_id: me, slot, item_id })
    return reply(null)
  },
  // Like the server: a teacher needs an open invite code (used up when taken); a wrong one returns
  // no profile. Demo and tests only: TEACHER123 always works (the real database has no such code).
  set_my_role: ({ new_role, invite_code }) => {
    const profile = db.profiles.find((p) => p.id === me)!
    if (profile.role) return fail('Your role is already set.')
    if (new_role === 'teacher') {
      const code = String(invite_code ?? '')
        .trim()
        .toUpperCase()
      const invite = (db.teacher_invites ??= []).find(
        (i) => i.code === code && !i.used_by && String(i.expires_at) > new Date().toISOString(),
      )
      if (!invite && code !== DEMO_INVITE) return reply(null)
      if (invite) Object.assign(invite, { used_by: me, used_at: NOW })
    }
    profile.role = new_role
    return reply(profile)
  },
  create_teacher_invite: () => {
    // Like is_teacher(): the account's role, which a new account may have just chosen.
    if (db.profiles.find((p) => p.id === me)?.role !== 'teacher')
      return fail('Only teachers can invite teachers.')
    const code = 'INV' + String(nextId++).padStart(5, '7')
    const expires = new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString()
    db.teacher_invites ??= []
    db.teacher_invites.push({
      id: newId(),
      code,
      created_by: me,
      expires_at: expires,
      used_by: null,
    })
    return reply(code)
  },
  join_class: ({ code }) => {
    const found = db.classes.find((c) => c.join_code === String(code).trim().toUpperCase())
    // Like the server: a wrong code returns no class, and the app says so.
    if (!found) return reply(null)
    const member = db.class_members.some((m) => m.class_id === found.id && m.student_id === me)
    if (found.join_locked && !member)
      return fail("This class isn't taking new students right now. Ask your teacher.")
    if (!member) {
      db.class_members.push({ class_id: found.id, student_id: me, joined_at: NOW, ...NO_SUPPORTS })
    }
    return reply(found)
  },
  game_goal_status: () => reply([]),
  // Like class_goal_progress(): when each student's first scored play that met the game's goal
  // finished (the client's goalMet() is the same rule as the server's play_meets_goal()).
  class_goal_progress: ({ class_id }) => {
    const rows: Row[] = []
    for (const game of db.game_instances.filter((g) => g.class_id === class_id)) {
      const content = db.game_content.find((c) => c.id === game.content_id)
      const questions = (content?.question_set as { questions: unknown[] } | undefined)?.questions
        .length
      const met = new Map<string, string>()
      for (const play of db.play_sessions) {
        if (play.game_instance_id !== game.id || !play.completed_at || play.practice_ids) continue
        const answered = db.play_answers.filter((a) => a.session_id === play.id).length
        const ok = goalMet(
          {
            percent: (game.goal_percent as number | null) ?? null,
            finishPercent: Number(game.goal_finish_percent ?? 50),
          },
          { correct: Number(play.score), answered, questions: questions ?? 0 },
        )
        const student = String(play.student_id)
        const at = String(play.completed_at)
        if (ok && (!met.has(student) || at < met.get(student)!)) met.set(student, at)
      }
      for (const [student_id, met_at] of met) rows.push({ game_id: game.id, student_id, met_at })
    }
    return reply(rows)
  },
  // Like study_cards(): the questions this student has answered in the game, with their right
  // answers, when the game shows answers.
  study_cards: ({ game_id }) => {
    const game = db.game_instances.find((g) => g.id === game_id)
    if (!game || !game.reveal_answers) return reply([])
    const mine = new Set(
      db.play_sessions
        .filter((s) => s.student_id === me && s.game_instance_id === game_id)
        .map((s) => s.id),
    )
    const answered = new Set(
      db.play_answers.filter((a) => mine.has(a.session_id)).map((a) => a.question_id),
    )
    return reply(
      questionsOf(String(game.content_id))
        .filter((q) => answered.has(q.id))
        .map((q) => ({ question_id: q.id, prompt: q.prompt, answer: correctAnswerText(q) })),
    )
  },
  // Like class_reef(): each member's best stars per class game, over the member count; the
  // stored count only ever goes up.
  class_reef: ({ target_class }) => {
    const klass = db.classes.find((c) => c.id === target_class)
    if (!klass) return reply([])
    const members = db.class_members.filter((m) => m.class_id === target_class)
    const games = db.game_instances.filter((g) => g.class_id === target_class)
    let stars = 0
    for (const m of members) {
      for (const g of games) {
        const plays = db.play_sessions.filter(
          (p) =>
            p.student_id === m.student_id &&
            p.game_instance_id === g.id &&
            !p.practice_ids &&
            p.stars !== null,
        )
        stars += Math.max(0, ...plays.map((p) => Number(p.stars)))
      }
    }
    const average = Math.round((stars / Math.max(members.length, 1)) * 100) / 100
    klass.reef_unlocked = Math.max(Number(klass.reef_unlocked), reefItemsFor(average))
    // Everyone in the mock joined recently, so every member counts as active.
    return reply([{ unlocked: klass.reef_unlocked, average, active: members.length }])
  },
  class_leaderboard: () => reply([]),
  // Like refresh_join_code(): a new code for the teacher's class.
  refresh_join_code: ({ target_class }) => {
    const klass = db.classes.find((c) => c.id === target_class && c.teacher_id === me)
    if (!klass) return fail("Only the class's teacher can change its code.")
    klass.join_code = `KRL${String(nextId++).padStart(3, '9')}`
    return reply(klass.join_code)
  },
  start_question: () => reply(null),
  // Like label_question_set() (teacher_bank): the current version's subject and tags.
  label_question_set: ({ content_id, new_subject, new_tags }) => {
    const set = db.game_content.find(
      (c) => c.id === content_id && c.teacher_id === me && !c.archived_at,
    )
    if (!set) return fail('Question set not found.')
    Object.assign(set, { subject: new_subject, tags: new_tags ?? [] })
    return reply(null)
  },
  // Like save_question_set(): edits in place until someone has played it, then saves a new
  // version, moves the games onto it and archives the old one (earlier results keep theirs).
  save_question_set: ({ content_id, new_title, new_question_set }) => {
    const existing = db.game_content.find((c) => c.id === content_id && c.teacher_id === me)
    if (!existing) return fail('Question set not found.')
    if (existing.archived_at) {
      return fail('These questions were changed somewhere else. Reload and try again.')
    }
    if (!db.play_sessions.some((s) => s.content_id === existing.id)) {
      Object.assign(existing, { title: new_title, question_set: new_question_set })
      return reply(existing.id)
    }
    const id = `c${nextId++}`
    db.game_content.push({
      ...existing,
      id,
      title: new_title,
      question_set: new_question_set,
      created_at: new Date().toISOString(),
    })
    db.game_instances
      .filter((g) => g.content_id === existing.id)
      .forEach((g) => (g.content_id = id))
    existing.archived_at = new Date().toISOString()
    return reply(id)
  },
  // Like rename_student() / flag_student_name() / delete_student_data() (student_privacy).
  rename_student: ({ student, new_name }) => {
    const p = db.profiles.find((p) => p.id === student)
    if (role !== 'teacher' || !p) return fail("Only this student's teacher can change their name.")
    Object.assign(p, { display_name: new_name, name_locked: true, name_flagged: false })
    return reply(null)
  },
  flag_student_name: ({ student, flagged }) => {
    const p = db.profiles.find((p) => p.id === student)
    if (role !== 'teacher' || !p) return fail("Only this student's teacher can flag their name.")
    Object.assign(p, { name_flagged: flagged, name_locked: p.name_locked === true && !flagged })
    return reply(null)
  },
  delete_student_data: ({ target_class, student }) => {
    if (role !== 'teacher') return fail("Only the class's teacher can delete a student's data.")
    const games = db.game_instances.filter((g) => g.class_id === target_class).map((g) => g.id)
    db.play_sessions = db.play_sessions.filter(
      (s) => !(s.student_id === student && games.includes(s.game_instance_id)),
    )
    db.class_members = db.class_members.filter(
      (m) => !(m.class_id === target_class && m.student_id === student),
    )
    return reply(!db.class_members.some((m) => m.student_id === student))
  },
  delete_my_account: () => reply(null),
  // Like mark_tour_seen(): the walkthrough never opens by itself again for this account.
  mark_tour_seen: ({ tour }) => {
    const p = db.profiles.find((p) => p.id === me)
    if (p) p.tours_seen = [...new Set([...((p.tours_seen as string[]) ?? []), String(tour)])]
    return reply(null)
  },
  my_class_teachers: () =>
    reply(
      db.class_members
        .filter((m) => m.student_id === me)
        .map((m) => ({
          class_id: m.class_id,
          teacher_name: nameOf(db.classes.find((c) => c.id === m.class_id)?.teacher_id),
        })),
    ),
  // ---- Admins (the admin migration): the same refusals and the same log. ----
  is_admin: () => reply(me === ADMIN),
  who_am_i: () => reply(me),
  admin_start_view: ({ person }) => admin('viewed as', '', () => null, person),
  admin_overview: () =>
    admin(null, '', () => ({
      teachers: db.profiles.filter((p) => p.role === 'teacher').length,
      students: db.profiles.filter((p) => p.role === 'student').length,
      noRole: db.profiles.filter((p) => !p.role).length,
      newPeople: 2,
      classes: db.classes.length,
      games: db.game_instances.length,
      plays: db.play_sessions.length,
      playsThisWeek: db.play_sessions.length,
      errorsThisWeek: 0,
      draftsToday: draftsUsed,
      log: [...db.admin_log].reverse(),
    })),
  admin_people: ({ search, only_role }) =>
    admin(null, '', () => {
      const found = db.profiles.filter(
        (p) =>
          matches(search, p.display_name, emailOf(p)) &&
          (!only_role || (only_role === 'none' ? !p.role : p.role === only_role)),
      )
      return found.map((p) => ({
        id: p.id,
        display_name: p.display_name,
        email: emailOf(p),
        role: p.role,
        is_admin: p.id === ADMIN,
        created_at: p.created_at,
        last_sign_in_at: NOW,
        classes: db.classes
          .filter(
            (c) =>
              c.teacher_id === p.id ||
              db.class_members.some((m) => m.class_id === c.id && m.student_id === p.id),
          )
          .map((c) => ({ id: c.id, name: c.name, teaches: c.teacher_id === p.id })),
        plays: db.play_sessions.filter((s) => s.student_id === p.id).length,
        total: found.length,
      }))
    }),
  admin_classes: ({ search }) =>
    admin(null, '', () => {
      const found = db.classes.filter((c) =>
        matches(search, c.name, c.join_code, nameOf(c.teacher_id)),
      )
      return found.map((c) => ({
        ...c,
        teacher_name: nameOf(c.teacher_id),
        teacher_email: emailOf(db.profiles.find((p) => p.id === c.teacher_id)),
        students: db.class_members.filter((m) => m.class_id === c.id).length,
        games: db.game_instances.filter((g) => g.class_id === c.id).length,
        plays_this_week: 0,
        total: found.length,
      }))
    }),
  admin_class_students: ({ target_class }) =>
    admin(null, '', () =>
      db.class_members
        .filter((m) => m.class_id === target_class)
        .map((m) => db.profiles.find((p) => p.id === m.student_id)!)
        .map((p) => ({
          id: p.id,
          display_name: p.display_name,
          email: emailOf(p),
          plays: db.play_sessions.filter((s) => s.student_id === p.id).length,
        })),
    ),
  admin_set_role: ({ person, new_role }) =>
    admin(
      'changed role',
      `to ${String(new_role)}`,
      () => patch('profiles', person, { role: new_role }),
      person,
    ),
  admin_rename_person: ({ person, new_name }) =>
    admin(
      'renamed',
      '',
      () => patch('profiles', person, { display_name: new_name, name_locked: true }),
      person,
    ),
  admin_delete_person: ({ person }) =>
    admin('deleted account', nameOf(person), () => {
      db.profiles = db.profiles.filter((p) => p.id !== person)
      db.classes = db.classes.filter((c) => c.teacher_id !== person)
      db.class_members = db.class_members.filter((m) => m.student_id !== person)
      return null
    }),
  admin_update_class: ({ target_class, new_name, new_grade, new_teacher }) =>
    admin('changed class', String(new_name), () =>
      patch('classes', target_class, {
        name: new_name,
        grade_level: new_grade,
        teacher_id: new_teacher,
      }),
    ),
  admin_delete_class: ({ target_class }) =>
    admin('deleted class', classNameOf(target_class), () => {
      db.classes = db.classes.filter((c) => c.id !== target_class)
      db.class_members = db.class_members.filter((m) => m.class_id !== target_class)
      return null
    }),
  admin_add_student: ({ target_class, student }) =>
    admin(
      'added to class',
      classNameOf(target_class),
      () => {
        if (!db.class_members.some((m) => m.class_id === target_class && m.student_id === student))
          db.class_members.push({
            class_id: target_class,
            student_id: student,
            joined_at: NOW,
            ...NO_SUPPORTS,
          })
        return null
      },
      student,
    ),
  admin_remove_student: ({ target_class, student }) =>
    admin(
      'removed from class',
      classNameOf(target_class),
      () => {
        db.class_members = db.class_members.filter(
          (m) => !(m.class_id === target_class && m.student_id === student),
        )
        return null
      },
      student,
    ),
  // Like set_student_supports(): the teacher's accommodations for one student.
  set_student_supports: ({ target_class, target_student, extra, aloud, fewer }) => {
    if (role !== 'teacher') return fail("Only the class's teacher can change a student's supports.")
    const member = db.class_members.find(
      (m) => m.class_id === target_class && m.student_id === target_student,
    )
    if (!member) return fail("That student isn't in this class.")
    Object.assign(member, { extra_time: extra, read_aloud: aloud, fewer_choices: fewer })
    return reply(null)
  },
  // The reef shop: same rules as buy_reef_item() and friends (limits, unlocks, costs, refunds).
  class_reef_items: ({ target_class }) =>
    reply(
      db.reef_items
        .filter((r) => r.class_id === target_class)
        .map((r) => ({
          id: r.id,
          item_id: r.item_id,
          x: r.x,
          y: r.y,
          level: r.level,
          added_by: (() => {
            const owner = db.profiles.find((p) => p.id === r.owner_id)
            return owner
              ? classmateName(String(owner.display_name), owner.name_flagged === true)
              : null
          })(),
          mine: r.owner_id === me,
          spent: r.spent,
          plot_id: r.plot_id ?? null,
          changed_at: r.changed_at ?? NOW,
          cheers: db.reef_cheers.filter((c) => c.reef_item_id === r.id).length,
          cheered_today: db.reef_cheers.some((c) => c.reef_item_id === r.id && c.student_id === me),
        })),
    ),
  // Like cheer_reef_item(): a classmate's item, once a day (the mock has only today).
  cheer_reef_item: ({ reef_item }) => {
    const item = db.reef_items.find((r) => r.id === reef_item)
    if (!item) return fail("That isn't on your class's reef.")
    if (item.owner_id === me) return fail("You can't cheer your own. Cheer a classmate's!")
    if (!db.reef_cheers.some((c) => c.reef_item_id === reef_item && c.student_id === me))
      db.reef_cheers.push({ reef_item_id: reef_item, student_id: me })
    return reply(db.reef_cheers.filter((c) => c.reef_item_id === reef_item).length)
  },
  // Like todays_review(): the student's due questions, with their game's title.
  todays_review: () =>
    reply(
      db.review_items
        .filter((r) => r.student_id === me && r.due)
        .map((r) => ({
          game_id: r.game_id,
          game_title: db.game_instances.find((g) => g.id === r.game_id)?.title ?? '',
          question_id: r.question_id,
          step: 0,
        })),
    ),
  // Like finish_review(): due questions answered right move on and pay 5 coins each.
  finish_review: ({ session_id }) => {
    const answers = db.play_answers.filter((a) => a.session_id === session_id)
    let paid = 0
    for (const item of db.review_items.filter((r) => r.student_id === me && r.due)) {
      const answer = answers.find((a) => a.question_id === item.question_id)
      if (!answer) continue
      item.due = false
      if (answer.is_correct) paid += 5
    }
    coins += paid
    return reply(paid)
  },
  class_avatars: ({ target_class }) =>
    reply(
      db.student_avatars
        .filter((a) =>
          db.class_members.some(
            (m) => m.class_id === target_class && m.student_id === a.student_id,
          ),
        )
        .map((a) => ({
          ...a,
          display_name: (() => {
            const p = db.profiles.find((p) => p.id === a.student_id)
            return classmateName(String(p?.display_name ?? ''), p?.name_flagged === true)
          })(),
        })),
    ),
  buy_reef_item: ({ target_class, item_id, at_x, at_y, on_plot }) => {
    const fraction = notInteger(at_x, at_y)
    if (fraction) return fraction
    const item = reefCatalogItem(String(item_id))
    const klass = db.classes.find((c) => c.id === target_class)
    if (!item || !klass) return fail('No such item.')
    if (klass.reef_paused) return fail('Your teacher has paused the reef for now.')
    if (item.unlock > Number(klass.reef_unlocked))
      return fail("The class hasn't unlocked that yet.")
    const water = item.kind === 'water'
    const placed = db.reef_items.filter((r) => r.class_id === target_class && r.x !== null)
    let spot = { x: at_x, y: at_y }
    if (!water) {
      if (item.size) {
        const plot = PLOTS.find((p) => p.id === on_plot)
        if (!plot) return fail('Choose a plot for that building.')
        if (plot.size !== item.size) return fail('That building is the wrong size for that plot.')
        if (placed.some((r) => r.plot_id === plot.id)) return fail('That spot is taken.')
        spot = { x: plot.x, y: plot.y }
      } else if (at_x == null || at_y == null) return fail('Choose a spot on the reef.')
      if (placed.filter((r) => r.owner_id === me).length >= REEF_PER_STUDENT)
        return fail(
          `You've added ${REEF_PER_STUDENT} things to this reef already. Upgrade one instead!`,
        )
      const enrolled = db.class_members.filter((m) => m.class_id === target_class).length
      if (placed.length >= classCap(enrolled))
        return fail('This reef is full. Upgrade something instead!')
    }
    if (coins < item.price) return fail('Not enough coins.')
    coins -= item.price
    db.reef_items.push({
      id: `e0000000-0000-0000-0000-${String(db.reef_items.length + 1).padStart(12, '0')}`,
      class_id: target_class,
      item_id: item.id,
      x: water ? null : spot.x,
      y: water ? null : spot.y,
      level: 1,
      plot_id: on_plot ?? null,
      changed_at: NOW,
      owner_id: me,
      spent: item.price,
    })
    return reply(coins)
  },
  // Like claim_reef_starter(): one free small building per student per class.
  claim_reef_starter: ({ target_class, item_id, on_plot }) => {
    if (!STARTER_ITEMS.includes(String(item_id) as never))
      return fail("That isn't one of the starter buildings.")
    if (db.reef_starter_claims.some((r) => r.student_id === me && r.class_id === target_class))
      return fail("You've already had your free starter on this reef.")
    const plot = PLOTS.find((p) => p.id === on_plot)
    if (!plot) return fail('Choose a plot for it.')
    if (plot.size !== reefCatalogItem(String(item_id))?.size)
      return fail('That plot is the wrong size.')
    if (db.reef_items.some((r) => r.class_id === target_class && r.plot_id === plot.id))
      return fail('That spot is taken.')
    db.reef_items.push({
      id: `e0000000-0000-0000-0000-${String(db.reef_items.length + 1).padStart(12, '0')}`,
      class_id: target_class,
      item_id,
      x: plot.x,
      y: plot.y,
      level: 1,
      plot_id: plot.id,
      changed_at: NOW,
      owner_id: me,
      spent: 0,
    })
    db.reef_starter_claims.push({ student_id: me, class_id: target_class })
    return reply(null)
  },
  upgrade_reef_item: ({ reef_item }) => {
    const row = db.reef_items.find((r) => r.id === reef_item)
    const item = row && reefCatalogItem(String(row.item_id))
    if (!row || !item) return fail("That isn't on the reef any more.")
    if (Number(row.level) >= 3) return fail("That's as big as it gets!")
    const cost = item.price * Number(row.level)
    if (coins < cost) return fail('Not enough coins.')
    coins -= cost
    row.level = Number(row.level) + 1
    row.spent = Number(row.spent) + cost
    return reply(coins)
  },
  move_reef_item: ({ reef_item, at_x, at_y, on_plot }) => {
    const fraction = notInteger(at_x, at_y)
    if (fraction) return fraction
    const row = db.reef_items.find((r) => r.id === reef_item && r.owner_id === me)
    if (!row) return fail('Only the student who added it can move it.')
    const klass = db.classes.find((c) => c.id === row.class_id)
    if (klass?.reef_paused) return fail('Your teacher has paused the reef for now.')
    const plot = PLOTS.find((p) => p.id === on_plot)
    if (plot && db.reef_items.some((r) => r.plot_id === plot.id && r.id !== row.id))
      return fail('That spot is taken.')
    row.x = plot ? plot.x : at_x
    row.y = plot ? plot.y : at_y
    row.plot_id = plot?.id ?? null
    return reply(null)
  },
  remove_reef_item: ({ reef_item }) => {
    if (role !== 'teacher') return fail("Only the class's teacher can remove reef items.")
    db.reef_items = db.reef_items.filter((r) => r.id !== reef_item)
    return reply(null)
  },
}

// A 1x1 teal PNG, so pictures render without a network.
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

const session = {
  access_token: 'e2e',
  token_type: 'bearer',
  expires_in: 3600,
  refresh_token: 'e2e',
  user: { id: me, email: `${role}@e2e.test` },
}

// ---- ?demo: one shared class for every tab and both roles --------------------------------------
// The demo keeps its data in localStorage, so a play finished in the student tab shows up in the
// teacher tab (it reloads with the new data when you switch to it), and a teacher/student switch in
// one tab keeps everything. "Reset demo" (the demo bar) starts over from the seeded class.
const DEMO_STATE = 'koral-demo-state'
const READ_ONLY_RPCS = new Set([
  'get_game_for_play',
  'play_rewards',
  'my_coin_balance',
  'game_goal_status',
  'class_goal_progress',
  'study_cards',
  'class_reef',
  'class_leaderboard',
  'class_reef_items',
  'todays_review',
  'class_avatars',
  'worksheet_draft_allowance',
  'my_class_teachers',
  'is_admin',
  'who_am_i',
  'admin_overview',
  'admin_people',
  'admin_classes',
  'admin_class_students',
])
type DemoState = { version: number; db: typeof db; coins: number; nextId: number }
/** The version of the shared data this tab has; another tab saving changes it. */
let demoVersion = 0
let demoSave: ReturnType<typeof setTimeout> | null = null

function readDemo(): DemoState | null {
  try {
    return JSON.parse(localStorage.getItem(DEMO_STATE) ?? 'null') as DemoState | null
  } catch {
    return null
  }
}

function saveDemo() {
  if (demoSave) clearTimeout(demoSave)
  demoSave = null
  demoVersion = Date.now()
  try {
    localStorage.setItem(DEMO_STATE, JSON.stringify({ version: demoVersion, db, coins, nextId }))
  } catch {
    // Storage full or blocked: this tab still works, it just doesn't share.
  }
}

/** A write happened: save it shortly (batched), so the other tabs can pick it up. */
function demoChanged() {
  if (demoAs === null) return
  if (demoSave) clearTimeout(demoSave)
  demoSave = setTimeout(saveDemo, 150)
}

function switchDemo(next: 'teacher' | 'student') {
  if (demoSave) saveDemo()
  sessionStorage.setItem(DEMO_ROLE, next)
  location.assign('/')
}

function resetDemo() {
  if (!window.confirm('Start the demo over? Everything done in it so far is cleared.')) return
  if (demoSave) clearTimeout(demoSave)
  demoSave = null
  localStorage.removeItem(DEMO_STATE)
  location.assign('/')
}

/** A small bar in the corner: who you are, a one-click role switch, and a reset. */
function showDemoBar() {
  const bar = document.createElement('div')
  bar.setAttribute('role', 'region')
  bar.setAttribute('aria-label', 'Demo controls')
  bar.style.cssText =
    'position:fixed;right:12px;bottom:12px;z-index:2147483647;display:flex;gap:6px;align-items:center;' +
    'padding:6px 8px;border-radius:999px;background:#062c55;color:#fff;font:600 13px system-ui,sans-serif;' +
    'box-shadow:0 4px 14px rgba(0,0,0,.25);opacity:.92'
  const label = document.createElement('span')
  label.textContent = `Demo · ${role === 'teacher' ? 'Teacher' : 'Student'}`
  label.style.padding = '0 4px'
  const button = (text: string, onClick: () => void) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    b.style.cssText =
      'border:0;border-radius:999px;padding:5px 10px;cursor:pointer;font:inherit;background:#1fb5c9;color:#062c55'
    b.addEventListener('click', onClick)
    return b
  }
  const other = role === 'teacher' ? 'student' : 'teacher'
  bar.append(
    label,
    button(`Switch to ${other}`, () => switchDemo(other)),
    button('Reset demo', resetDemo),
  )
  const mount = () => document.body.append(bar)
  if (document.body) mount()
  else addEventListener('DOMContentLoaded', mount)
}

if (demoAs !== null) {
  const saved = readDemo()
  if (saved) {
    for (const table of Object.keys(db)) delete db[table]
    Object.assign(db, saved.db)
    coins = saved.coins
    nextId = saved.nextId
    demoVersion = saved.version
  } else {
    saveDemo()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (demoSave) saveDemo()
    } else if ((readDemo()?.version ?? 0) !== demoVersion) {
      // Another tab changed the class (a play finished, a game was made): show it.
      location.reload()
    }
  })
  addEventListener('pagehide', () => demoSave && saveDemo())
  showDemoBar()
}

/** Like the real one: calls a function as the person being viewed, or (null) as the admin. */
export async function rpcAs(person: ViewAs | null, name: string, args: Row = {}): Promise<unknown> {
  if (as !== 'admin') throw new Error(`${name} failed (400).`)
  if (name === 'who_am_i') return person?.id ?? ADMIN
  if (name === 'admin_game_questions' && person === null) {
    const game = db.game_instances.find((g) => g.id === args.target_game)
    return db.game_content.find((c) => c.id === game?.content_id)?.question_set
  }
  throw new Error(`${name} failed (404).`)
}

export const supabase = {
  from: (table: string) => new Query(table),
  rpc: (name: string, args: Row = {}) => {
    const result = (rpcs[name] ?? (() => fail(`No RPC ${name}`)))(args)
    if (!READ_ONLY_RPCS.has(name)) demoChanged()
    return result
  },
  // Edge functions: draft-questions answers as a model would for a short worksheet (the function's
  // reply shape: title, subject, notes, DraftItem questions, provider, leftToday). The last request
  // is kept on window.__lastDraftRequest, so tests can see the game and the PDF's text it sent.
  functions: {
    async invoke(name: string, options: { body?: unknown } = {}) {
      if (name !== 'draft-questions')
        return { data: null, error: { message: `No function ${name}` } }
      ;(window as unknown as Record<string, unknown>).__lastDraftRequest = options.body
      draftsUsed += 1
      // window.__draftDelayMs (set by a test) holds the reply back, like a real model; the demo
      // takes a few seconds so the progress bar shows.
      const delay = Number(win().__draftDelayMs ?? (params.has('demo') ? 4000 : 0))
      if (delay > 0) await new Promise((r) => setTimeout(r, delay))
      // window.__draftReply (set by a test): answer with that reply, e.g. a real provider's draft.
      const injected = (window as unknown as Record<string, unknown>).__draftReply
      if (injected) return { data: injected, error: null }
      const item = {
        kind: 'choice',
        prompt: '',
        answer: '',
        wrong: [] as string[],
        also: [] as string[],
        items: [] as string[],
        pairs: [] as { left: string; right: string }[],
        explanation: '',
        topic: '',
        difficulty: 2,
        check: '',
      }
      return {
        data: {
          title: 'Plants and numbers',
          subject: 'science',
          notes: '',
          questions: [
            {
              ...item,
              prompt: '3 x 4?',
              answer: '12',
              wrong: ['7', '14'],
              explanation: '3 fours make 12.',
              topic: 'Times tables',
            },
            {
              ...item,
              kind: 'blank',
              prompt: 'Roots take in ___.',
              answer: 'water',
              wrong: ['light', 'air', 'sand'],
              explanation: 'Plants drink through roots.',
              topic: 'Plant parts',
              check: 'two answers could be right',
            },
          ],
          provider: 'Gemini',
          leftToday: 20 - draftsUsed,
        },
        error: null,
      }
    },
  },
  // Storage: uploads succeed; every picture URL is a tiny inline PNG.
  storage: {
    from: () => ({
      upload: async (path: string) => ({ data: { path }, error: null }),
      getPublicUrl: () => ({ data: { publicUrl: TINY_PNG } }),
    }),
  },
  auth: {
    async getUser() {
      return { data: { user: { id: me } }, error: null }
    },
    onAuthStateChange(callback: (event: string, next: typeof session) => void) {
      setTimeout(() => callback('INITIAL_SESSION', as === 'signed-out' ? null! : session), 0)
      return { data: { subscription: { unsubscribe() {} } } }
    },
    async getSession() {
      return { data: { session: as === 'signed-out' ? null : session }, error: null }
    },
    async signInWithOAuth() {
      return { data: null, error: null }
    },
    async signOut() {
      return { error: null }
    },
  },
}
