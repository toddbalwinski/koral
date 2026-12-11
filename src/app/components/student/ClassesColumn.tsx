import { GameShelf } from '@/app/components/GameCover'
import { ClassTabs } from '@/app/components/student/ClassTabs'
import { StudentClass } from '@/app/components/student/StudentClass'
import type { StudentGames } from '@/app/hooks/useStudentGames'
import type { ClassRow } from '@/lib/classes'
import type { GameInstance } from '@/lib/games'

/** The home's main column: the first-visit game shelf, class tabs, and the class shown. */
export function ClassesColumn({
  firstVisit,
  classes,
  shownClass,
  toPlay,
  onPickClass,
  data,
  opening,
  onPlay,
  onLeaderboard,
}: {
  firstVisit: boolean
  classes: readonly ClassRow[]
  shownClass: ClassRow | undefined
  toPlay: (classId: string) => number
  onPickClass: (classId: string) => void
  data: StudentGames
  opening: string | null
  onPlay: (game: GameInstance, practiceIds?: string[]) => void
  onLeaderboard: (game: GameInstance) => void
}) {
  return (
    <div className="student-classes">
      {firstVisit && (
        <section className="panel-tonal first-run-steps" aria-labelledby="shelf-title">
          <h2 className="section-title" id="shelf-title">
            Games you'll play
          </h2>
          <p className="muted">
            Your teacher turns your class work into these games. Join to see yours.
          </p>
          <GameShelf />
        </section>
      )}
      {classes.length > 1 && (
        <ClassTabs
          classes={classes}
          shownId={shownClass?.id}
          toPlay={toPlay}
          onPick={onPickClass}
        />
      )}
      {shownClass && (
        <StudentClass
          key={shownClass.id}
          klass={shownClass}
          hideTitle={classes.length > 1}
          data={data}
          opening={opening}
          onPlay={onPlay}
          onLeaderboard={onLeaderboard}
        />
      )}
    </div>
  )
}
