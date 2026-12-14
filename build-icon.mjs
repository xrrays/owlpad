import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const data = readFileSync('public/icon.png').toString('base64')
  await page.setContent('<style>body{margin:0}img{display:block;width:100vw;height:100vh}</style><img src="data:image/png;base64,'+data+'">')
  await page.locator('img').evaluate(img=>img.decode())
  const sizes = [16,24,32,48,64,128,256]
  const header = Buffer.alloc(6 + 16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  const pngs = []
  let offset = header.length
  for(const [index,width] of sizes.entries()) {
    await page.setViewportSize({width,height:width})
    const png = await page.screenshot({omitBackground:true})
    const start = 6 + index*16
    header[start] = header[start+1] = width % 256
    header.writeUInt16LE(1,start+4)
    header.writeUInt16LE(32,start+6)
    header.writeUInt32LE(png.length,start+8)
    header.writeUInt32LE(offset,start+12)
    pngs.push(png)
    offset += png.length
  }
  writeFileSync('OwlPad-Angular.ico',Buffer.concat([header,...pngs]))
} finally { await browser.close() }
