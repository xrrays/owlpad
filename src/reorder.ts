import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import type { Entry } from './store'

export type Position = 'before' | 'inside' | 'after'
export type Drop = { from: string; to: string; position: Position; indent?: boolean }
export type Rank = 'order' | 'historyOrder'

export function ordered(rows: Entry[], rank: Rank = 'order', rated = false) {
  return rows.sort((a,b) => {
    const diff = (a[rank] ?? Infinity) - (b[rank] ?? Infinity)
    return diff || (rated ? (b.rating || 0) - (a.rating || 0) : 0)
  })
}

// History has its own order so restoring an item preserves its home position.
export function rearrange(all: Entry[], siblings: Entry[], rank: Rank, parent: string,
  source: Entry, target: Entry, position: Position) {
  const next = siblings.filter(item => item !== source)
  const at = position === 'inside' ? next.length : next.indexOf(target) + Number(position === 'after')
  next.splice(at, 0, rank === 'order' ? {...source, parent} : source)
  const updates = new Map(next.map((item, i) => [item.id, {...item, [rank]: i}]))
  return all.map(item => updates.get(item.id) ?? item)
}

export function useReorder(list: RefObject<HTMLDivElement | null>,
  allowed: (drop: Drop) => boolean, commit: (drop: Drop) => void) {
  const [drag, setDrag] = useState<{id: string; drop?: Drop}>()
  const cleanup = useRef<(() => void) | undefined>(undefined)
  const skipClick = useRef(false)
  useEffect(() => () => cleanup.current?.(), [])

  function start(event: PointerEvent<HTMLDivElement>) {
    const element = event.target as Element
    if (!event.isPrimary || event.button !== 0) return
    // A touch drag may finish without a click. Never suppress the next gesture.
    skipClick.current = false
    // On phones keep the title scrollable and reserve dragging for the grip.
    if (!element.closest('.rowGrip, .mediaTile[data-movable=true] strong') &&
        !(event.pointerType === 'mouse' && element.closest('.rowTitle, .rowEdit, .restore, .mediaTile'))) return
    const source = element.closest<HTMLElement>('[data-movable=true]')
    const from = source?.dataset.entry
    const host = list.current
    if (!source || !from || !host) return
    const origin = source.getBoundingClientRect()
    let preview: HTMLElement | undefined
    const {clientX: x0, clientY: y0, pointerId} = event
    let active = false, frame = 0, x = x0, y = y0
    let drop: Drop | undefined
    function locate() {
      const row = document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-entry]')
      let next: Drop | undefined
      if (row && host?.contains(row) && row.dataset.entry !== from) {
        const box = row.getBoundingClientRect()
        const ratio = row.classList.contains('mediaTile') ? (x - box.left) / box.width : (y - box.top) / box.height
        const to = row.dataset.entry!
        const into: Drop = {from: from!,to,position:'inside',indent:x > x0 + 25}
        const position = ratio > .26 && ratio < .74 && allowed(into) ?
          'inside' : ratio < .5 ? 'before' : 'after'
        const candidate = {...into, position} as Drop
        if (allowed(candidate)) next = candidate
      }
      if (drop?.to !== next?.to || drop?.position !== next?.position) {
        drop = next
        setDrag({id: from!, drop})
      }
    }
    function scroll() {
      if (!host) return
      const box = host.getBoundingClientRect()
      if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
        const speed = Math.max(0, y - box.bottom + 32) - Math.max(0, box.top + 32 - y)
        if (speed) {
          host.scrollTop += speed / 3
          locate()
        }
      }
      frame = requestAnimationFrame(scroll)
    }
    function move(e: globalThis.PointerEvent) {
      if (e.pointerId !== pointerId) return
      x = e.clientX
      y = e.clientY
      if (!active) {
        if (Math.hypot(x - x0,y - y0) < (e.pointerType === 'touch' ? 9 : 5)) return
        active = true
        skipClick.current = true
        host?.setPointerCapture(pointerId)
        preview = source!.cloneNode(true) as HTMLElement
        preview.inert = true
        preview.removeAttribute('data-entry')
        preview.removeAttribute('data-movable')
        preview.classList.add('dragPreview')
        preview.style.width = origin.width + 'px'
        preview.style.height = origin.height + 'px'
        document.body.append(preview)
        setDrag({id: from!})
        scroll()
      }
      if (preview) {
        const left = Math.max(0,Math.min(innerWidth-origin.width,x-x0+origin.left))
        const top = y > origin.height+12 ? y-origin.height-10 : y+10
        preview.style.translate = `${left}px ${top}px`
      }
      locate()
    }
    function stop() {
      preview?.remove()
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
      window.removeEventListener('keydown', escape)
      if (host?.hasPointerCapture(pointerId)) host.releasePointerCapture(pointerId)
      cleanup.current = undefined
      setDrag(undefined)
    }
    function escape(e: KeyboardEvent) { if (e.key === 'Escape') stop() }
    function release(e: globalThis.PointerEvent) {
      if (e.pointerId !== pointerId) return
      stop()
      if (drop) commit(drop)
    }
    cleanup.current?.()
    cleanup.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    window.addEventListener('keydown', escape)
  }
  return { drag, onPointerDown: start, onClickCapture(e: React.MouseEvent) {
    if (skipClick.current && e.detail) {
      e.preventDefault()
      e.stopPropagation()
      skipClick.current = false
    }
  }}
}

