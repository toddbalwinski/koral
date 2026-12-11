import { useEffect } from 'react'

/** Keys 1-4 pick a choice (on the top row or the number pad), like the arcade games. */
export function useChoiceKeys(
  choiceCount: number,
  enabled: boolean,
  onChoice: (choice: number) => void,
) {
  useEffect(() => {
    if (!enabled) return
    function onKey(event: KeyboardEvent) {
      const match = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)
      const choice = match ? Number(match[1]) - 1 : -1
      if (event.repeat || choice < 0 || choice >= choiceCount) return
      onChoice(choice)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choiceCount, enabled, onChoice])
}
