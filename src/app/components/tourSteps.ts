import type { TourStep } from '@/lib/tour'

// Each target is a `data-tour` attribute on the screen. Steps whose part isn't on screen are skipped.

export const TEACHER_TOUR: readonly TourStep[] = [
  {
    target: 'classes',
    title: 'Your classes',
    body: 'Every class you teach is listed here. Pick one to open it, or add another with + New class.',
  },
  {
    target: 'class-cards',
    title: 'All your classes at once',
    body: 'Each card shows what needs you in that class, over a picture of its reef. Pick the picture to explore it.',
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
    target: 'class-tabs',
    title: 'Around a class',
    body: 'Games are your assignments. Students holds the roster and gradebook. Insights shows who may need help.',
  },
  {
    target: 'reef',
    title: 'The class reef',
    body: 'Stars from games grow a reef the whole class shares. Explore it here, or put it on the projector.',
  },
  {
    target: 'class-settings',
    title: 'Class settings',
    body: 'Rename the class, and turn the leaderboard, coins and the reef on or off.',
  },
  {
    target: 'new-game',
    title: 'Make a game',
    body: 'Start here: write questions, pick them from the bank, or import a spreadsheet or a worksheet PDF, then choose a game.',
  },
  {
    target: 'account',
    title: 'Your settings',
    body: 'Change your name and reading options, invite a teacher, or take this tour again.',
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
    title: 'Your classes',
    body: 'Each class has its own card. Open one to see its games and its reef.',
  },
  {
    target: 'join',
    title: 'Join a class',
    body: 'Type the code your teacher gives you here.',
  },
  {
    target: 'coins',
    title: 'Your coins',
    body: 'You earn coins by playing. Spend them in the shop on new looks for your games.',
  },
  {
    target: 'progress',
    title: 'My progress',
    body: 'See how you are doing in each class, your stars and badges, and study with flashcards.',
  },
  {
    target: 'account',
    title: 'Your settings',
    body: 'Change the letters, the colours or the sound, or take this tour again.',
  },
]
