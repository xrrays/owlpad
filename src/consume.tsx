import { useEffect, useRef, useState } from 'react'
import { Icon } from './art'
import { Dialog } from './editor'
import { newEntry, type Catalog } from './model'
import { ordered, rearrange, useReorder, type Drop } from './reorder'
import { genres, hasSubgenre, type Entry } from './store'
import {Dropdown} from './dropdown'
import './consume.css'
import { RichNote } from './richNote'

const categoryIcons = ['anime', 'film', 'television', 'cartoons', 'movies', 'animated', 'games'] as const
const scores = Array.from({length: 10}, (_, i) => i + 1)
const byTitle = new Intl.Collator('en', {numeric:true, sensitivity:'base'})

function Diamond({decorative = false}: {decorative?: boolean}) {
  return <span className="diamond" role="img" aria-hidden={decorative} aria-label="100% Complete"/>
}

type Props = {
  db: Catalog
  busy: boolean
  edit: (item: Entry) => void
  save: (items: Entry[], undo: boolean) => Promise<boolean>
}

export function Consume({db, busy, edit, save}: Props) {
  const [group, setGroup] = useState(genres[0])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const [sort, setSort] = useState('Score')
  const [score, setScore] = useState<number>()
  const board = useRef<HTMLDivElement>(null)
  const titles = db.active.filter(item => item.kind === 'media')
  const category = ordered(titles.filter(item => item.group === group),'order',true)
  const rated = category.filter(item => item.rating)
  const filters: Record<string,Entry[]> = {
    All: category,
    Rated: rated,
    Backlog: category.filter(i => !i.rating),
    'Next Up': category.filter(i => i.watching),
  }
  if (hasSubgenre(group)) {
    filters.Superhero = category.filter(i=>i.superhero)
    filters['Non-Superhero'] = category.filter(i=>!i.superhero)
  }
  if (group === 'Games') filters['100%'] = category.filter(i => i.completedGame)
  const byGenre = filter==='Superhero' || filter==='Non-Superhero'
  const sample = byGenre ? filters[filter].filter(i=>i.rating) : rated
  const average = sample.length ? (sample.reduce((sum,i) => sum + i.rating!,0)/sample.length).toFixed(1) : '—'
  const distribution = scores.map(n => sample.filter(item => item.rating === n).length)
  const peak = Math.max(1,...distribution)
  const text = query.trim().toLowerCase()
  const visible = filters[filter].filter(item => (score === undefined || item.rating === score) &&
    [item.title,item.note,item.label].join(' ').toLowerCase().includes(text))
  const custom = sort !== 'A–Z'
  if (sort === 'A–Z') visible.sort((a,b) => byTitle.compare(a.title,b.title))
  const bands = sort === 'Score'
    ? [...scores.slice().reverse(), 0].map(n => ({n, items:visible.filter(i => (i.rating || 0) === n)}))
    : [{n:-1, items:visible}]
  useEffect(() => { board.current?.scrollTo(0,0) }, [group,query,sort,filter,score])

  function allowed({from,to,position}: Drop) {
    const a = db.index.get(from), b = db.index.get(to)
    return !!a && !!b && a !== b && !busy && custom && position !== 'inside' &&
      category.includes(a) && category.includes(b) &&
      (sort !== 'Score' || (a.rating || 0) === (b.rating || 0))
  }
  function move(drop: Drop) {
    if (!allowed(drop)) return
    const a = db.index.get(drop.from)!, b = db.index.get(drop.to)!
    void save(rearrange([...db.index.values()],category,'order','',a,b,drop.position),true)
  }
  const {drag,...handlers} = useReorder(board,allowed,move)

  function tile(item: Entry, index: number, siblings: Entry[]) {
    return <button key={item.id} title={item.title} type="button" className="mediaTile" data-entry={item.id}
      data-movable={custom && !busy} data-drop={drag?.drop?.to === item.id ? drag.drop.position : undefined}
      data-dragging={drag?.id === item.id} onClick={() => edit(item)}
      onKeyDown={e => {
        if (!custom || !e.altKey || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return
        e.preventDefault()
        const up = e.key === 'ArrowUp' || e.key === 'ArrowLeft'
        const target = siblings[index + (up ? -1 : 1)]
        if (target) move({from:item.id,to:target.id,position:up?'before':'after'})
      }}>
      {custom && !busy && <span className="mediaGrip" aria-hidden="true">
        <svg viewBox="0 0 12 18" width="12" height="18" fill="currentColor">
          {[3,9,15].map(y=><g key={y}><circle cx="3" cy={y} r="1.4"/><circle cx="9" cy={y} r="1.4"/></g>)}
        </svg>
      </span>}
      <span className="mediaName">{item.title}</span>
      {item.superhero && !byGenre && <span title="Superhero" className="heroMark" aria-label="Superhero"><Icon name="mask" size={17}/></span>}
      {item.watching && <span className="inProgress" title="Next Up" aria-label="Next Up">
        <Icon name="watching" size={17}/></span>}
      {item.completedGame && <Diamond/>}
      {item.note && <Icon name="Notes" size={15}/>}
      {sort !== 'Score' && <strong>{item.rating ?? '—'}</strong>}
    </button>
  }

  return <main className="consume">
    <div className="categories joined" role="group" aria-label="Media Categories">
      {genres.map((genre,i) => <button key={genre} aria-pressed={group === genre}
        aria-label={genre.toUpperCase()} onClick={() => {
          setGroup(genre); setQuery(''); setFilter('All'); setScore(undefined)
        }}>
        <Icon name={categoryIcons[i]} size={21}/><span>{genre.toUpperCase()}</span>
        <small>{titles.filter(item => item.group === genre).length}</small>
      </button>)}
    </div>
    <div className="mediaTools">
      <div key={group} className="mediaFilters joined">
        {Object.entries(filters).map(([name,items]) => <button key={name}
          aria-pressed={filter === name} onClick={() => {setFilter(name);setScore(undefined)}}>
          {name === '100%' && <Diamond decorative/>}
          {name === 'Next Up' && <Icon name="watching" size={16}/>}
          {name.toUpperCase()} <small>{items.length}</small>
        </button>)}
      </div>
      <div className="distribution">
        <b title="Average Rating">{average}<small> avg</small></b>
        {distribution.map((count,i) => <button key={i} disabled={!count}
          title={(i+1) + '/10 · ' + count + ' titles'} aria-label={'Show score ' + (i+1)}
          aria-pressed={score === i+1} onClick={() => {
            setScore(score === i+1 ? undefined : i+1);if(!byGenre)setFilter('All')
          }}>
          <svg viewBox="0 0 10 32" aria-hidden="true">
            <rect x="1" y={30 - 28*count/peak} height={2 + 28*count/peak} width="8" rx="1.5"/>
          </svg>
        </button>)}
      </div>
      <div className="mediaCommands">
        <div className="filter"><Icon name="Search" size={17}/>
          <input type="search" aria-label="Search Titles" placeholder="Search" value={query}
            onChange={e => setQuery(e.target.value)}/>
        </div>
        <Dropdown name="Sort Titles" value={sort} options={['Score','A–Z','Manual']} onChange={setSort}/>
        <button className="addItem" onClick={() => edit(newEntry('Consume','',group))}>
          <Icon name="plus" size={21}/>Add Title
        </button>
      </div>
    </div>
    {score && <button className="scoreReset" onClick={() => setScore(undefined)}>
      {score}/10 <Icon name="close" size={14}/></button>}
    <div className="board" ref={board} {...handlers} data-moving={!!drag}>
      {bands.filter(b => b.items.length).map(({n,items}) => <section className="band" key={n}
        aria-label={n > 0 ? n+'/10' : n === 0 ? 'Backlog' : sort}>
        <div className="bandScore">
          {n > 0 ? <strong>{n}<small>/10</small></strong> :
            <b>{n === 0 ? 'Backlog' : sort === 'Manual' ? 'Manual' : 'A–Z'}</b>}
          <small>{items.length} {items.length === 1 ? 'title' : 'titles'}</small>
        </div>
        <div className="tiles">{items.map(tile)}</div>
      </section>)}
      {!visible.length && <p className="empty">{text ? 'No Matches' : 'No Titles'}</p>}
    </div>
  </main>
}

type EditProps = Pick<Props,'db'|'busy'> & {
  initial: Entry
  close: () => void
  save: (item: Entry, beforeId?: string | null) => void
  error: string
}

// Keep the category-wide order as the canonical sequence. Moving within it preserves
// the relative order of every other tier, including titles outside the current filter.
export function saveMediaPlacement(db: Catalog, item: Entry, beforeId?: string | null) {
  const updated = db.update(item)
  if (beforeId === undefined || item.archived) return updated
  const category = ordered(updated.filter(i => i.kind === 'media' && !i.archived &&
    i.group === item.group),'order',true)
  const source = category.find(i=>i.id===item.id)!
  const peers = category.filter(i=>i.id!==item.id && (i.rating || 0)===(item.rating || 0))
  const before = peers.find(i=>i.id===beforeId)
  const target = before ?? peers.at(-1)
  return target ? rearrange(updated,category,'order','',source,target,before?'before':'after') : updated
}

export function MediaEditor({initial,db,busy,close,save,error}:EditProps) {
  const [entry,setEntry] = useState(initial)
  const original = useRef(db.index.get(entry.id)).current
  const changed = JSON.stringify(original) !== JSON.stringify(db.index.get(entry.id))
  const games = entry.group === 'Games'
  const blocked = busy || changed
  const [placement,setPlacement] = useState<string>()
  const sameTier = !!original && original.group === entry.group &&
    (original.rating || 0) === (entry.rating || 0)
  const tier = ordered(db.active.filter(i=>i.kind==='media' && i.group===entry.group &&
    (i.rating || 0)===(entry.rating || 0)),'order',true)
  const peers = tier.filter(i=>i.id!==entry.id)
  const currentRank = tier.findIndex(i=>i.id===entry.id)+1
  const options = [
    ...(sameTier ? [{value:'keep',label:'Keep Current Position ('+currentRank+')'}] : []),
    ...peers.map((i,n)=>({value:'before:'+i.id,label:(n+1)+' · Before '+i.title})),
    {value:'last',label:'Bottom of Tier ('+(peers.length+1)+')'},
  ]
  const choice = options.some(o=>o.value===placement) ? placement! : sameTier ? 'keep' : 'last'
  const patch = (values: Partial<Entry>) => {
    if (('group' in values && values.group!==entry.group) ||
        ('rating' in values && values.rating!==entry.rating)) setPlacement(undefined)
    setEntry(old => ({...old,...values}))
  }
  return <Dialog title={original ? 'Edit Title' : 'Add Title'} close={close}>
    <form className="mediaForm" onSubmit={e => {
      e.preventDefault()
      if (entry.title.trim() && !blocked) save({...entry,title:entry.title.trim(),
        order:entry.group === original?.group ? entry.order : undefined,
        superhero:hasSubgenre(entry.group) ? !!entry.superhero : undefined,
        completedGame:games ? entry.completedGame : undefined},
        choice==='keep' ? undefined : choice==='last' ? null : choice.slice('before:'.length))
    }}>
      <div className="mediaTitle">
        <input className="titleInput" autoFocus aria-label="Title" placeholder="Title" value={entry.title}
          onChange={e => patch({title:e.target.value})}/>
      </div>
      <div className="fields">
        <div className="field">Category
          <Dropdown name="Category" value={entry.group!} options={genres} onChange={group=>patch({group})}/>
        </div>
        <button className="nextToggle" type="button" aria-label="NEXT UP" title="Next Up" aria-pressed={!!entry.watching} onClick={() => patch({watching:!entry.watching})}>
          <Icon name="watching" size={21}/>
        </button>
        {hasSubgenre(entry.group) && <div className="field">Genre
          <Dropdown name="Genre" value={entry.superhero?'Superhero':'Non-Superhero'}
            options={['Superhero','Non-Superhero']} onChange={genre=>patch({superhero:genre==='Superhero'})}/>
        </div>}
      </div>
      <div className="scoreLabel">Rating
        <button type="button" aria-pressed={!entry.rating} onClick={() => patch({rating:undefined})}>Backlog</button>
      </div>
      <div className="scorePicker" role="group" aria-label="Rating">
        {scores.map(n => <button key={n} type="button" aria-label={'Rate '+n+' out of 10'}
          aria-pressed={entry.rating === n} onClick={() => patch({rating:n})}>{n}</button>)}
      </div>
      {peers.length > 0 && <div className="field tierPosition">Position {entry.rating ? 'in '+entry.rating+'/10' : 'in Backlog'}
        <Dropdown name="Tier Position" value={choice} options={options} onChange={setPlacement}/>
      </div>}
      {games && <div className="toggles"><button type="button" aria-pressed={!!entry.completedGame}
        onClick={() => patch({completedGame:!entry.completedGame})}><Diamond decorative/>100% Complete</button></div>}
      <div className="field">Review
        <RichNote label="Review" value={{note:entry.note ?? '',noteMarkup:entry.noteMarkup}}
          onChange={patch} readOnly={busy}/>
      </div>
      {(error || changed) && <p className="warning">{changed ? 'This title changed elsewhere. Reopen it before saving.' : error}</p>}
      <footer>
        {original && <button type="button" className="trash" aria-label="Move to History" title="Move to History" disabled={blocked} onClick={() => save({...original,archived:true})}>
          <Icon name="trash" size={21}/>
        </button>}
        <button className="primary" disabled={blocked || !entry.title.trim()}>Save</button>
      </footer>
    </form>
  </Dialog>
}
