/** The student's coin balance and the button to the shop. */
export function CoinsPanel({ balance, onOpenShop }: { balance: number; onOpenShop: () => void }) {
  return (
    <section className="panel-tonal rewards-panel" aria-labelledby="coins-title" data-tour="coins">
      <h2 className="section-title" id="coins-title">
        Your coins
      </h2>
      <p className="rewards-coins num">{balance.toLocaleString()}</p>
      <button type="button" className="button button--secondary button--small" onClick={onOpenShop}>
        Open the shop
      </button>
    </section>
  )
}
