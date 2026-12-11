/** The class's switches: leaderboard, coins and the shop, and the class reef. */
export function ClassSettings({
  leaderboard,
  rewards,
  reef,
  onLeaderboard,
  onRewards,
  onReef,
}: {
  leaderboard: boolean
  rewards: boolean
  reef: boolean
  onLeaderboard: (on: boolean) => Promise<void>
  onRewards: (on: boolean) => Promise<void>
  onReef: (on: boolean) => Promise<void>
}) {
  return (
    <div className="setting-row" data-tour="class-settings">
      <label className="switch-field">
        <input
          type="checkbox"
          role="switch"
          checked={leaderboard}
          onChange={(e) => void onLeaderboard(e.target.checked)}
        />
        <span>
          Top-scores leaderboard
          <small> Students see first names and last initials only.</small>
        </span>
      </label>
      <label className="switch-field">
        <input
          type="checkbox"
          role="switch"
          checked={rewards}
          onChange={(e) => void onRewards(e.target.checked)}
        />
        <span>
          Coins and the shop
          <small>
            {' '}
            Students earn coins for first-time right answers and spend them on looks for the games.
          </small>
        </span>
      </label>
      <label className="switch-field">
        <input
          type="checkbox"
          role="switch"
          checked={reef}
          onChange={(e) => void onReef(e.target.checked)}
        />
        <span>
          Class reef
          <small>
            {' '}
            A shared reef on everyone's home page: class stars unlock things, students spend coins
            to add them.
          </small>
        </span>
      </label>
    </div>
  )
}
