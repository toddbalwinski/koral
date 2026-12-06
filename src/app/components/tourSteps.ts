import type { TourStep } from '@/lib/tour'

// Each target is a `data-tour` attribute on the screen. Steps whose part isn't on screen are skipped.

export const TEACHER_TOUR: readonly TourStep[] = [
  {
    target: 'classes',
    title: 'Your classes',
    body: 'Every class you teach is listed here. Pick one to open it, or add another with + New class.',
  },
  {
    target: 'class-summary',
    title: 'What needs your attention',
    body: 'This line picks out the one thing worth knowing about the class right now.',
  },
  {
    target: 'join-code',
    title: 'The class code',
    body: 'Students type this code to join. You can swap it for a new one, or close the class to new students.',
  },
  {
    target: 'class-settings',
    title: 'Class switches',
    body: 'Turn the leaderboard, coins and the shop, and the class reef on or off.',
  },
  {
    target: 'class-tabs',
    title: 'Games, students and insights',
    body: 'Games are your assignments. Students holds the roster and gradebook. Insights shows who may need help.',
  },
  {
    target: 'new-game',
    title: 'Make a game',
    body: 'Start here: write questions, pick them from the bank, or import a spreadsheet or a worksheet PDF, then choose a game.',
  },
  {
    target: 'account',
    title: 'Your account',
    body: 'Sign out here, or take this tour again whenever you like.',
  },
]

export const STUDENT_TOUR: readonly TourStep[] = [
  {
    target: 'greeting',
    title: 'Your home',
    body: 'This tells you what to play next.',
  },
  {
    target: 'review',
    title: "Today's review",
    body: 'Questions you missed come back here. Get them right to earn coins.',
  },
  {
    target: 'games',
    title: 'Your games',
    body: 'Tap a game to play. Your best score shows on its card.',
  },
  {
    target: 'reef',
    title: 'Your class reef',
    body: 'Stars from your games help the whole class grow this reef.',
  },
  {
    target: 'coins',
    title: 'Your coins',
    body: 'You earn coins by playing. Spend them in the shop.',
  },
  {
    target: 'progress',
    title: 'My progress',
    body: 'See your scores, stars and badges, and study with flashcards.',
  },
  {
    target: 'reading',
    title: 'Reading help',
    body: 'Change the letters or make the colours stronger if reading is hard.',
  },
]
