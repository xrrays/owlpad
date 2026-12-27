import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import './richNote.css'

export type NoteValue = {note: string; noteMarkup?: string}
export type NoteDraft = NoteValue & {original: NoteValue}
export function sameNote(a: NoteValue, b: NoteValue) {
  return a.note === b.note && a.noteMarkup === b.noteMarkup
}

// Only rebuild known formatting nodes. Never attach imported HTML, attributes, URLs or styles.
const allowed = new Set(['B','I','EM','STRONG','U','BR','DIV','P','UL','LI','FONT'])
function clean(source: Node) {
  const fragment = document.createDocumentFragment()
  function copy(from:Node, dest:Node, depth:number) {
    for (const child of from.childNodes) {
      if (child.nodeType === Node.TEXT_NODE || depth > 64) {
        dest.appendChild(document.createTextNode(child.textContent || ''))
      } else if (child instanceof Element) {
        if (!allowed.has(child.tagName)) {
          copy(child,dest,depth+1)
          continue
        }
        const el = document.createElement(child.tagName.toLowerCase())
        const size = child.getAttribute('size')
        if (el.tagName==='FONT' && size && /^[235]$/.test(size)) el.setAttribute('size',size)
        copy(child,el,depth+1)
        dest.appendChild(el)
      }
    }
  }
  copy(source,fragment,0)
  return fragment
}

const controls = [
  ['Bold','bold','B'], ['Italic','italic','I'], ['Underline','underline','U'],
  ['Small','fontSize','A','2'], ['Normal','fontSize','A','3'], ['Large','fontSize','A','5'],
  ['Bullet list','insertUnorderedList','\u2022'], ['Outdent','outdent','\u2190'], ['Indent','indent','\u2192'],
] as const

type Props = {
  label:string
  value:NoteValue
  onChange:(next:NoteValue)=>void
  readOnly?:boolean
  onSave?:()=>void
}

export function RichNote({label,value,onChange,readOnly,onSave}:Props) {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef<NoteValue | null>(null)
  const selection = useRef<Range | null>(null)
  const gesture = useRef<{x:number;y:number;line:HTMLElement} | null>(null)
  const [pressed,setPressed] = useState<string[]>([])
  useLayoutEffect(()=>{
    const box = ref.current!
    if (last.current && sameNote(last.current,value)) return
    if (value.noteMarkup) {
      const inert = document.createElement('template')
      inert.innerHTML = value.noteMarkup
      box.replaceChildren(clean(inert.content))
    } else {
      box.replaceChildren()
      if (value.note) for (const line of value.note.split(/\r?\n/)) {
        const block = document.createElement('div')
        block.append(line || document.createElement('br'))
        box.append(block)
      }
    }
    selection.current = null
    last.current = value
  },[value.note,value.noteMarkup])

  function remember() {
    const sel = window.getSelection()
    if (!sel?.rangeCount || !ref.current?.contains(sel.getRangeAt(0).commonAncestorContainer)) return
    selection.current = sel.getRangeAt(0).cloneRange()
    const active:string[] = []
    for (const [name,cmd,,size] of controls) {
      if (size ? document.queryCommandValue(cmd)===size : document.queryCommandState(cmd)) active.push(name)
    }
    setPressed(active)
  }
  useEffect(()=>{
    document.addEventListener('selectionchange',remember)
    return ()=>document.removeEventListener('selectionchange',remember)
  },[])
  function emit() {
    if (readOnly) return
    const el = ref.current!
    const note = el.innerText.replace(/\u00a0/g,' ')
    const safe = document.createElement('div')
    safe.append(clean(el))
    const next = {note, noteMarkup:safe.querySelector('b,strong,u,i,em,font,ul') ? safe.innerHTML : undefined}
    if (last.current && sameNote(last.current,next)) return
    last.current = next
    onChange(next)
  }
  function run(cmd:string, size?:string) {
    if (readOnly) return
    const el = ref.current!, range = selection.current
    el.focus({preventScroll:true})
    if (range && el.contains(range.commonAncestorContainer)) {
      const sel = window.getSelection()!
      sel.removeAllRanges()
      sel.addRange(range)
    }
    // Native editing preserves the browser undo stack and mobile selection.
    document.execCommand('styleWithCSS',false,'false')
    document.execCommand(cmd,false,size)
    emit()
    remember()
  }
  function bullet() {
    const sel = window.getSelection()
    if (!sel?.isCollapsed || !sel.rangeCount || readOnly) return false
    const range = sel.getRangeAt(0), node = range.startContainer
    if (!ref.current?.contains(node) || node.nodeType !== Node.TEXT_NODE ||
        range.startOffset < 1 || node.textContent?.[range.startOffset-1] !== '*') return false
    const parent = node.parentElement!
    if (parent.closest('li')) return false
    const block = parent.closest('div,p') || ref.current
    const before = range.cloneRange()
    before.setStart(block,0)
    if (before.toString() !== '*') return false
    range.setStart(node,range.startOffset-1)
    document.execCommand('delete')
    document.execCommand('insertUnorderedList')
    emit()
    remember()
    return true
  }
  return <div className="noteBox">
    {!readOnly && <div role="group" className="formatBar" aria-label="Formatting">
      {controls.map(([name,cmd,text,size])=><button type="button" key={name} title={name}
        aria-label={name} data-size={size} aria-pressed={cmd.endsWith('dent')?undefined:pressed.includes(name)}
        onPointerDown={e=>{remember();e.preventDefault()}}
        onMouseDown={e=>e.preventDefault()}
        onClick={()=>run(cmd,size)}>{text}</button>)}
      <button type="button" className="undoEdit" aria-label="Undo edit" title="Undo (Ctrl+Z)"
        onPointerDown={e=>{remember();e.preventDefault()}} onMouseDown={e=>e.preventDefault()}
        onClick={()=>run('undo')}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12h-4"/>
        </svg>
      </button>
    </div>}
    <div ref={ref} className="noteBody" role="textbox" aria-label={label} aria-multiline="true"
      aria-readonly={!!readOnly} contentEditable={!readOnly} suppressContentEditableWarning
      onInput={emit}
      onPaste={e=>{
        e.preventDefault()
        if (!readOnly) document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))
      }}
      onDrop={e=>e.preventDefault()}
      onBeforeInput={e=>{if(e.data===' ' && bullet()) e.preventDefault()}}
      onKeyDown={e=>{
        if (readOnly || e.nativeEvent.isComposing) return
        const cmd = ({b:'bold',i:'italic',u:'underline'} as Record<string,string>)[e.key.toLowerCase()]
        if (cmd && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
          e.preventDefault()
          remember()
          run(cmd)
          return
        }
        if (e.key===' ' && bullet()) e.preventDefault()
        if (e.key==='Tab') {
          const sel = window.getSelection()
          const box = ref.current
          if (box && sel?.rangeCount && box.contains(sel.getRangeAt(0).commonAncestorContainer)) {
            const range = sel.getRangeAt(0)
            const node = range.startContainer
            // Empty bullets commonly anchor the caret on the LI itself (not a text
            // node). Looking only at parentElement misses that exact Enter/Tab case.
            const element = node instanceof Element ? node : node.parentElement
            let line: Element | null | undefined = element?.closest('li')
            if (!line && range.collapsed && element?.tagName==='UL') {
              const child = element.childNodes[range.startOffset] ??
                element.childNodes[range.startOffset-1]
              if (child instanceof Element && child.tagName==='LI') {
                line = child
                const caret = document.createRange()
                caret.selectNodeContents(line)
                caret.collapse(true)
                sel.removeAllRanges()
                sel.addRange(caret)
              }
            }
            if (line && box.contains(line)) {
              e.preventDefault()
              remember()
              run(e.shiftKey?'outdent':'indent')
            }
          }
        }
        if (e.key.toLowerCase()==='s' && (e.ctrlKey || e.metaKey) && onSave) {
          e.preventDefault()
          onSave()
        }
      }}
      onTouchStart={e=>{
        const line = (e.target as Element).closest('li')
        const t=e.touches[0]
        gesture.current = !readOnly && e.touches.length===1 && line ? {x:t.clientX,y:t.clientY,line} : null
      }}
      onTouchCancel={()=>{gesture.current=null}}
      onTouchEnd={e=>{
        const start=gesture.current
        gesture.current=null
        if(!start || !ref.current?.contains(start.line)) return
        const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y
        if(Math.abs(dx)<40 || Math.abs(dy)>Math.abs(dx)/2) return
        const r=document.createRange()
        r.selectNodeContents(start.line)
        r.collapse(true)
        selection.current=r
        run(dx>0?'indent':'outdent')
      }}/>
  </div>
}
