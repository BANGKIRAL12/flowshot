import { useEffect, useRef } from 'react'

export const PAN_ACTIVATION_KEY = 'Space'

export type HotkeyHandlers = {
  onSelectMode: () => void
  onHandMode: () => void
  onDelete: () => void
  onDuplicate: () => void
  onUndo: () => void
  onRedo: () => void
  onSearch: () => void
  onExport: () => void
  onFitView: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onEscape: () => void
}

export function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT')
  )
}

export function useHotkeys(handlers: HotkeyHandlers): void {
  const handlersRef = useRef(handlers)

  useEffect(() => {
    handlersRef.current = handlers
  }, [handlers])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditableTarget(event.target)) {
        return
      }

      const handlersCurrent = handlersRef.current
      const key = event.key
      const lowerKey = key.toLowerCase()
      const modifier = event.ctrlKey || event.metaKey

      if (key === 'Escape') {
        handlersCurrent.onEscape()
        return
      }

      if (!modifier && !event.altKey) {
        if (lowerKey === 'v') {
          event.preventDefault()
          handlersCurrent.onSelectMode()
          return
        }

        if (lowerKey === 'h') {
          event.preventDefault()
          handlersCurrent.onHandMode()
          return
        }

        if (key === 'Delete' || key === 'Backspace') {
          event.preventDefault()
          handlersCurrent.onDelete()
        }

        return
      }

      if (!modifier || event.altKey) {
        return
      }

      if (lowerKey === 'd') {
        event.preventDefault()
        handlersCurrent.onDuplicate()
        return
      }

      if (lowerKey === 'z') {
        event.preventDefault()

        if (event.shiftKey) {
          handlersCurrent.onRedo()
        } else {
          handlersCurrent.onUndo()
        }
        return
      }

      if (lowerKey === 'y') {
        event.preventDefault()
        handlersCurrent.onRedo()
        return
      }

      if (lowerKey === 'k') {
        event.preventDefault()
        handlersCurrent.onSearch()
        return
      }

      if (lowerKey === 'e') {
        event.preventDefault()
        handlersCurrent.onExport()
        return
      }

      if (key === '0') {
        event.preventDefault()
        handlersCurrent.onFitView()
        return
      }

      if (key === '=' || key === '+') {
        event.preventDefault()
        handlersCurrent.onZoomIn()
        return
      }

      if (key === '-' || key === '_') {
        event.preventDefault()
        handlersCurrent.onZoomOut()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])
}
