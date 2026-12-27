import { useEffect, useRef } from 'react'

const paths = {
  Now: 'M3 15a9 9 0 0 1 18 0M2 15h20M5 19h14M9 22h6',
  Codex: 'M7 6l-5 6 5 6M17 6l5 6-5 6M14 3l-4 18',
  send: 'M12 20V4m-7 7 7-7 7 7',
  Life: 'M12 21v-8M12 17C4 17 3 12 3 8c7 0 9 4 9 9zM12 13c0-7 4-10 10-10 0 6-3 10-10 10z',
  Work: 'M3 7h18v13H3zM9 7V4h6v3M3 11l9 3 9-3M12 13v3',
  Save: 'M6 3h12v18l-6-4-6 4z',
  Consume: 'M3 5h18v14H3zM10 9l5 3-5 3z',
  Notes: 'M5 3h14v14l-4 4H5zM9 8h6M9 12h5M15 21v-5h4',
  history: 'M3 11a9 9 0 1 1 2.3 7M3 5v6h6M12 7v5l3 2',
  restore: 'M9 4 3 10l6 6M3 10h12a6 6 0 0 1 6 6v3',
  anime: 'M2 12Q10 3 22 9L19 12Q11 23 2 12ZM8 9a4.8 4.8 0 1 0 9 0M2 6l5 1M18 7l3-3m-7 3 1-4M11 13l2-2m-7 8 2-1',
  film: 'M2 5h20v15H2zM2 17l8-9 6 8 2-2 4 4M7 12l3 1 2-2M16 9h2M6 2h2m4 0h2m4 0h2',
  cartoons: 'M6 15Q1 16 2 11q.5-2 3-1C3 3 10 2 12 7c3-5 9-3 8 3q4 0 2 5l-2 2Q12 26 5 15M9 9v2m6-2v2M8 15q4 5 9-1m-1-1 2 2',
  animated: 'M3 19c4-5 6-6 10-8l5-6q2-2 3 0l-4 8-7 4q-3 1-3 4H3zM13 11l4 2M7 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM17 18v4m-2-2h4',
  mask: 'M2 6l10 3 10-3-2 10-5 2-3-3-3 3-5-2zM6 11l3 1m6 0 3-1',
  television: 'M3 6h18v14H3zM9 2l3 4 3-4M7 10v6h7v-6zM17 10v1m0 3v1',
  movies: 'M3 10h18v10H3zM3 10 2 6l17-4 1 4zM8 5l-2 4m8-5-2 4',
  games: 'M8 6h8q4 0 5 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 5-6ZM6 11h4m-2-2v4m7-1h.5m2-2h.5',
  edit: 'M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6M8 16l.6-4L18 2.6a2.1 2.1 0 0 1 3 3L11.6 15zM16 4.6l3 3',
  Search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  next: 'M9 6l6 6-6 6',
  check: 'M5 12l4 4 10-10',
  back: 'M19 12H5m6-6-6 6 6 6',
  watching: 'M5 3h14M5 21h14M7 3v4l5 5-5 5v4M17 3v4l-5 5 5 5v4M9 7h6M9 18h6',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  enter: 'M20 5v10H5m5-5-5 5 5 5',
  settings:
    'M3 7h6m4 0h8M3 17h11m4 0h3M13 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  More: 'M5 12h.1M12 12h.1M19 12h.1',
}
export type SymbolName = keyof typeof paths
export function Icon({ name, size = 19 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'More' ? 3.5 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}

function paint(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const { width, height } = canvas.getBoundingClientRect()
  if (!width || !height) return
  // Native device resolution, with a bounded backing store for 4K/retina screens.
  const ratio = Math.min(devicePixelRatio || 1, 4, Math.sqrt(18000000/(width*height)))
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const center = width / 2
  const horizon = height * 0.67
  const radius = Math.min(width * (width < height ? 0.26 : 0.19), height * 0.158)
  let seed = 639
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }

  // Wide light falloff around the horizon.
  ctx.save()
  ctx.translate(center, horizon)
  ctx.scale(Math.max(1.8, width / height), 1)
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, height * 0.8)
  glow.addColorStop(0, '#ff9335')
  glow.addColorStop(0.13, '#ec581c')
  glow.addColorStop(0.34, '#8c270e')
  glow.addColorStop(0.57, '#35100e')
  glow.addColorStop(1, '#050505')
  ctx.fillStyle = glow
  ctx.fillRect(-height, -height, height * 2, height * 2)
  ctx.restore()

  for (let i = 0; i < Math.min(950,width / 3); i++) {
    const x = random() * width
    const y = random() * horizon
    if (Math.abs(x - center) < Math.min(170, width * 0.28) && y < height * 0.5) continue
    const size = random() * 0.9 + 0.25
    ctx.fillStyle = 'rgba(255,225,192,' + (0.17 + random() * 0.65) + ')'
    ctx.beginPath()
    ctx.arc(x,y,size,0,Math.PI*2)
    ctx.fill()
  }
  for (const [u,v,r] of [[0.16,0.27,6],[0.34,0.43,4],[0.68,0.17,5],[0.83,0.37,7],[0.93,0.14,3]]) {
    const x = u * width, y = v * height
    if (Math.abs(x-center) < 130) continue
    ctx.fillStyle = '#ffdb9d'
    ctx.beginPath()
    ctx.moveTo(x,y-r)
    ctx.quadraticCurveTo(x,y,x+r,y)
    ctx.quadraticCurveTo(x,y,x,y+r)
    ctx.quadraticCurveTo(x,y,x-r,y)
    ctx.quadraticCurveTo(x,y,x,y-r)
    ctx.fill()
  }

  ctx.save()
  ctx.strokeStyle = '#ffba7c38'
  ctx.lineWidth = .8
  ctx.beginPath()
  ctx.arc(center, horizon, radius * 1.22, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#ffba7c15'
  ctx.beginPath()
  ctx.arc(center, horizon, radius * 1.42, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(center, horizon, radius, 0, Math.PI * 2)
  ctx.clip()
  const sun = ctx.createLinearGradient(0,horizon-radius,0,horizon)
  sun.addColorStop(0, '#fff3cb')
  sun.addColorStop(1, '#ffad44')
  ctx.fillStyle = sun
  const step = radius / 14
  for(let band = 0; band < 17; band++) {
    ctx.fillRect(center-radius, horizon-radius+band*step, radius*2, step*(1-band/24))
  }
  ctx.restore()

  // Each contour follows the same ridge with a small phase shift toward the foreground.
  function ridge(layer: number, base: number, amplitude: number) {
    const spacing = Math.max(3, height / 135)
    for (let line = 0; line < 65; line++) {
      const depth = line / 65
      const color = ctx.createLinearGradient(0, 0, width, 0)
      color.addColorStop(0, '#ff5721')
      color.addColorStop(0.5, '#ffcb7f')
      color.addColorStop(1, '#f96228')
      ctx.beginPath()
      for (let x = -2; x <= width+4; x+=Math.max(1,width/1600)) {
        const t = x / width
        const side = Math.abs(t-0.5)*2
        const phase = t*13+layer*4+depth*2.8
        const hill = Math.sin(phase) * 0.29 + Math.cos(phase*1.83+layer) * 0.15 +
          Math.sin(t*49+layer*7-depth*5)*0.05
        const y = height*(base - amplitude*(side**1.4 + hill*(side+0.12))) +
          line*spacing*(0.83 + 0.23*Math.sin(t*16+layer+depth))
        ctx.lineTo(x, y)
      }
      if (!line) {
        ctx.lineTo(width, height)
        ctx.lineTo(0, height)
        ctx.fillStyle = '#090505'
        ctx.fill()
      }
      ctx.strokeStyle = color
      ctx.lineWidth = line === 0 ? 1.55 : 1
      ctx.globalAlpha = line === 0 ? 0.85 : 0.64 * (1-depth)**2
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }
  ridge(0,0.66,0.16)
  ridge(1,0.72,0.2)
  ridge(2,0.9,0.19)
  const fade = ctx.createLinearGradient(0,0,0,height)
  fade.addColorStop(0,'#050505')
  fade.addColorStop(0.10,'#05050500')
  fade.addColorStop(0.82,'#05050500')
  fade.addColorStop(1,'#050505b8')
  ctx.fillStyle=fade
  ctx.fillRect(0,0,width,height)
}

export function Panorama() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current!
    const observer = new ResizeObserver(() => paint(element))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <canvas ref={canvas} aria-hidden="true" />
}

