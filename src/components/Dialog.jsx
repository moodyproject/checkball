import { useEffect, useRef } from 'react'
import { Icon } from './Icon.jsx'

export function Dialog({ title, eyebrow, children, onClose, size = 'standard' }) {
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const restoreFrameRef = useRef(null)
  const returnFocusRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!returnFocusRef.current?.isConnected) returnFocusRef.current = document.activeElement
    if (restoreFrameRef.current !== null) window.cancelAnimationFrame(restoreFrameRef.current)
    closeRef.current?.focus()
    document.body.classList.add('modal-open')

    const getFocusable = () => Array.from(dialogRef.current?.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    ) ?? []).filter((element) => element.isConnected && element.getClientRects().length > 0)

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return

      const focusable = getFocusable()
      if (!focusable.length) {
        event.preventDefault()
        dialogRef.current?.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const activeElement = document.activeElement
      if (!dialogRef.current?.contains(activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      document.body.classList.remove('modal-open')
      restoreFrameRef.current = window.requestAnimationFrame(() => {
        const fallback = document.getElementById('main-content') ?? document.body
        const target = returnFocusRef.current?.isConnected ? returnFocusRef.current : fallback
        target?.focus?.()
        restoreFrameRef.current = null
      })
    }
  }, [])

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section
        ref={dialogRef}
        className={`dialog dialog--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        tabIndex="-1"
      >
        <div className="dialog__header">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id="dialog-title">{title}</h2>
          </div>
          <button ref={closeRef} className="icon-button" type="button" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
