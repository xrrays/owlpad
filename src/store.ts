import { titleCase } from './titles'
import { isJournalDate, journalId } from './journalDate'

export const areas = ['Life', 'Work', 'Codex', 'Save', 'Notes', 'Consume', 'Journal'] as const
export const genres = ['Anime', 'Anime Movies', 'Television', 'Cartoons', 'Movies', 'Animated Movies', 'Games']
export const entrySpaces = areas.filter(a => a !== 'Consume' && a !== 'Journal')
export const hasSubgenre = (group?: string) => group === 'Movies' || group === 'Television'
export type Area = (typeof areas)[number]
export type Kind = 'task' | 'note' | 'media'
export type Entry = {
  id: string
  title: string
  exactTitle?: boolean
  area: Area
  parent: string
  kind: Kind
  note?: string
  noteMarkup?: string
  label?: string
  list?: boolean
  done?: boolean
  watching?: boolean
  completedGame?: boolean
  archived?: boolean
  archivedAt?: string
  superhero?: boolean
  group?: string
  rating?: number
  order?: number
  historyOrder?: number
  journalDate?: string
  dream?: string
  dreamMarkup?: string
}
export type Snapshot = { revision: number; items: Entry[] }

type Legacy = Entry & { project?: boolean; projectOrder?: number; waiting?: boolean }

// Stable IDs from the original Notes import, independent of the current sort.
// The rated sections were contiguous. The final backlog mixed all three groups.
function classifyImport(item: Entry) {
  if (item.kind !== 'media' || item.superhero !== undefined) return
  const n = /^i\d+$/.test(item.id) ? Number(item.id.slice(1)) : -1
  if (item.group === 'Movies') {
    if ((n >= 438 && n <= 474) || [486,487,489,493,497].includes(n))
      item.group = 'Animated Movies'
    else item.superhero = (n >= 280 && n <= 307) || [475,477,478,521].includes(n)
  } else if (item.group === 'Television') {
    item.superhero = (n >= 205 && n <= 222) || item.id === 'secret-invasion' || n === 266
  }
}

// Old projects were views into Life and Work. Preserve both trees when
// opening an older workspace, including backups that predate standalone Codex.
function upgrade(items: Legacy[]) {
  const projects = new Set(items.filter(i => i.project && i.area !== 'Codex'))
  const children = new Map<string, Legacy[]>()
  for (const item of items) {
    classifyImport(item)
    if (String(item.kind) === 'list') {
      item.kind = 'note'
      item.list = true
    }
    const hourglass = /^[\u23f3\u231b]\ufe0f?$/.test(item.label ?? '')
    if (item.kind === 'media' && (item.waiting || hourglass)) {
      item.watching = true
      if (hourglass) delete item.label
    }
    if (item.kind !== 'media') delete item.watching
    if (item.kind === 'media' && item.group === 'Games') {
      if (/^(?:\u{1f539}|\u{1f537})\ufe0f?$/u.test(item.label ?? '')) {
        item.completedGame = true
        delete item.label
      }
    } else delete item.completedGame
    delete item.waiting
    if (projects.size) {
      if (!children.has(item.parent)) children.set(item.parent, [])
      children.get(item.parent)!.push(item)
    }
  }
  const copied = new Set<Legacy>()
  const ids = new Set(items.map(i => i.id))
  function copy(source: Legacy, parent: string) {
    if (copied.has(source)) return
    copied.add(source)
    let id = 'codex-' + source.id
    while (ids.has(id)) id = 'copy-' + id
    ids.add(id)
    const entry: Legacy = {...source, id, parent, area:'Codex',
      order: parent ? source.order : source.projectOrder }
    if (entry.kind === 'media') {
      entry.kind = 'note'
      delete entry.rating
      delete entry.group
      delete entry.watching
    }
    items.push(entry)
    for (const child of children.get(source.id) ?? []) copy(child,id)
  }
  for (const item of projects) copy(item,'')
  for (const item of items) {
    if (item.area === 'Codex' && item.projectOrder != null) item.order = item.projectOrder
    delete item.projectOrder
    delete item.project
  }
}

export function validate(items: Entry[]) {
  if (!Array.isArray(items)) throw Error('Choose an OwlPad backup.')
  const index = new Map(items.map((i) => [i.id, i]))
  for (const item of items) {
    if (String(item.area) === 'Inbox') item.area = 'Notes'
    if (
      !item.id ||
      typeof item.id !== 'string' ||
      typeof item.title !== 'string' ||
      !item.title.trim() ||
      !areas.includes(item.area) ||
      !['task', 'list', 'note', 'media'].includes(item.kind) ||
      typeof item.parent !== 'string' ||
      (item.note != null && typeof item.note !== 'string') ||
      (item.noteMarkup != null && typeof item.noteMarkup !== 'string') ||
      (item.dream != null && typeof item.dream !== 'string') ||
      (item.dreamMarkup != null && typeof item.dreamMarkup !== 'string') ||
      (item.label != null && typeof item.label !== 'string') ||
      (item.kind === 'media') !== (item.area === 'Consume' && !item.parent) ||
      [item.list,item.watching,item.completedGame,item.done,item.archived,item.superhero].some(v => v != null && typeof v !== 'boolean') ||
      (item.archivedAt != null && (typeof item.archivedAt !== 'string' || !Number.isFinite(Date.parse(item.archivedAt)))) ||
      [item.order, (item as Legacy).projectOrder, item.historyOrder].some(n => n != null && !Number.isSafeInteger(n)) ||
      (item.kind === 'media' && !genres.includes(item.group || '')) ||
      (item.area === 'Journal' && (
        item.kind !== 'note' || !!item.parent || !isJournalDate(item.journalDate) ||
        item.id !== journalId(item.journalDate) || item.title !== item.journalDate ||
        (item.rating != null && (!Number.isInteger(item.rating) || item.rating < 1 || item.rating > 5)) ||
        (item.rating == null && !item.note?.trim() && !item.dream?.trim()) ||
        item.archived || item.list || item.done || item.watching || item.completedGame || item.group
      )) ||
      (item.area !== 'Journal' && (item.journalDate != null || item.dream != null || item.dreamMarkup != null)) ||
      (item.rating != null &&
        (!Number.isInteger(item.rating) || item.rating < 1 || item.rating > 10)) ||
      index.size !== items.length
    )
      throw Error('Invalid backup data.')
    if (item.area !== 'Journal' && item.exactTitle !== true) item.title = titleCase(item.title)
    let cursor = item
    const seen = new Set([item.id])
    while (cursor.parent) {
      const parent = index.get(cursor.parent)
      if (!parent || parent.area !== item.area || seen.has(parent.id))
        throw Error('Invalid list structure.')
      seen.add(parent.id)
      cursor = parent
    }
  }
  upgrade(items)
  return items
}

const url: string = import.meta.env.VITE_SUPABASE_URL || ''
const key: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
export const cloud = !!(url || key)
type Session = { access_token: string; refresh_token: string; expires_at: number }
const sessionKey = 'nocturne:' + url
let storage = cloud && localStorage.getItem(sessionKey) ? localStorage : sessionStorage
const loadSession = (): Session | null => JSON.parse(storage.getItem(sessionKey) || 'null')
let session = cloud ? loadSession() : null
if (cloud) window.addEventListener('storage', event => {
  if (storage === localStorage && (event.key === sessionKey || event.key === null)) {
    session = loadSession()
    if (!session) location.reload()
  }
})
export function signedIn() {
  return !cloud || !!session
}
export function signOut() {
  storage.removeItem(sessionKey)
  if (session)
    void fetch(url + '/auth/v1/logout?scope=local', {
      keepalive:true,
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + session.access_token },
    }).catch(() => {})
  session = null
}

let refreshing: Promise<void> | undefined
export async function login(
  credentials: { email: string; password: string } | { refresh_token: string },
  persist = false,
) {
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !key.startsWith('sb_publishable_'))
    throw Error('Check the Supabase URL and publishable key.')
  const grant = 'email' in credentials ? 'password' : 'refresh_token'
  const response = await fetch(url + '/auth/v1/token?grant_type=' + grant, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  })
  if (!response.ok) throw Error('Sign in again. Check your email and password.')
  const { access_token, refresh_token, expires_at } = await response.json()
  if (grant === 'password') {
    storage = persist ? localStorage : sessionStorage
    sessionStorage.removeItem(sessionKey)
  } else if (!session || !loadSession()) {
    throw Error('Signed out.')
  }
  session = { access_token, refresh_token, expires_at }
  storage.setItem(sessionKey, JSON.stringify(session))
}

async function remote(query: string, method = 'GET', data?: object) {
  if (session && session.expires_at < Date.now() / 1000 + 60) {
    refreshing ??= navigator.locks.request(sessionKey, async () => {
      session = loadSession()
      if (!session) throw Error('Signed out.')
      if (session.expires_at < Date.now() / 1000 + 60)
        await login({ refresh_token: session.refresh_token })
    }).finally(() => {
      refreshing = undefined
    })
    await refreshing
  }
  const res = await fetch(url + '/rest/v1/nocturne' + query, {
    method,
    cache: 'no-store',
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + session?.access_token,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: data ? JSON.stringify(data) : undefined,
  })
  if (!res.ok)
    throw Error(
      res.status === 401 ? 'Session expired. Sign in again.' : 'Could not reach the cloud workspace.',
    )
  return res.json()
}

export async function read(revision?: number): Promise<Snapshot | null> {
  if (cloud) {
    const changes = revision === undefined ? '' : '&revision=gt.' + revision
    const [row] = await remote('?select=revision,items' + changes)
    if (!row && revision === undefined) {
      throw Error('This account has no OwlPad workspace. Sign out and use the owner account.')
    }
    return row || null
  }
  const headers = new Headers({ 'X-OwlPad': '1' })
  if (revision !== undefined) headers.set('If-None-Match', '"' + revision + '"')
  const response = await fetch('/api/workspace', { headers, cache: 'no-store' })
  if (response.status === 304) return null
  if (!response.ok) throw Error('Local server unavailable.')
  return response.json()
}

export async function write({ items, revision }: Snapshot) {
  validate(items)
  const conflict = 'Another device saved changes. Review the latest copy and retry.'
  if (cloud) {
    const rows = await remote('?select=revision&revision=eq.' + revision, 'PATCH', {
      revision: revision + 1,
      items,
    })
    if (rows.length !== 1) throw Error(conflict)
  } else {
    const response = await fetch('/api/workspace', {
      method: 'PUT',
      headers: { 'X-OwlPad': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, revision }),
    })
    if (response.status === 409) throw Error(conflict)
    if (!response.ok) throw Error('Could not save. Check the local server and retry.')
  }
  return { revision: revision + 1, items }
}
