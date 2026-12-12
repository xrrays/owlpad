import {useId, useRef, useState, type ReactNode} from 'react'
import {Icon} from './art'

type Choice = string | {value:string; label:string}
type Props = {
  name: string
  value: string
  options: readonly Choice[]
  onChange: (value:string) => void
  caption?: string
  children?: ReactNode
  fontPreview?: (font:string) => void
}

export function Dropdown({name,value,options,onChange,caption,children,fontPreview}:Props) {
  const id = useId()
  const [expanded,setExpanded] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const anchor = useRef<HTMLButtonElement>(null)
  const choices = options.map(o => typeof o === 'string' ? {label:o,value:o} : o)
  const selected = choices.find(o => o.value === value)?.label ?? value
  function close() {
    menu.current?.hidePopover()
    anchor.current?.focus({preventScroll:true})
  }
  function position() {
    const panel = menu.current!, box = anchor.current!.getBoundingClientRect()
    const w = Math.min(innerWidth-20,Math.max(215,box.width))
    const up = innerHeight-box.bottom < Math.min(324,panel.scrollHeight+20) && box.top > innerHeight-box.bottom
    panel.style.width = w+'px'
    panel.style.left = Math.max(10,Math.min(innerWidth-w-10,fontPreview ? box.right-w : box.left))+'px'
    panel.style.maxHeight = Math.min(335,(up ? box.top : innerHeight-box.bottom)-16)+'px'
    panel.style.top = up ? 'auto' : box.bottom+6+'px'
    panel.style.bottom = up ? innerHeight-box.top+6+'px' : 'auto'
  }
  return <div className={fontPreview ? 'dropdown fonts' : 'dropdown'}>
    <button type="button" className="pick" aria-label={name} title={fontPreview ? name : selected}
      aria-controls={id} aria-expanded={expanded} aria-haspopup="menu" popoverTarget={id}
      ref={anchor} onKeyDown={e=>{
        if (['ArrowDown','ArrowUp'].includes(e.key)) {e.preventDefault();menu.current?.showPopover()}
      }}><span>{caption ?? selected}</span></button>
    <div className="fontMenu" popover="auto" ref={menu} id={id} role="menu" aria-label={name + ' Options'}
      onToggle={e=>{
        const visible = e.currentTarget.matches(':popover-open')
        setExpanded(visible)
        if (!visible) {fontPreview?.('');return}
        position()
        const target = menu.current!.querySelector<HTMLButtonElement>('[aria-checked=true]')
        target?.focus({preventScroll:true})
        target?.scrollIntoView({block:'nearest'})
      }}
      onPointerLeave={()=>fontPreview?.('')}
      onKeyDown={e=>{
        if (e.key === 'Escape') {e.preventDefault(); e.stopPropagation();close();return}
        const rows = [...e.currentTarget.querySelectorAll('button')]
        const i = rows.indexOf(document.activeElement as HTMLButtonElement)
        const index = ({ArrowUp:(i+rows.length-1)%rows.length,ArrowDown:(i+1)%rows.length,
          Home:0,End:rows.length-1} as Record<string,number>)[e.key]
        if (index !== undefined) {e.preventDefault();rows[index].focus()}
        else if (e.key.length === 1 && /\S/.test(e.key)) {
          const row = [...rows.slice(i+1),...rows.slice(0,i+1)].find(r=>r.innerText.toLowerCase().startsWith(e.key.toLowerCase()))
          row?.focus()
        }
      }}>
      {choices.map(o=><button type="button" key={o.value} role="menuitemradio"
        aria-checked={o.value===value} data-font={fontPreview ? o.value : undefined}
        onPointerEnter={()=>fontPreview?.(o.value)} onFocus={()=>fontPreview?.(o.value)}
        onClick={()=>{if (value !== o.value) onChange(o.value);close()}}>
        <span>{o.label}</span>{o.value===value && <Icon name="check" size={16}/>}
      </button>)}
      {children}
    </div>
  </div>
}

type TypeProps = {
  kind:string
  list:boolean
  setKind:(kind:'note'|'task')=>void
  toggle:()=>void
}

export function TypeMenu({kind,list,setKind,toggle}:TypeProps) {
  return <Dropdown name="Type" value={kind} caption={(kind==='task'?'Task':'Note')+(list?' + List':'')}
    options={[{value:'task',label:'Task'},{value:'note',label:'Note'}]}
    onChange={v=>setKind(v==='task'?'task':'note')}>
    <button className="listSwitch" type="button" role="menuitemcheckbox" aria-label="List"
      aria-checked={list} onClick={toggle}>
      List <span className="switchTrack"><i/></span>
    </button>
  </Dropdown>
}
