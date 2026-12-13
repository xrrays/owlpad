import { useEffect, useRef, useState } from 'react'
import { Icon } from './art'
import { newEntry, type Catalog, type Page } from './model'
import { type Entry } from './store'
import { ordered, rearrange, useReorder, type Drop, type Rank } from './reorder'
import { Split } from './split'

function ArchivedTime({stamp}:{stamp?:string}) {
  if (!stamp) return <small className="archivedTime">Date unknown</small>
  const date = new Date(stamp)
  return <time className="archivedTime" dateTime={stamp} title={date.toLocaleString()}>
    {date.toLocaleString('en-CA',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',
      year:date.getFullYear()===new Date().getFullYear()?undefined:'numeric'})}
  </time>
}

type View = Exclude<Page, 'Now' | 'Consume'>
type NoteDraft = { text: string; original: string }
type Props = {
  page: View
  db: Catalog
  edit: (entry: Entry) => void
  change: (entry: Entry, undo?: boolean) => Promise<boolean>
  save: (items: Entry[], undo: boolean) => Promise<boolean>
  busy: boolean
  notes: Record<string, NoteDraft>
  setNote: (id: string, note?: NoteDraft) => void
}

export function Workspace({page, db, edit, change, save, busy, notes, setNote}: Props) {
  const [selection, select] = useState('')
  const [detailOpen, setDetailOpen] = useState(false)
  const [expanded, expand] = useState(new Set<string>())
  const [searchToggles, toggleSearch] = useState(new Set<string>())
  const [search, setSearch] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const archive = page === 'History'
  const query = search.trim().toLowerCase()
  const pool = archive ? [...db.index.values()].filter(item =>
    item.archived || db.parents(item).some(p => p.archived)) : db.active
  const visible = new Set(pool)
  const roots = pool.filter(item => {
    if (archive) return db.archived.includes(item)
    if (page === 'Search') return !item.parent
    return item.area === page && !item.parent
  })
  const rank: Rank = archive ? 'historyOrder' : 'order'
  ordered(roots, rank)
  const rootSet = new Set(roots)

  // Retain the ancestors of matching children so a result stays in context.
  const matches = new Set<Entry>()
  const paths = new Set<Entry>()
  if (query) {
    for (const item of pool) {
      if ([item.title,item.note,item.label,item.group].join(' ').toLowerCase().includes(query)) {
        matches.add(item)
        for (const ancestor of db.parents(item)) paths.add(ancestor)
      }
    }
  }
  const shown = (item: Entry) => visible.has(item) &&
    (!query || matches.has(item) || paths.has(item) || db.parents(item).some(p => matches.has(p)))
  const top = roots.filter(shown)
  const selected = db.index.get(selection)
  const current = selected && shown(selected) && (top.includes(selected) ||
    db.parents(selected).some(p => top.includes(p))) ? selected : top[0]
  const pending = current && notes[current.id]
  const conflict = pending && pending.original !== (current?.note || '')
  const canAdd = !archive && page !== 'Search'
  const childrenOf = (id: string) => ordered((db.children.get(id) || []).filter(i => visible.has(i)))
  const parentRow = (item: Entry) => archive ? !!db.children.get(item.id)?.length : db.isParent(item)
  const movable = (item: Entry) => page !== 'Search' && (!archive || rootSet.has(item))

  function allowed({from,to,position,indent}: Drop) {
    const source = db.index.get(from), target = db.index.get(to)
    if (!source || !target || source === target || !movable(source) || !movable(target)) return false
    const inside = position === 'inside'
    if (archive) return !inside && rootSet.has(target)
    if (source.area !== target.area || db.parents(target).includes(source)) return false
    if (inside) return (parentRow(target) || !!indent) && source.parent !== to &&
      (!rootSet.has(source) || (!!indent))
    return true
  }
  async function move(drop: Drop) {
    if (busy || !allowed(drop)) return
    const source = db.index.get(drop.from)!, target = db.index.get(drop.to)!
    const topLevel = drop.position !== 'inside' && rootSet.has(target)
    const parent = drop.position === 'inside' ? target.id : target.parent
    const items = rearrange([...db.index.values()], topLevel ? roots : childrenOf(parent),
      topLevel ? rank : 'order', parent, source, target, drop.position)
    if (await save(items,true)) {
      select(source.id)
      if (!topLevel) {
        const next = new Set(expanded)
        for (const ancestor of db.parents(target)) next.add(ancestor.id)
        expand(next.add(parent))
      }
    }
  }
  const {drag, ...handlers} = useReorder(list,allowed,move)

  useEffect(() => {
    list.current?.scrollTo(0,0)
    toggleSearch(new Set())
  }, [search])

  function choose(item: Entry, disclosure = false) {
    select(item.id)
    if (!disclosure && (!parentRow(item) || (item.kind === 'note' && (item.note || notes[item.id])))) {
      setDetailOpen(true)
      if (window.matchMedia('(max-width: 740px)').matches) return
    }
    if (!parentRow(item)) return
    const next = new Set(query ? searchToggles : expanded)
    if (next.has(item.id)) next.delete(item.id)
    else next.add(item.id)
    if (query) toggleSearch(next)
    else expand(next)
  }

  function addChild(item: Entry, kind?: 'task' | 'note') {
    select(item.id)
    expand(new Set([...expanded,...db.parents(item).map(p => p.id),item.id]))
    if (query) setSearch('')
    const child = newEntry(item.area,item.id)
    edit({...child,kind:kind ?? child.kind})
  }

  function row(item: Entry, siblings: Entry[]): React.ReactNode {
    const children = childrenOf(item.id).filter(shown)
    const parent = parentRow(item)
    const open = parent &&
      (query ? paths.has(item) !== searchToggles.has(item.id) : expanded.has(item.id))
    const task = item.kind === 'task'
    return (
      <div key={item.id} className="branch">
        <div className="row" data-selected={item === current} data-entry={item.id} data-done={task && !!item.done}
          data-movable={!!movable(item) && !busy} data-dragging={drag?.id === item.id}
          data-drop={drag?.drop?.to === item.id ? drag.drop.position : undefined}
          onKeyDown={e => {
            if (!e.altKey || !['ArrowUp','ArrowDown'].includes(e.key)) return
            e.preventDefault()
            const up = e.key === 'ArrowUp'
            const target = siblings[siblings.indexOf(item) + (up ? -1 : 1)]
            if (target) void move({from:item.id, to:target.id, position: up ? 'before' : 'after'})
          }}>
          {movable(item) && <span className="rowGrip" aria-hidden="true">
            <svg viewBox="0 0 12 18" width="12" height="18" fill="currentColor">
              {[3,9,15].map(y=><g key={y}><circle cx="3" cy={y} r="1.4"/><circle cx="9" cy={y} r="1.4"/></g>)}
            </svg>
          </span>}
          {parent && <button className="disclosure" aria-expanded={open}
            aria-label={(open ? 'Collapse ' : 'Expand ') + item.title} onClick={() => choose(item,true)}>
            <Icon name="next" size={17}/>
          </button>}
          {task && <button className="circle" aria-pressed={!!item.done}
            aria-label={(item.done ? 'Reopen ' : 'Complete ') + item.title}
            disabled={archive || busy} onClick={() => change({...item, done:!item.done},true)}>
            <Icon name="check" size={14}/>
          </button>}
          <button className="rowTitle"
            onClick={() => item.kind === 'media' && !archive ? edit(item) : choose(item)}>
            {!task && !parent && <Icon name="Notes" size={17}/>}
            <span>{item.title}{children.length > 0 && <small className="count"> ({children.length})</small>}
              {archive && <ArchivedTime stamp={item.archivedAt ?? db.parents(item).find(p=>p.archived)?.archivedAt}/>}
            </span>
            {notes[item.id] && <b aria-label="Unsaved">•</b>}
            {item.watching && <i title="Next Up" aria-label="Next Up"><Icon name="watching" size={16}/></i>}
            {item.label && <small className="rowLabel">{item.label}</small>}
            {item.rating && <strong>{item.rating}<small>/10</small></strong>}
          </button>
          {!archive && <div className="rowActions">
          {item.area !== 'Consume' && <button title="Add Subitem" aria-label={'Add to ' + item.title} disabled={busy}
            onClick={() => addChild(item)}><Icon name="plus" size={21}/></button>}
          <button className="rowEdit" aria-label={'Edit ' + item.title}
            title={notes[item.id] ? 'Save or Discard Notes First' : 'Edit Entry'}
            disabled={busy || !!notes[item.id]} onClick={() => edit(item)}>
            <Icon name="edit" size={21}/>
          </button>
          <button className="trash" aria-label={'Move ' + item.title + ' to History'}
            title="Move to History" disabled={busy || !!notes[item.id]}
            onClick={() => change({...item,archived:true},true)}>
            <Icon name="trash" size={21}/>
          </button>
          </div>}
          {archive && rootSet.has(item) && <button className="restore" title="Restore"
            aria-label={'Restore ' + item.title} disabled={busy}
            onClick={() => change({...item,archived:false},true)}>
            <Icon name="restore" size={21}/>
          </button>}
        </div>
        {open && <div className="nested">
          {children.map(child => row(child, children))}
          {!children.length && !archive && item.area !== 'Consume' && <div className="emptyBranch">
            <button onClick={() => addChild(item,'task')}><Icon name="plus" size={15}/>Task</button>
            <button onClick={() => addChild(item,'note')}><Icon name="plus" size={15}/>Note</button>
          </div>}
        </div>}
      </div>
    )
  }

  async function saveNote(item: Entry, draft: NoteDraft) {
    if (await change({...item, note:draft.text})) setNote(item.id)
  }

  return (
    <Split detail={detailOpen && current?.id === selection} back={() => setDetailOpen(false)}>
      <section className="directory">
        <header>
          <h1>{page}</h1>
          <span className="total">{top.length}</span>
          {canAdd && <button className="addItem" aria-label="New Entry"
            onClick={() => edit(newEntry(page))}><Icon name="plus" size={20}/>New</button>}
        </header>
        <div className="filter">
          <Icon name="Search" size={17}/>
          <input type="search" aria-label="Filter" autoFocus={page === 'Search'} value={search}
            onChange={e => {setSearch(e.target.value);select('')}} placeholder={page === 'Search' ? 'Search All' : 'Search'}/>
        </div>
        <div ref={list} className="items" data-moving={!!drag} {...handlers}>
          {top.length ? top.map(item => row(item,top)) : <p className="empty">{query ? 'No Matches' : 'Empty'}</p>}
        </div>
      </section>
      <section className="detail" aria-label="Details">
        {current && <>
          <header>
            <p>{db.path(current)}</p>
            <div className="actions">
              {!archive && <>
                {current.area !== 'Consume' && <button aria-label="Add Subitem" title="Add Subitem"
                  onClick={() => addChild(current)}>
                  <Icon name="plus" size={21}/>
                </button>}
                <button aria-label="Edit Entry" disabled={!!pending} title="Edit Entry"
                  onClick={() => edit(current)}><Icon name="More" size={22}/></button>
              </>}
            </div>
          </header>
          <h2>{current.title}</h2>
          {(current.label || current.rating || current.watching) && <div className="meta">
            {current.label && <span>{current.label}</span>}
            {current.rating && <span>{current.rating} / 10</span>}
            {current.watching && <span>Next Up</span>}
          </div>}
          <textarea aria-label="Entry Notes" key={current.id} placeholder="Notes" readOnly={archive || busy || current.kind === 'media'}
            value={pending?.text ?? current.note ?? ''}
            onChange={e => {
              const text = e.target.value
              const original = pending?.original ?? current.note ?? ''
              setNote(current.id, text === original ? undefined : {text,original})
            }}
            onKeyDown={e => {
              if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                if (pending && !conflict && !busy) void saveNote(current,pending)
              }
            }}/>
          {pending && <footer>
            {conflict && <span>Notes changed elsewhere. Copy your draft before discarding.</span>}
            <button disabled={busy} onClick={() => setNote(current.id)}>Discard</button>
            <button className="primary" disabled={busy || conflict} onClick={() => saveNote(current,pending)}>Save</button>
          </footer>}
        </>}
      </section>
    </Split>
  )
}
