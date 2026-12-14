// Preserve mixed-case names and the spelling of notes. Only entry titles get title case.
const words = new Map([
  '3D', 'AI', 'API', 'BP', 'DC', 'GC', 'GNCTR', 'GTA', 'HQ', 'HTML', 'ID', 'iOS',
  'KPop', 'LeetCode', 'LibGuides', 'NHL', 'NieR', 'OwlPad', 'OVO', 'PC', 'PlayerLens',
  'SQL', 'SSE', 'SpongeBob', 'SquarePants', 'teamLab', 'UI', 'VR', 'WandaVision',
  'WRX', 'XL', 'ReFantazio', 'GitHub', 'ChatGPT', 'iPhone', 'ASAP',
].map((word) => [word.toLowerCase(), word]))
const minor = new Set('a an and as at but by for from in into nor of on or the to vs with'.split(' '))
const exceptions = new Map([
  'Hunter x Hunter', 'Oshi no Ko', 'Spy x Family', 'Godzilla x Kong', 'Akame ga Kill',
  'To Be Hero X', 'Kaiju No. 8', 'Silent Hill f', 'Darling in the FRANXX', 'Metaphor ReFantazio',
  'La La Land', 'Nijigen no Mori', 'Spy x Family Code White', 'inKONBINI',
].map((name) => [name.toLowerCase(), name]))

export function titleCase(value: string) {
  const title = value.trim()
  const exact = exceptions.get(title.toLowerCase())
  if (exact) return exact
  const allCaps = title === title.toUpperCase() && /\s/.test(title)
  return title.replace(/[\p{L}\d]+(?:['’][\p{L}\d]+)*/gu, (word, position) => {
    const lower = word.toLowerCase()
    if (lower === 's' && title[position-1] === '(' && title[position+1] === ')') return 's'
    if (/^v\d+$/i.test(word) && /^\.\d/.test(title.slice(position+word.length))) return lower
    if (words.has(lower)) return words.get(lower)!
    if (/^s\d+e\d+$/i.test(word)) return word.toUpperCase()
    if (position && position + word.length < title.length && minor.has(lower) &&
        !/[:/–—-]\s*$/.test(title.slice(0, position))) return lower
    if (/[a-z][A-Z]/.test(word)) return word
    const normalized = allCaps && /^[A-Z']+$/.test(word) && !/^[IVXLCDM]+$/.test(word) ? lower : word
    return normalized.charAt(0).toUpperCase() + normalized.slice(1)
  })
}
