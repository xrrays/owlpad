import { useEffect, useRef, useState, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import {
  cloud,
  entrySpaces,
  type Area,
  login,
  read,
  signedIn,
  signOut,
  validate,
  write,
  type Snapshot,
  type Entry,
} from './store'
import { pages, catalog, newEntry, type Page } from './model'
import { Dialog, Editor } from './editor'
import { Splash } from './splash'
import { Journal, type JournalDraft } from './journal'
import { Icon } from './art'
import { Workspace } from './workspace'
import type { NoteDraft } from './richNote'
import { Consume, MediaEditor, saveMediaPlacement } from './consume'
import { Fonts } from './fonts'
import { Dropdown, TypeMenu } from './dropdown'
import './style.css'

function Brand() {
  return (
    <div className="brand">
      <img src="/icon.png?v=obsidian" alt="" />
      OwlPad
    </div>
  )
}

function Auth() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <main className="auth">
      <Brand />
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          setBusy(true)
          try {
            await login({ email: String(data.get('email')), password: String(data.get('password')) }, data.has('persist'))
            location.reload()
          } catch {
            setError('Could not sign in. Check your connection and credentials.')
            setBusy(false)
          }
        }}
      >
        <h1>Welcome Back</h1>
        <label>
          USERNAME
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          PASSWORD
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <label style={{flexDirection:'row',alignItems:'center'}}>
          <input type="checkbox" name="persist" style={{width:'auto'}} /> STAY SIGNED IN ON THIS DEVICE
        </label>
        {error && <p>{error}</p>}
        <button className="primary" disabled={busy}>
          SIGN IN
        </button>
      </form>
    </main>
  )
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Could not save.')
const phoneLayout = '(max-width: 740px), (max-width: 960px) and (max-height: 500px) and (pointer: coarse)'
function App() {
  const [phone, setPhone] = useState(() => matchMedia(phoneLayout).matches)
  useEffect(() => {
    const query = matchMedia(phoneLayout)
    const resize = () => setPhone(query.matches)
    query.addEventListener('change',resize)
    return () => query.removeEventListener('change',resize)
  },[])
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [error, setError] = useState('')
  const [offline, setOffline] = useState('')
  const [busy, setBusy] = useState(false)
  const [page, setPage] = useState<Page>('Now')
  const [settings, setSettings] = useState(false)
  const [draft, setDraft] = useState<Entry>()
  const [capture, setCapture] = useState('')
  const [space,setSpace] = useState<Area>('Notes')
  const [kind,setKind] = useState<'note'|'task'>('note')
  const [list,setList] = useState(false)
  const [notes, setNotes] = useState<Record<string, NoteDraft>>({})
  const [journalDrafts, setJournalDrafts] = useState<Record<string, JournalDraft>>({})
  const unsaved = !!capture || !!draft || Object.keys(notes).length > 0 || Object.keys(journalDrafts).length > 0
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])
  const [undo, setUndo] = useState<Snapshot>()
  const input = useRef<HTMLInputElement>(null)
  const current = useRef<Snapshot | undefined>(undefined)
  const writing = useRef(false)
  const db = useMemo(() => catalog(snapshot?.items || []), [snapshot])
  const isNow = page === 'Now'

  function accept(next: Snapshot) {
    current.current = next
    setSnapshot(next)
    setOffline('')
  }
  async function refresh() {
    if (writing.current) return
    const before = current.current
    try {
      const next = await read(before?.revision)
      if (writing.current || current.current !== before) return
      if (next) {
        validate(next.items)
        accept(next)
      }
      setOffline('')
    } catch (err) {
      setOffline(errorText(err))
    }
  }
  useEffect(() => {
    void refresh()
    const timer = setInterval(
      () => {
        if (!document.hidden) void refresh()
      },
      cloud ? 10000 : 3000,
    )
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [])
  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => setUndo(undefined), 5500)
    return () => clearTimeout(timer)
  }, [undo])
  function go(next: Page) {
    setPage(next)
    if (next === 'Search') requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.filter input')?.focus())
  }
  useEffect(() => {
    const shortcuts = (e: KeyboardEvent) => {
      if (draft || settings) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        go('Search')
      }
      if (
        e.key === '/' &&
        !(document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable) &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '')
      ) {
        e.preventDefault()
        go('Search')
      }
    }
    document.addEventListener('keydown', shortcuts)
    return () => document.removeEventListener('keydown', shortcuts)
  })
  async function save(items: Entry[], offerUndo = false) {
    if (!snapshot || writing.current) return false
    if (snapshot !== current.current) {
      setError('The list changed. Try again.')
      return false
    }
    writing.current = true
    setBusy(true)
    setError('')
    try {
      const next = await write({ items, revision: snapshot.revision })
      accept(next)
      setUndo(offerUndo ? snapshot : undefined)
      return true
    } catch (err) {
      setError('Unsaved. ' + errorText(err))
      return false
    } finally {
      writing.current = false
      setBusy(false)
      void refresh()
    }
  }
  async function change(item: Entry, offerUndo = false) {
    return save(db.update(item), offerUndo)
  }
  function edit(i: Entry) {
    setError('')
    setDraft(i)
  }
  function nav(link: Page) {
    return (
      <button key={link}
        aria-current={link === page ? 'page' : undefined} onClick={() => go(link)}>
        {link}
      </button>
    )
  }
  function logout() {
    signOut()
    location.reload()
  }
  function backup() {
    const data = JSON.stringify({ format: 'owlpad-1', items: snapshot?.items })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    a.download = 'owlpad-' + new Date().toISOString().slice(0, 10) + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  if (!snapshot)
    return (
      <main className="auth">
        <Brand />
        {offline ? (
          <>
            <p>{offline}</p>
            <button onClick={refresh}>Retry</button>
            {cloud && <button onClick={logout}>Sign Out</button>}
          </>
        ) : (
          <p>OPENING OWLPAD…</p>
        )}
      </main>
    )
  return (
    <>
      <header className="toolbar">
        <button className="logo" onClick={() => go('Now')} aria-label="OwlPad home">
          <img src="/icon.png?v=obsidian" alt="" />
        </button>
        {!phone && <nav aria-label="Main">{pages.map(nav)}</nav>}
        <div className="tools">
          <Fonts />
          <button title="Search (Ctrl K)" aria-label="Search" aria-current={page === 'Search' ? 'page' : undefined}
            onClick={() => go('Search')}><Icon name="Search" size={21} /></button>
          <button title="Settings" aria-label="Settings" onClick={() => setSettings(true)}>
            <Icon name="settings" size={21} />
          </button>
        </div>
      </header>
      {isNow ? (
        <main className="hero">
          <Splash />
          <form className="capture" onSubmit={async e => {
            e.preventDefault()
            if (!capture.trim()) return
            if (await change({...newEntry(space),kind,list,title:capture.trim()},true)) {
              setCapture('')
              input.current?.focus()
            }
          }}>
            <input aria-label="Quick Add" ref={input} value={capture} readOnly={busy}
              enterKeyHint="send" onChange={e => setCapture(e.target.value)}
              placeholder={kind==='task' ? 'Add a Task' : 'Add a Note'}/>
            <Dropdown name="Space" value={space} options={entrySpaces} onChange={v=>setSpace(v as Area)}/>
            <TypeMenu kind={kind} list={list} setKind={setKind} toggle={()=>setList(!list)}/>
          </form>
        </main>
      ) : page === 'Consume' ? (
        <Consume db={db} edit={edit} save={save} busy={busy}/>
      ) : page === 'Journal' ? (
        <Journal db={db} busy={busy} save={save} phone={phone} drafts={journalDrafts}
          setDraft={(date, value) => setJournalDrafts(previous => {
            const next = {...previous}
            if (value) next[date] = value
            else delete next[date]
            return next
          })}/>
      ) : (
        <Workspace key={page} page={page} db={db} edit={edit} change={change} save={save} busy={busy} notes={notes}
          setNote={(id, value) => setNotes(previous => {
            const next = {...previous}
            if (value) next[id] = value
            else delete next[id]
            return next
          })}/>
      )}
      {phone && <nav className="bottomSpaces" aria-label="Main">{pages.map(nav)}</nav>}
      {offline && <div className="warning" role="alert">
        {offline} <button onClick={refresh}>Reconnect</button>
        {cloud && <button onClick={logout}>Sign Out</button>}
      </div>}
      {error && !draft && !settings && <div className="warning" role="alert">
        {error}<button onClick={() => setError('')}>Dismiss</button>
      </div>}
      {draft?.kind === 'media' && (
        <MediaEditor initial={draft} db={db} busy={busy} error={error}
          close={() => {setDraft(undefined);setError('')}}
          save={async (item,beforeId) => { if (await save(saveMediaPlacement(db,item,beforeId),true)) setDraft(undefined) }}/>
      )}
      {draft && draft.kind !== 'media' && (
        <Editor
          initial={draft}
          db={db}
          busy={busy}
          error={error}
          close={() => {
            setDraft(undefined)
            setError('')
          }}
          save={async (item, ungroup) => {
            if (await save(db.update(item, ungroup), true)) {
              if (isNow) setCapture('')
              setDraft(undefined)
            }
          }}
        />
      )}
      {settings && (
        <Dialog
          title="Settings"
          close={() => {
            setSettings(false)
            setError('')
          }}
        >
          <div className="preferences">
            <p>{cloud ? 'Cloud' : 'Local'} &middot; {snapshot.items.length} entries</p>
            <button className="primary" onClick={backup}>
              Download JSON Backup
            </button>
            {!snapshot.items.length && (
              <label>
                Restore into this empty workspace
                <input
                  type="file"
                  accept=".json"
                  disabled={busy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    try {
                      const data = JSON.parse(await file.text())
                      if (!['nocturne-1', 'owlpad-1'].includes(data.format)) throw Error()
                      if (await save(validate(data.items))) setSettings(false)
                    } catch {
                      setError('Choose a valid OwlPad backup.')
                    }
                  }}
                />
              </label>
            )}
            {error && <p>{error}</p>}
            {cloud && <button onClick={logout}>Sign Out</button>}
          </div>
        </Dialog>
      )}
      {undo && snapshot.revision === undo.revision + 1 && !draft && (
        <div className="toast" role="status">
          <span><Icon name="check" size={20}/>SAVED</span>
          <button disabled={busy} onClick={() => save(undo.items)}>
            UNDO
          </button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(signedIn() ? <App /> : <Auth />)
