import { navigate } from '@/app/router'
import type { Tab } from '@/app/components/teacher/ClassDetail'

/** Games, Students and Insights, each a URL under the class. */
export function ClassTabBar({
  tab,
  classPath,
  gameCount,
  studentCount,
}: {
  tab: Tab
  classPath: string
  /** Null while loading. */
  gameCount: number | null
  studentCount: number | null
}) {
  return (
    <div className="tabs" role="tablist" data-tour="class-tabs">
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'games'}
        className="tab"
        onClick={() => navigate(classPath)}
      >
        Games {gameCount !== null && <span className="tab-count num">{gameCount}</span>}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'students'}
        className="tab"
        onClick={() => navigate(`${classPath}/students`)}
      >
        Students {studentCount !== null && <span className="tab-count num">{studentCount}</span>}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'insights'}
        className="tab"
        onClick={() => navigate(`${classPath}/insights`)}
      >
        Insights
      </button>
    </div>
  )
}
