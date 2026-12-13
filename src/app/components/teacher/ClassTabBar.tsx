import { navigate } from '@/app/router'
import type { Tab } from '@/app/components/teacher/ClassDetail'

/** Games, Students, Insights, Reef and Settings, each a URL under the class. */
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
  const tabs: { id: Tab; label: string; count?: number | null; tour?: string }[] = [
    { id: 'games', label: 'Games', count: gameCount },
    { id: 'students', label: 'Students', count: studentCount },
    { id: 'insights', label: 'Insights' },
    { id: 'reef', label: 'Reef', tour: 'reef' },
    { id: 'settings', label: 'Settings', tour: 'class-settings' },
  ]
  return (
    <div className="tabs" role="tablist" data-tour="class-tabs">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={tab === t.id}
          className="tab"
          data-tour={t.tour}
          onClick={() => navigate(t.id === 'games' ? classPath : `${classPath}/${t.id}`)}
        >
          {t.label}
          {t.count != null && (
            <>
              {' '}
              <span className="tab-count num">{t.count}</span>
            </>
          )}
        </button>
      ))}
    </div>
  )
}
