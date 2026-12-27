import {useEffect, useState} from 'react'
import {Panorama} from './art'
import {scenes, artwork} from './scenes'

function preference(key:string, fallback:string) {
  try {return localStorage.getItem(key) || fallback} catch {return fallback}
}
function remember(key:string,value:string) {
  try {localStorage.setItem(key,value)} catch { /* private browsing */ }
}

function Centerpiece() {
  const [title,setTitle] = useState(()=>preference('owlpad-center','clock')==='title')
  const [now,setNow] = useState(()=>new Date())
  useEffect(()=>{
    const tick=()=>setNow(new Date())
    const timer=setInterval(tick,1000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
  },[])
  return <button className="centerpiece" title={title?'Show clock':'Show OwlPad'} onClick={()=>{
    remember('owlpad-center',title?'clock':'title')
    setTitle(!title)
  }}>
    {title ? <span className="wordmark">OWL<span>PAD</span></span> :
    <time dateTime={now.toISOString()}>
      {now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).split(' ')[0]}
      <small>{now.getHours()<12?'AM':'PM'}</small>
      <span>{now.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})}</span>
    </time>}
  </button>
}

export function Splash() {
  const [index,setIndex]=useState(()=>Math.max(0,scenes.indexOf(preference('owlpad-scene',scenes[0]))))
  const name = scenes[index]
  const src = artwork[name]
  return <>
    {src ? <div key={name} className="illustration" data-scene={name}>
      <picture>
        <source media="(max-aspect-ratio: 1/1)" srcSet={src.replace('.webp','-p.webp')}/>
        <img src={src} alt="" fetchPriority="high" decoding="async" />
      </picture>
    </div> : <Panorama/>}
    <Centerpiece/>
    <button className="scenePicker" aria-label="Next splash" title={scenes[index]+' · Next splash'} onClick={()=>{
      const next=(index+1)%scenes.length
      remember('owlpad-scene',scenes[next])
      setIndex(next)
    }}>
      <span aria-live="polite">{name}</span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="4"/><circle cx="8" cy="9" r="1.5"/>
        <path d="m3 17 5-4 3 2 5-6 6 7"/>
      </svg>
    </button>
  </>
}
