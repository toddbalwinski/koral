import { useState } from 'react'

const CLASS_KEY = 'koral:student-class'

/** With several classes, one shows at a time; the choice is remembered on this device. */
export function usePickedClass() {
  const [pickedClass, setPickedClass] = useState(() => {
    try {
      return localStorage.getItem(CLASS_KEY)
    } catch {
      return null
    }
  })
  function pickClass(id: string) {
    setPickedClass(id)
    try {
      localStorage.setItem(CLASS_KEY, id)
    } catch {
      // Private windows can refuse storage; the pick still holds for this visit.
    }
  }
  return [pickedClass, pickClass] as const
}
