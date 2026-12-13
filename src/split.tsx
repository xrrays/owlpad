import {useRef, useState, type CSSProperties, type ReactNode} from 'react'

const key = 'owlpad-panel-width'
const clamp = (n:number) => Math.min(75, Math.max(25,n))

export function Split({children, detail, back}:{
  children:[ReactNode,ReactNode]; detail:boolean; back:()=>void
}) {
  const host = useRef<HTMLElement>(null)
  const [width,setWidth] = useState(()=>{
    try {return clamp(Number(localStorage.getItem(key)) || 50)} catch {return 50}
  })
  const latest = useRef(width)
  function resize(n:number,store=true) {
    const next = clamp(n)
    latest.current = next
    setWidth(next)
    if (store) try {localStorage.setItem(key,String(next))} catch { /* session only */ }
  }

  return <main ref={host} className="workspace" data-detail={detail} style={{'--left':width+'%'} as CSSProperties}>
    {children[0]}
    <button type="button" className="returnRail" aria-label="Back to list" onClick={back}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 5 8 12l7 7"/>
      </svg>
    </button>
    <div role="separator" aria-label="Panel Width" tabIndex={0} aria-orientation="vertical"
      aria-valuemin={25} aria-valuemax={75} aria-valuenow={Math.round(width)}
      title="Drag to Resize · Double-click to Reset" className="splitter"
      onPointerDown={e=>{
        if(e.button!==0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        e.preventDefault()
      }}
      onPointerMove={e=>{
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        const rect = host.current!.getBoundingClientRect()
        resize((e.clientX-rect.left)*100/rect.width,false)
      }}
      onLostPointerCapture={()=>resize(latest.current)}
      onDoubleClick={()=>resize(50)}
      onKeyDown={e=>{
        const next = {ArrowLeft:width-2,ArrowRight:width+2,Home:25,End:75,Enter:50}[e.key]
        if(next!==undefined){ e.preventDefault();resize(next) }
      }}/>
    {children[1]}
  </main>
}
