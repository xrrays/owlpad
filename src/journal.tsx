import { Fragment, useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { Icon } from './art'
import { Dialog } from './editor'
import { type Catalog } from './model'
import { RichNote, sameNote, type NoteValue } from './richNote'
import { dateKey, daysInMonth, formatDay, fullDay, journalId, localDay, monthNames } from './journalDate'
import type { Entry } from './store'
import './journal.css'

const firstYear = 2026
const scores = [1,2,3,4,5]
const moods = ['Unlogged','AWFUL','INDIFFERENT','GOOD','POSITIVE','CORE']
type DayValue = NoteValue & {rating?: number}
export type JournalDraft = DayValue & {original: DayValue}

function valueOf(item?: Entry): DayValue {
  return {rating:item?.rating,note:item?.note ?? '',noteMarkup:item?.noteMarkup}
}
function sameDay(a: DayValue, b: DayValue) {
  return a.rating === b.rating && sameNote(a,b)
}
function avg(entries: Entry[]) {
  return entries.length ? entries.reduce((sum, item) => sum + item.rating!,0)/entries.length : undefined
}

function YearStats({entries,year}: {entries: Entry[];year:number}) {
  const total = Array.from({length:12},(_,m)=>daysInMonth(year,m+1)).reduce((a,b)=>a+b,0)
  const mean = avg(entries)
  const positive = entries.filter(item => item.rating! >= 4).length
  return <div className="journalSummary" aria-label="Year summary">
    <div><span>AVERAGE</span><strong>{mean?.toFixed(1) ?? '—'}<small>/5</small></strong></div>
    <div><span>DAYS LOGGED</span><strong>{entries.length}<small>/{total}</small></strong></div>
    <div title="Percentage of logged days rated 4/5 or 5/5"><span>RATED 4–5/5</span><strong>{entries.length ? Math.round(positive/entries.length*100)+'%' : '—'}</strong></div>
  </div>
}

function Statistics({entries}: {entries: Entry[]}) {
  const monthStats = monthNames.map((name,i)=>{
    const days = entries.filter(item => Number(item.journalDate!.slice(5,7)) === i+1)
    return {name,count:days.length,average:avg(days)}
  })
  const rated = monthStats.filter(m => m.average !== undefined)
  const best = rated.length ? Math.max(...rated.map(m=>m.average!)) : undefined
  const lowest = rated.length ? Math.min(...rated.map(m=>m.average!)) : undefined
  const counts = scores.map(n=>entries.filter(i=>i.rating===n).length)
  return <section className="journalStats" aria-label="Year statistics">
    <h3>MONTHLY AVERAGE</h3>
    <div className="monthChart" aria-label="Average rating by month">
      {monthStats.map(m=><div key={m.name} title={m.name+': '+(m.average?.toFixed(1) ?? 'Unlogged')+' ('+m.count+' days)'}>
        <span>{m.average?.toFixed(1) ?? '—'}</span>
        <div className="monthTrack"><i style={{height:(m.average ?? 0)*20+'%'}} data-score={m.average ? Math.round(m.average) : 0}/></div>
        <small>{m.name}</small>
      </div>)}
    </div>
    {!!rated.length && <div className="monthExtremes">
      <span>BEST <b>{rated.filter(m=>m.average===best).map(m=>m.name).join(', ')} · {best?.toFixed(1)}</b></span>
      <span>LOWEST <b>{rated.filter(m=>m.average===lowest).map(m=>m.name).join(', ')} · {lowest?.toFixed(1)}</b></span>
    </div>}
    <h3>RATING DISTRIBUTION</h3>
    <div className="ratingDistribution">
      {scores.slice().reverse().map(n=><div className="ratingDistRow" key={n}>
        <span>{n}/5</span><div className="ratingDistTrack"><i data-score={n} style={{width:entries.length ? counts[n-1]/entries.length*100+'%' : '0%'}}/></div><span>{counts[n-1]}</span>
      </div>)}
    </div>
  </section>
}

type Props = {
  db: Catalog
  busy: boolean
  phone: boolean
  drafts: Record<string, JournalDraft>
  setDraft: (date: string, value?: JournalDraft) => void
  save: (items: Entry[], undo: boolean) => Promise<boolean>
}

export function Journal({db,busy,phone,drafts,setDraft,save}:Props) {
  const [today,setToday] = useState(localDay)
  const [selected,select] = useState(today)
  const [detail,setDetail] = useState(false)
  const [confirmClear,setConfirmClear] = useState(false)
  const [query,setQuery] = useState('')
  const [highlight,setHighlight] = useState<number | null>(null)
  const year = Number(selected.slice(0,4)), currentYear = Number(today.slice(0,4))
  useEffect(()=>{
    const update=()=>setToday(localDay())
    const timer=setInterval(update,60000)
    document.addEventListener('visibilitychange',update)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}
  },[])
  // A device may have changed time zones while the app was open.
  useEffect(()=>{if (selected > today) select(today)},[today,selected])
  const entries = useMemo(()=>db.journal.filter(i=>i.journalDate?.startsWith(year+'-')),[db,year])
  const days = useMemo(()=>new Map(entries.map(i=>[i.journalDate!,i])),[entries])
  const item = days.get(selected)
  const saved = valueOf(item)
  const pending = drafts[selected]
  const value = pending ?? saved
  const conflict = !!pending && !sameDay(pending.original,saved)
  const dirty = !!pending
  const text = query.trim().toLowerCase()
  const matches = text ? entries.filter(i=>(i.note ?? '').toLowerCase().includes(text) ||
    i.journalDate!.includes(text) || fullDay(i.journalDate!).toLowerCase().includes(text))
    .sort((a,b)=>b.journalDate!.localeCompare(a.journalDate!)) : []
  const blocked = busy || conflict || selected > today

  function choose(date:string, openDetail = true) {
    if (date > today) return
    select(date)
    if (openDetail) setDetail(true)
  }
  function changeYear(next:number) {
    if (next<firstYear || next>currentYear) return
    const last = db.journal.filter(i=>i.journalDate?.startsWith(next+'-') && i.journalDate<=today)
      .map(i=>i.journalDate!).sort().at(-1)
    choose(next===currentYear ? today : last ?? dateKey(next,1,1),false)
    setDetail(false)
  }
  function update(fields: Partial<DayValue>) {
    if (blocked) return
    const next = {...value,...fields,original:pending?.original ?? saved}
    setDraft(selected,sameDay(next,saved) ? undefined : next)
  }
  async function commit() {
    if (blocked || !dirty || value.rating === undefined) return
    const entry:Entry = {id:journalId(selected),title:selected,exactTitle:true,area:'Journal',
      parent:'',kind:'note',journalDate:selected,rating:value.rating,note:value.note,noteMarkup:value.noteMarkup}
    if (await save(db.update(entry),true)) setDraft(selected)
  }
  async function clear() {
    if (blocked || !item) return
    if (await save([...db.index.values()].filter(i=>i.id!==item.id),true)) {
      setDraft(selected)
      setConfirmClear(false)
    }
  }
  function cellKey(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const [y,m,d] = date.split('-').map(Number)
    let target:string | undefined
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const next = new Date(y,m-1+(event.key==='ArrowLeft'?-1:1),1,12)
      target = dateKey(next.getFullYear(),next.getMonth()+1,Math.min(d,daysInMonth(next.getFullYear(),next.getMonth()+1)))
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      target = localDay(new Date(y,m-1,d+(event.key==='ArrowUp'?-1:1),12))
    }
    if (!target || target > today || !target.startsWith(year+'-')) return
    event.preventDefault()
    choose(target,false)
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[data-journal-date="'+target+'"]')?.focus())
  }

  const analytics = <>
    <Statistics entries={entries}/>
    <div className="journalSearch">
        <div className="filter"><Icon name="Search" size={18}/><input type="search" aria-label="Search journal year" placeholder="Search This Year" value={query} onChange={e=>setQuery(e.target.value)}/></div>
        {text && <div className="journalMatches">
          {matches.length ? matches.map(i=><button key={i.id} onClick={()=>choose(i.journalDate!)}>
            <strong>{formatDay(i.journalDate!,{month:'short',day:'numeric'})}</strong>
            <span>{i.note || 'No notes'}</span><i data-score={i.rating}>{i.rating}/5</i>
          </button>) : <p>No matches</p>}
        </div>}
      </div>
  </>

  return <main className="journal" data-phone={phone} data-detail={detail}>
    <section className="journalCalendar" aria-label="Year in Pixels">
      <header className="journalHeader">
        <div>
          <span className="journalEyebrow">YEAR IN PIXELS</span>
          <div className="journalYear">
            <button aria-label="Previous year" disabled={year<=firstYear} onClick={()=>changeYear(year-1)}><Icon name="next" size={20}/></button>
            <h1>{year}</h1>
            <button aria-label="Next year" disabled={year>=currentYear} onClick={()=>changeYear(year+1)}><Icon name="next" size={20}/></button>
          </div>
        </div>
        <button className="journalToday" onClick={()=>choose(today)}>TODAY</button>
      </header>
      <div className="pixelGrid" role="group" aria-label={year+' daily ratings'}>
        <span className="dayAxis"/>
        {monthNames.map(name=><span key={name} className="monthAxis">{name}</span>)}
        {Array.from({length:31},(_,d)=>d+1).map(d=><Fragment key={d}>
          <span className="dayAxis">{d}</span>
          {Array.from({length:12},(_,m)=>m+1).map(m=>{
            if (d > daysInMonth(year,m)) return <span key={m} className="pixelVoid"/>
            const date = dateKey(year,m,d), entry = days.get(date), future = date > today
            const rating = entry?.rating ?? 0, draft = drafts[date]
            return <button type="button" className="pixel" key={m} data-journal-date={date}
              data-score={rating} data-highlight={highlight===null ? undefined : !future && rating===highlight ? 'match' : 'dim'} data-today={date===today} data-draft={!!draft} data-future={future}
              aria-label={fullDay(date)+', '+(rating ? rating+'/5' : future ? 'Future day' : 'Unlogged')}
              title={fullDay(date)+(rating ? ' · '+rating+'/5' : '')}
              aria-pressed={selected===date} disabled={future} tabIndex={selected===date ? 0 : -1}
              onClick={()=>choose(date)} onKeyDown={e=>cellKey(e,date)}/>
          })}
        </Fragment>)}
      </div>
      <div className="pixelLegend" aria-label="Rating legend">
        {[1,2,3,4,5,0].map(n=><button key={n} type="button" aria-pressed={highlight===n}
          aria-label={n ? 'Highlight '+n+'/5 days' : 'Highlight unlogged days'}
          onClick={()=>setHighlight(old=>old===n ? null : n)}>
          <i data-score={n}/>{n ? n : 'Unlogged'}
        </button>)}
      </div>
      <YearStats year={year} entries={entries}/>
      {phone && analytics}
    </section>
    <section className="journalSide" aria-label="Daily journal and statistics">
      <div className="journalDay">
        <header className="dayHeader">
          {phone && <button className="journalReturn" aria-label="Back to calendar" onClick={()=>setDetail(false)}><Icon name="back" size={22}/></button>}
          <div>
            <span className="journalEyebrow">{selected===today ? 'TODAY · ' : ''}{formatDay(selected,{weekday:'long'}).toUpperCase()}</span>
            <h2>{formatDay(selected,{month:'long',day:'numeric',year:'numeric'})}</h2>
          </div>
          {value.rating!==undefined && <strong className="dayScore" data-score={value.rating}>{value.rating}<small>/5</small></strong>}
        </header>
        <div className="journalRating" role="group" aria-label="Daily rating">
          {scores.map(n=><button key={n} type="button" data-score={n} disabled={blocked} aria-label={'Rate day '+n+' out of 5'}
            aria-pressed={value.rating===n} title={moods[n]} onClick={()=>update({rating:n})}>
            <b>{n}</b><small>{moods[n]}</small>
          </button>)}
        </div>
        <div className="journalWriting">
          <h3>Today I:</h3>
          <RichNote key={selected} label="Today I" value={value} onChange={update} onSave={commit} readOnly={blocked}/>
        </div>
        {conflict && <div className="journalConflict" role="alert">This day changed on another device. Copy your draft if needed, then reload the saved day.
          <button onClick={()=>setDraft(selected)}>Reload day</button>
        </div>}
        <footer className="journalActions">
          {item && <button className="journalClear" disabled={blocked} title="Clear day" aria-label="Clear day" onClick={()=>setConfirmClear(true)}><Icon name="trash" size={19}/></button>}
          <span>{dirty ? 'UNSAVED' : item ? 'SAVED' : 'UNLOGGED'}</span>
          {dirty && <button className="journalDiscard" disabled={busy} onClick={()=>setDraft(selected)}>DISCARD</button>}
          <button className="primary" disabled={blocked || !dirty || !value.rating} onClick={commit}>SAVE</button>
        </footer>
      </div>
      {!phone && <>{analytics}</>}
    </section>
    {confirmClear && <Dialog title="Clear Journal Day?" close={()=>setConfirmClear(false)}>
      <div className="preferences"><p>Remove the rating and notes for {formatDay(selected,{month:'long',day:'numeric',year:'numeric'})}?</p>
        <button className="primary" disabled={blocked} onClick={clear}>CLEAR DAY</button>
        <button onClick={()=>setConfirmClear(false)}>CANCEL</button>
      </div>
    </Dialog>}
  </main>
}
