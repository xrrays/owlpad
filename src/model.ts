import { areas, type Entry, type Area } from './store'
export type Page = Area | 'Now' | 'History' | 'Search'
export const pages: Page[] = [...areas, 'History']
export function newEntry(area: Area, parent = '', group = 'Anime'): Entry {
  let kind: Entry['kind'] = parent && area !== 'Notes' && area !== 'Save' ? 'task' : 'note'
  if (area === 'Consume' && !parent) kind = 'media'
  return {
    id: crypto.randomUUID(),
    title: '',
    area,
    kind,
    parent,
    ...(kind === 'media' ? { group } : {}),
  }
}

export function catalog(items: Entry[]) {
  const index = new Map(items.map((item) => [item.id, item]))
  const children = new Map<string, Entry[]>()
  for (const item of items) {
    if (!children.has(item.parent)) children.set(item.parent, [])
    children.get(item.parent)!.push(item)
  }
  function parents(item: Entry) {
    const result: Entry[] = []
    let p = index.get(item.parent)
    while (p) {
      result.unshift(p)
      p = index.get(p.parent)
    }
    return result
  }
  function path(item: Entry) {
    return [item.area, ...parents(item).map((p) => p.title), item.group].filter(Boolean).join(' / ')
  }
  // Journal days are separate from the task tree and global note search.
  const journal = items.filter(item => item.area === 'Journal')
  const visible = items.filter((item) => item.area !== 'Journal' && !parents(item).some((p) => p.archived))
  const active = visible.filter((item) => !item.archived)
  const archived = visible.filter((item) => item.archived)
  const hasChildren = (item: Entry) => !!children.get(item.id)?.some(child => !child.archived)
  function isParent(item: Entry) {
    return !!item.list || hasChildren(item)
  }
  function update(next: Entry, ungroup = false) {
    const original = index.get(next.id)
    if (!original) return [...items, next]
    // A deliberate rename wins over automatic title casing on future syncs.
    if (next.title !== original.title) next = {...next, exactTitle:true}
    if (!!next.archived !== !!original.archived) {
      next = {...next, archivedAt:next.archived ? new Date().toISOString() : undefined}
    }
    const updated = items.map((item) => {
      if (item.id === next.id) return next
      if (ungroup && item.parent === next.id && !item.archived)
        return {...item, area: next.area, parent: next.parent}
      if (original.area !== next.area && parents(item).includes(original))
        return { ...item, area: next.area }
      return item
    })
    if (!ungroup) return updated
    const byOrder = (a: Entry,b: Entry) => (a.order ?? Infinity) - (b.order ?? Infinity)
    const promoted = (children.get(next.id) || []).filter(i => !i.archived).sort(byOrder)
    const ids = new Set(promoted.map(i => i.id))
    const siblings = updated.filter(i => i.area === next.area && i.parent === next.parent &&
      !ids.has(i.id)).sort(byOrder)
    siblings.splice(siblings.indexOf(next)+1,0,...promoted)
    const ranks = new Map(siblings.map((item,i) => [item.id,i]))
    return updated.map(i => ranks.has(i.id) ? {...i,order:ranks.get(i.id)} : i)
  }
  return { index, children, parents, path, active, archived, journal, update, isParent, hasChildren }
}
export type Catalog = ReturnType<typeof catalog>
