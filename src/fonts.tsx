import { useLayoutEffect, useState } from 'react'
import { Dropdown } from './dropdown'

const fonts = ['Segoe UI', 'Montserrat', 'Bahnschrift', 'Georgia', 'Consolas', 'Cascadia Mono', 'Lucida Console']
const storageKey = 'owlpad-font'

function initialFont() {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved && fonts.includes(saved)) return saved
  } catch { /* Storage can be unavailable in a private tab. */ }
  return fonts[0]
}

export function Fonts() {
  const [choice, setChoice] = useState(initialFont)
  const [preview, setPreview] = useState('')
  useLayoutEffect(() => {
    document.documentElement.dataset.font = preview || choice
  }, [choice,preview])
  return <Dropdown name="Fonts" caption="Aa" options={fonts} value={choice}
    fontPreview={setPreview} onChange={font => {
      try { localStorage.setItem(storageKey,font) } catch { /* Session only */ }
      setChoice(font)
    }}/>
}
