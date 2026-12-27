import { useEffect, useRef, useState, type ReactNode } from 'react'
import { entrySpaces, type Area, type Entry } from './store'
import { type Catalog } from './model'
import { Dropdown, TypeMenu } from './dropdown'
import { Icon } from './art'
import { RichNote } from './richNote'

export function Dialog({
  title,
  close,
  children,
  hideHeader = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  hideHeader?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label={title}
    >
      {!hideHeader && <header>
        <strong>{title}</strong>
        <button type="button" aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
      </header>}
      {children}
    </dialog>
  )
}

type EditorProps = {
  initial: Entry
  db: Catalog
  close: () => void
  save: (entry: Entry, ungroup?: boolean) => void
  busy: boolean
  error: string
}
export function Editor({ initial, db, close, save, busy, error }: EditorProps) {
  const [draft, setDraft] = useState(initial)
  const original = useRef(db.index.get(initial.id)).current
  const current = db.index.get(initial.id)
  const changed = JSON.stringify(current) !== JSON.stringify(original)
  const hasChildren = db.hasChildren(draft)
  const [ungroup, setUngroup] = useState(false)
  const listOn = hasChildren ? !ungroup : !!draft.list
  const choices = db.active.filter(
    (i) =>
      i.area === draft.area &&
      i.id !== draft.id &&
      !db.parents(i).some((p) => p.id === draft.id),
  )
  function patch(fields: Partial<Entry>) {
    setDraft((old) => ({ ...old, ...fields }))
  }
  function commit() {
    if (!draft.title.trim() || busy || changed) return
    const moved = draft.parent !== original?.parent || draft.area !== original?.area || draft.group !== original?.group
    save({ ...draft, list: listOn, done: draft.kind === 'task' && draft.done,
      order: moved ? undefined : draft.order, title: draft.title.trim(),
      label: draft.label?.trim() }, hasChildren && !listOn)
  }
  return (
    <Dialog title={original ? 'Edit Entry' : 'New Entry'} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          commit()
        }}
      >
        <input
          aria-label="Title"
          autoFocus
          placeholder="Title"
          className="titleInput"
          value={draft.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
        <div className="fields">
          <div className="field">Space
            <Dropdown name="Space" value={draft.area} options={entrySpaces}
              onChange={area=>patch({area:area as Area,parent:''})}/>
          </div>
          <div className="field">Type
            <TypeMenu kind={draft.kind} list={listOn} setKind={kind=>patch({kind})}
              toggle={()=>hasChildren ? setUngroup(!ungroup) : patch({list:!draft.list})}/>
          </div>
        </div>
        {hasChildren && !listOn && <p className="ungroup" role="status">
          Saving will move the subitems up one level, beside this entry.
        </p>}
        <div className="field">Inside
          <Dropdown name="Inside" value={draft.parent} onChange={parent=>patch({parent})}
            options={[{value:'',label:'Top Level'}, ...choices.map(i=>({
              value:i.id,label:[...db.parents(i),i].map(p=>p.title).join(' / ')
            }))]}/>
        </div>
        <label>
          Label
          <input
            value={draft.label || ''}
            onChange={(e) => patch({ label: e.target.value })}
          />
        </label>
        <div className="field">Notes
          <RichNote label="Notes" value={{note:draft.note ?? '',noteMarkup:draft.noteMarkup}}
            onChange={patch} onSave={commit} readOnly={busy}/>
        </div>
        {changed && (
          <div className="warning">
            This entry changed on another device. Copy your draft and reopen the entry before saving.
          </div>
        )}
        {error && <div className="warning">{error}</div>}
        <footer>
          {original && (
            <button
              type="button"
              aria-label="Move to History" title="Move to History" className="trash" disabled={busy || changed}
              onClick={() =>
                save({ ...original, archived: true })
              }
            >
              <Icon name="trash" size={21} />
            </button>
          )}
          <button className="primary" disabled={!draft.title.trim() || busy || changed}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </footer>
      </form>
    </Dialog>
  )
}
