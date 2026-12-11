import type { ReactNode } from 'react'
import { FishEditor } from '@/app/components/reef/FishEditor'
import { FreshList } from '@/app/components/reef/FreshList'
import { ReefWorldStage } from '@/app/components/ReefWorldStage'
import type { useMyFish } from '@/app/hooks/useMyFish'
import type { ReefActions } from '@/app/hooks/useReefActions'
import type { Avatar } from '@/lib/avatars'
import type { ReefPlacement } from '@/lib/reef'

/** The reef world: swim, tap buildings and plots, build from the panel, make or change your fish. */
export function ReefExplorer({
  className,
  avatar,
  fish,
  items,
  water,
  coinsLeft,
  actions,
  nameTags,
  fresh,
  buildPanel,
  controls,
  onExit,
}: {
  className: string
  /** Null before the student has a fish. */
  avatar: Avatar | null
  fish: ReturnType<typeof useMyFish>
  items: ReefPlacement[]
  water: string
  coinsLeft: number
  actions: ReefActions
  nameTags: boolean
  fresh: readonly ReefPlacement[]
  /** The Build panel's content, or null while the reef is paused. */
  buildPanel: ReactNode | null
  controls: ReactNode
  onExit: () => void
}) {
  const placing = actions.mode.kind !== 'look'
  const makingFish = fish.editing || avatar === null
  return (
    <ReefWorldStage
      items={items}
      water={water}
      avatar={avatar}
      classmates={fish.classmates}
      placeItem={actions.placeItem}
      selectedId={placing ? null : actions.selectedId}
      label={`${className}'s reef world`}
      title={`${className}'s reef`}
      coins={coinsLeft}
      onExit={onExit}
      onItem={(id) => !placing && actions.setSelectedId(id)}
      onPlot={actions.putOnPlot}
      onSpot={actions.tapSea}
      nameTags={nameTags}
      news={{
        count: fresh.length,
        content: <FreshList fresh={fresh} />,
      }}
      panel={buildPanel ? { label: 'Build', content: buildPanel } : null}
      actions={
        avatar && (
          <button type="button" className="world-button" onClick={() => fish.setEditing(true)}>
            Change my fish
          </button>
        )
      }
      bottom={controls}
      modal={
        makingFish && (
          <FishEditor
            avatar={avatar}
            firstLook={fish.firstLook}
            busy={fish.savingFish}
            onSave={fish.saveFish}
            onCancel={() => fish.setEditing(false)}
          />
        )
      }
    />
  )
}
