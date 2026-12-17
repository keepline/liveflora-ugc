import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdir,readFile,readdir} from 'node:fs/promises'
import {join,resolve,extname} from 'node:path'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
import {launch,measure,pixels,writeReport} from '../visual-check/common.mjs'
import {decodeAny} from '../../packages/core-share/src/index.ts'
import {flows,observeAudio,checkAudio} from './flows.mjs'

const jsQR=createRequire(new URL('../../packages/core-share/package.json',import.meta.url))('jsqr')
const repo=resolve(import.meta.dirname,'../..'),root=join(repo,'dist-pages')
const out=join(repo,'.local/phase2'),screens=join(out,'screenshots')
await mkdir(screens,{recursive:true})
const prefix='/liveflora-ugc/',themes=['flora','coral','potion']
const report={started:new Date().toISOString(),prefix,errors:[],warnings:[],missing:[],requests:0,
  screenshots:[],pages:{},loopbackMatches:[],passed:false}
const fps={},sizes={},files=new Map()
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'}
for(const name of await readdir(root,{recursive:true})){
  const path=name.replaceAll('\\','/'),type=extname(path)
  if(!mime[type]&&path!=='.nojekyll')continue
  const body=await readFile(join(root,path))
  files.set(prefix+path,{body,type:mime[type]})
  if(!/\.(js|css|html)$/.test(path))continue
  const group=themes.find(t=>path.startsWith(t+'/'))??'portal'
  const row=sizes[group]??={bytes:0,gzip:0,files:[]}
  const gzip=gzipSync(body,{level:9}).length
  row.bytes+=body.length;row.gzip+=gzip;row.files.push({path,bytes:body.length,gzip})
  if(type!=='.css'&&/localhost|127\.0\.0\.1/i.test(body.toString()))report.loopbackMatches.push(path)
}
report.filesScanned=Array.from(files.keys()).filter(f=>/\.(js|html)$/.test(f)).length
await writeReport(out,'size',sizes)
assert(files.has(prefix+'.nojekyll'))
assert.deepEqual(report.loopbackMatches,[])
// Exact static paths only. No SPA fallback or domain-root asset aliases.
const server=createServer((req,res)=>{
  report.requests++
  const path=new URL(req.url,'http://127.0.0.1').pathname
  const file=files.get(path.endsWith('/')?path+'index.html':path)
  if(!file){report.missing.push(path);res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':file.type??'application/octet-stream'})
  res.end(file.body)
})
const viewport={width:1440,height:900}
let browser,base
const button=(page,name)=>page.getByRole('button',{name,exact:true}).first()
const click=(page,name)=>button(page,name).click()
const ready=p=>p.waitForFunction(()=>Number(document.querySelector('canvas[data-frames]')?.dataset.frames)>12)
async function open(url,options={}){
  const p=await browser.newPage({viewport,permissions:['clipboard-read','clipboard-write'],...options})
  p.setDefaultTimeout(10000)
  const label=new URL(url).pathname
  p.on('pageerror',e=>report.errors.push({label,type:'page',message:String(e)}))
  p.on('console',m=>{
    const entry={label,type:m.type(),message:m.text().slice(0,400)}
    if(m.type()==='error'||/INVALID_OPERATION|device lost|validation error|shader.*failed/i.test(m.text()))report.errors.push(entry)
    else if(m.type()==='warning')report.warnings.push(entry)
  })
  p.on('response',r=>{if(r.status()>=400)report.errors.push({label,status:r.status(),url:r.url()})})
  p.on('requestfailed',r=>report.errors.push({label,url:r.url(),error:r.failure()}))
  p.on('dialog',d=>d.accept())
  await p.addInitScript(observeAudio)
  const res=await p.goto(url)
  assert.equal(res.status(),200)
  return p
}
async function shot(p,name){
  await p.mouse.move(1,1)
  await p.screenshot({path:join(screens,name+'.png'),animations:'disabled',fullPage:true})
  report.screenshots.push(name+'.png')
}
async function copy(p,name){
  await p.evaluate(()=>navigator.clipboard.writeText(''))
  await click(p,name)
  await p.waitForFunction(async()=>!!(await navigator.clipboard.readText()))
  return p.evaluate(()=>navigator.clipboard.readText())
}
async function qrText(p,src,card=false){
  // Read pixels from the actual PNG. Share cards place a 555px QR at (845, imageHeight+30).
  const data=await p.evaluate(async({src,card})=>{
    const img=new Image();img.src=src;await img.decode()
    const c=document.createElement('canvas')
    c.width=card?595:img.width;c.height=card?610:img.height
    const ctx=c.getContext('2d')
    ctx.drawImage(img,card?-825:0,card?620-img.height:0)
    return Array.from(ctx.getImageData(0,0,c.width,c.height).data.filter((_,i)=>i%4===0))
  },{src,card})
  const rgba=new Uint8ClampedArray(data.length*4)
  data.forEach((v,i)=>{rgba.fill(v,4*i,4*i+3);rgba[4*i+3]=255})
  const width=card?595:Math.sqrt(data.length)
  const decoded=jsQR(rgba,width,data.length/width)
  assert(decoded,'QR decoding failed')
  return decoded.data
}
async function share(p,dir,theme){
  await click(p,'分享')
  const qr=p.getByAltText('作品二维码')
  await qr.waitFor()
  assert(await p.locator('[role=dialog]').evaluate(d=>d.scrollWidth<=d.clientWidth))
  if(theme==='coral')await shot(p,'coral-share')
  const code=await p.getByLabel('作品口令').inputValue()
  const expected=dir+'#r='+code
  const result=decodeAny(expected)
  assert(result.ok&&result.type==='recipe'&&result.recipe.theme===theme)
  assert.equal(await copy(p,'复制链接'),expected)
  assert.equal(await copy(p,'复制口令'),code)
  assert.equal(await qrText(p,await qr.getAttribute('src')),expected)
  const pending=p.waitForEvent('download')
  await click(p,'下载分享卡')
  const file=await pending
  const buffer=await readFile(await file.path())
  assert.equal(await qrText(p,'data:image/png;base64,'+buffer.toString('base64'),true),expected)
  await click(p,'关闭')
  const restore=await open(expected)
  await ready(restore)
  await click(restore,'分享')
  await restore.getByAltText('作品二维码').waitFor()
  assert.equal(await restore.getByLabel('作品口令').inputValue(),code)
  await restore.close()
  report.pages[theme].share={url:expected,codeLength:code.length,copy:true,panelQR:true,cardQR:true,freshContext:true}
  return code
}
async function portal(){
  const p=await open(base)
  await p.waitForFunction(()=>document.querySelectorAll('canvas[data-ready]').length===3)
  const links=await p.locator('nav a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')))
  assert.deepEqual(links,themes.map(t=>'./'+t+'/'))
  const samples=await p.locator('canvas').evaluateAll(canvases=>canvases.map(c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    const colors=new Set()
    for(let i=0;i<data.length;i+=400)colors.add(data[i]*65536+data[i+1]*256+data[i+2])
    return colors.size
  }))
  assert(samples.every(n=>n>100))
  await shot(p,'portal-home')
  await click(p,'创作指南');await click(p,'关闭')
  await p.setViewportSize({width:390,height:844})
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await shot(p,'portal-mobile')
  report.pages.portal={url:base,links,colors:samples,mobileOverflow:false}
  await p.close()
}
async function workshop(theme){
  const dir=base+theme+'/'
  const p=await open(dir+'?check=pages')
  await ready(p)
  const data=await pixels(p)
  const colors=new Set()
  for(let i=0;i<data.length;i+=4)colors.add(data[i]*65536+data[i+1]*256+data[i+2])
  assert(colors.size>200,theme+' canvas is nearly uniform')
  const info=report.pages[theme]={url:dir,colors:colors.size}
  fps[theme]=await measure(p,1600)
  assert(fps[theme].frames>10&&fps[theme].source==='Pixi ticker')
  await shot(p,theme+'-pages')
  const code=await share(p,dir,theme)
  if(theme!=='flora')info.audio=await checkAudio(p,click,theme)
  console.log(theme,'QR + card + clipboard + LF1 reload OK')
  info.scenes=await flows[theme]({p,dir,open,click,copy,shot,ready,code,out})
  console.log(theme,'scenes OK')
  await p.close()
}
try{
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  base=report.base='http://127.0.0.1:'+server.address().port+prefix
  browser=await launch()
  report.browser=browser.version()
  report.viewport=viewport
  await portal()
  for(const theme of themes)await workshop(theme)
  await browser.close()
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.missing,[])
  report.passed=true
}catch(e){
  report.failure=e.stack
  throw e
}finally{
  await browser?.close().catch(()=>{})
  server.closeAllConnections()
  await new Promise(resolve=>server.close(resolve))
  report.closed=!server.listening
  await writeReport(out,'fps',{browser:report.browser,viewport,samples:fps})
  await writeReport(out,'pages',report)
  console.log({passed:report.passed,errors:report.errors,missing:report.missing,closed:report.closed})
}
