import { attribution } from '@liveflora/core-recipe'
import type { RecipeV1 } from '@liveflora/core-recipe'
import { decodeRecipe, MAX_QR_BYTES, shareLink } from './index.ts'
import type { DecodeResult } from './index.ts'

function canvas(w:number,h:number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

export async function qrCanvas(link:string, size=480):Promise<HTMLCanvasElement> {
  if (new TextEncoder().encode(link).length > MAX_QR_BYTES) throw new Error('二维码内容太长')
  const {default:QRCode} = await import('qrcode')
  const target = canvas(size,size)
  await QRCode.toCanvas(target,[{data:new TextEncoder().encode(link),mode:'byte'}],{
    errorCorrectionLevel:'M', margin:4, width:size, color:{dark:'#202d2b',light:'#ffffff'},
  })
  return target
}

export async function scanImage(file:Blob):Promise<DecodeResult> {
  let bitmap:ImageBitmap | undefined
  try {
    if (file.size > 16*1024*1024) return {ok:false,error:'图片超过 16 MB，请先缩小'}
    bitmap = await createImageBitmap(file)
    const scale = Math.min(1,2400/Math.max(bitmap.width,bitmap.height))
    const c = canvas(Math.round(bitmap.width*scale),Math.round(bitmap.height*scale))
    const ctx = c.getContext('2d')!
    ctx.drawImage(bitmap,0,0,c.width,c.height)
    const {default:jsQR} = await import('jsqr')
    const raw = ctx.getImageData(0,0,c.width,c.height)
    const code = jsQR(raw.data,c.width,c.height)
    if (code) return decodeRecipe(code.data)
    return {ok:false,error:'没有识别到二维码，请上传清晰、完整的分享卡或二维码'}
  } catch {
    return {ok:false,error:'无法读取图片，请选择 PNG 或 JPEG 文件'}
  } finally {
    bitmap?.close()
  }
}

export const pngBlob = (c:HTMLCanvasElement) => new Promise<Blob>((resolve,reject) =>
  c.toBlob(b=>b ? resolve(b) : reject(new Error('PNG 导出失败')),'image/png'))

export async function shareCard(frame:HTMLCanvasElement, recipe:RecipeV1, link=shareLink(recipe)) {
  const width = 1440
  const c = canvas(width,1580)
  const ctx = c.getContext('2d')!
  const chain = attribution(recipe.lineage)
  ctx.font = '26px sans-serif'
  const lines = ['']
  for (const ch of chain) {
    if (ctx.measureText(lines[lines.length-1]+ch).width > 750) lines.push('')
    lines[lines.length-1] += ch
  }
  const imageH = Math.min(1560,Math.max(640, Math.round(width*frame.height/frame.width)))
  c.height = imageH + Math.max(620,340+lines.length*40)
  ctx.fillStyle = '#faf8f0'
  ctx.fillRect(0,0,width,c.height)
  const scale = Math.min(width/frame.width,imageH/frame.height)
  ctx.drawImage(frame,(width-frame.width*scale)/2,(imageH-frame.height*scale)/2,frame.width*scale,frame.height*scale)
  ctx.fillStyle = '#ce543c'
  ctx.font = 'bold 32px Georgia, serif'
  ctx.fillText('LiveFlora   /   活植工坊',72,imageH+110)
  ctx.fillStyle = '#243b34'
  ctx.font = 'bold 68px serif'
  ctx.fillText(recipe.lineage.name || recipe.species,72,imageH+218,750)
  ctx.font = '30px sans-serif'
  ctx.fillText('作者  ' + (recipe.lineage.author || '匿名') + '    ·    ' + recipe.theme,72,imageH+288,750)
  ctx.font = '26px sans-serif'
  ctx.fillStyle = '#556861'
  lines.forEach((line,i)=>ctx.fillText(line,72,imageH+368+i*40))
  const qr = await qrCanvas(link,555)
  ctx.drawImage(qr,845,imageH+30)
  return pngBlob(c)
}
