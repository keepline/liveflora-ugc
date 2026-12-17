import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { writeFile,mkdir } from 'node:fs/promises'
import { join } from 'node:path'

export const launch=()=>chromium.launch({headless:true,
  ...(process.env.LF_BROWSER ? {channel:process.env.LF_BROWSER} :
    existsSync(chromium.executablePath()) ? {} : {channel:'chrome'})})
export const writeReport=async(dir,name,data)=>{
  await mkdir(dir,{recursive:true})
  await writeFile(join(dir,name+'.json'),JSON.stringify(data,null,2)+'\n')
}
export function trackErrors(page){
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{
    if(m.type()==='error' || /INVALID_OPERATION|validation error|shader.*failed|device lost/i.test(m.text()))
      errors.push(m.text().slice(0,500))
  })
  return errors
}

export async function measure(page,ms=1500) {
  return page.evaluate(ms=>new Promise(resolve=>{
    const canvas=document.querySelector('canvas[data-frames]')
    const start=performance.now(), first=Number(canvas?.dataset.frames)
    let frames=0
    function step(now){
      frames++
      if(now-start<ms)requestAnimationFrame(step)
      else {
        const seconds=(now-start)/1000
        const rendered=canvas ? Number(canvas.dataset.frames)-first : frames
        resolve({fps:+(rendered/seconds).toFixed(1),frames:rendered,seconds:+seconds.toFixed(3),
          source:canvas?'Pixi ticker':'requestAnimationFrame',backend:canvas?.dataset.backend ?? null})
      }
    }
    requestAnimationFrame(step)
  }),ms)
}

export async function pixels(page){
  const buffer=await page.locator('canvas').first().screenshot()
  return page.evaluate(async data=>{
    const blob=await (await fetch(data)).blob()
    const img=await createImageBitmap(blob)
    const c=document.createElement('canvas')
    c.width=160;c.height=120
    const ctx=c.getContext('2d')
    ctx.drawImage(img,0,0,160,120)
    img.close()
    return Array.from(ctx.getImageData(0,0,160,120).data)
  },'data:image/png;base64,'+buffer.toString('base64'))
}
