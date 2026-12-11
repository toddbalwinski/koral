import { useState } from 'react'
import { errorMessage } from '@/lib/errors'

/** The cosmetics shop dialog: open or not, and a buy or equip in flight with its error. */
export function useShopActions(onDone: () => void) {
  const [shopOpen, setShopOpen] = useState(false)
  const [shopBusy, setShopBusy] = useState(false)
  const [shopError, setShopError] = useState<string | null>(null)

  async function shopAction(action: () => Promise<unknown>) {
    setShopBusy(true)
    setShopError(null)
    try {
      await action()
      onDone()
    } catch (err) {
      setShopError(errorMessage(err))
    } finally {
      setShopBusy(false)
    }
  }

  function closeShop() {
    setShopOpen(false)
    setShopError(null)
  }

  return { shopOpen, openShop: () => setShopOpen(true), closeShop, shopBusy, shopError, shopAction }
}
