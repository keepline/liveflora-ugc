import {preview} from 'vite'
import {join,resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {launch,measure,writeReport,trackErrors,pixels} from './common.mjs'
import {probePrograms} from './gpu.mjs'
import {PASSES,filterVertex,filterGLSL,filterWGSL} from '../../packages/core-engine/src/shaders.ts'

const out=resolve('apps/theme-sandbox/artifacts')
await mkdir(out,{recursive:true})
const browser=await launch()
const report={date:new Date().toISOString(),browser:browser.version(),shells:[],errors:[]}
const serve=(id,port)=>preview({root:resolve('apps/theme-'+id),preview:{host:'127.0.0.1',port,strictPort:true}})
const url='http://127.0.0.1:5170/'
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const settle=page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
const ready=async(page,address)=>{
  await page.goto(address)
  await page.waitForFunction(()=>Number(document.querySelector('canvas')?.dataset.frames)>5,null,{timeout:20000})
}
const avg=a=>a.reduce((sum,v,i)=>sum+(i%4===3?0:v),0)/(a.length*.75)
const diff=(a,b)=>a.reduce((n,v,i)=>n+Number(Math.abs(v-b[i])>8),0)
const snap=(page,name)=>page.screenshot({path:join(out,name+'.png'),animations:'disabled'})
async function verifyRenderer(page,backend){
  const errors=trackErrors(page)
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    window.audioPeak=0
    AudioNode.prototype.connect=function(...args){
      const result=connect.apply(this,args)
      if(args[0]===this.context.destination){
        const analyser=this.context.createAnalyser()
        connect.call(this,analyser)
        const samples=new Float32Array(analyser.fftSize)
        const timer=setInterval(()=>{
          analyser.getFloatTimeDomainData(samples)
          for(const sample of samples) window.audioPeak=Math.max(window.audioPeak,Math.abs(sample))
          if(window.audioPeak>.001)clearInterval(timer)
        },8)
      }
      return result
    }
  })
  await ready(page,url+(backend==='webgpu'?'?gpu=1':''))
  const canvas=page.locator('canvas').first()
  assert.equal(await canvas.getAttribute('data-backend'),backend)
  if(backend==='webgl') assert(await canvas.evaluate(c=>!!c.getContext('webgl2')))
  await page.mouse.move(1,1)
  const first=await pixels(page)
  const rate=await measure(page,1800)
  const before=await pixels(page)
  const motion=diff(first,before)
  assert(motion>20,'no visible movement')
  assert(rate.fps>0)
  await snap(page,backend==='webgpu'?'webgpu':'day')
  const bounds=await canvas.boundingBox()
  await canvas.click({position:{x:bounds.width*.15,y:bounds.height*.55}})
  await page.waitForFunction(()=>window.audioPeak>.001,null,{timeout:5000})
  const audioPeak=await page.evaluate(()=>window.audioPeak)
  assert.equal(await page.locator('.studio-stage').getAttribute('data-strokes'),'1')
  await settle(page)
  const painted=await pixels(page)
  const tap=4*(66*160+24)
  assert(painted[tap+1]<before[tap+1]-20,'pigment did not change the tapped pixel')
  const slider=page.getByRole('slider',{name:'昼夜'})
  await slider.press('Home')
  await settle(page)
  const night=await pixels(page)
  assert(avg(night)<avg(before)*.6,'night grade unchanged')
  await snap(page,backend==='webgpu'?'webgpu-night':'night')
  await button(page,'正午').click()
  await settle(page)
  assert(avg(await pixels(page))>avg(night)*1.5)
  report[backend]={...rate,motion,dayMean:+avg(before).toFixed(2),nightMean:+avg(night).toFixed(2),
    greenAtTap:[before[tap+1],painted[tap+1]],audioPeak}
  assert.deepEqual(errors,[])
  return errors
}

async function flow(page){
  const stage=page.locator('.studio-stage')
  const id=()=>stage.getAttribute('data-id')
  const action=async name=>page.locator('[data-action="'+name+'"]').click()
  const click=async name=>button(page,name).click()
  const original=await id()
  await click('撤销')
  await click('重做')
  assert.equal(await id(),original)
  await click('高级参数')
  await page.locator('.lf-advanced input').first().waitFor()
  await click('高级参数')
  await action('plant')
  const hash=await page.evaluate(()=>location.hash)
  assert.match(hash,/^#r=LF1\.flora\./)
  await click('分享')
  await page.getByAltText('作品二维码').waitFor()
  const code=await page.getByLabel('作品口令').inputValue()
  assert.equal(hash,'#r='+code)
  await click('复制口令')
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),code)
  await snap(page,'share')
  const pending=page.waitForEvent('download',{timeout:12000})
  await click('下载分享卡')
  const card=join(out,'share-card.png')
  await (await pending).saveAs(card)
  await click('关闭')
  await action('reroll')
  assert.notEqual(await id(),original)
  await click('导入')
  await page.locator('input[type=file]').setInputFiles(card)
  await page.getByRole('dialog').waitFor({state:'hidden',timeout:10000})
  assert.equal(await id(),original,'QR scan changed identity')
  await action('reroll')
  await click('导入')
  await page.getByLabel('导入口令').fill(code.slice(0,-1)+'!')
  await click('还原作品')
  await page.locator('.lf-dialog [role=alert]').waitFor()
  await page.getByLabel('导入口令').fill(code)
  await click('还原作品')
  assert.equal(await id(),original,'paste changed identity')
  await ready(page,url+'flora/'+hash)
  assert.equal(await id(),original,'link reload changed identity')
  await action('remix')
  const remix=await id()
  assert.notEqual(remix,original)
  await action('cross')
  const parents=await page.getByTestId('parents').innerText()
  assert(parents.includes(remix) && parents.includes(original))
  assert.match(await page.getByTestId('lineage').innerText(),/初见.*Remix 我.*亲本.*杂交 我/)
  await snap(page,'hybrid')
  report.flow={original,codeLength:code.length,qr:true,paste:true,hashReload:true,badInputHandled:true,
    clipboard:true,advanced:true,remix,parents,child:await id()}
}

let server
try {
  server=await serve('sandbox',5170)
  const page=await browser.newPage({viewport:{width:1440,height:900},permissions:['clipboard-read','clipboard-write']})
  page.setDefaultTimeout(12000)
  try {
    const errors=await verifyRenderer(page,'webgl')
    report.programs=await page.evaluate(probePrograms,PASSES.map(pass=>({pass,vertex:filterVertex,gl:filterGLSL(pass),gpu:filterWGSL(pass)})))
    await flow(page)
    assert.deepEqual(errors,[])
    await page.close()
  } catch(e) {
    if(!page.isClosed()) {
      console.error(await page.locator('body').innerText())
      await snap(page,'failure')
    }
    throw e
  }
  if(report.programs.adapter!==null){
    const gpuPage=await browser.newPage({viewport:{width:1440,height:900}})
    await verifyRenderer(gpuPage,'webgpu')
    await gpuPage.close()
  }
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
  const mobileErrors=trackErrors(mobile)
  await ready(mobile,url)
  await snap(mobile,'mobile')
  await mobile.locator('canvas').first().tap()
  await button(mobile,'静音').waitFor({timeout:5000})
  assert.equal(await mobile.locator('.studio-stage').getAttribute('data-strokes'),'1')
  await button(mobile,'创作参数').tap()
  await mobile.getByRole('slider',{name:'昼夜'}).waitFor()
  await mobile.waitForTimeout(450)
  await snap(mobile,'mobile-drawer')
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth),390)
  assert.deepEqual(mobileErrors,[])
  report.mobile='390x844 DPR 2, Vaul drawer'
  await mobile.close()
  await server.close()
  server=null
  for(const [i,id] of ['flora','coral','potion'].entries()){
    server=await serve(id,5171+i)
    const shell=await browser.newPage()
    const errors=trackErrors(shell)
    await ready(shell,'http://127.0.0.1:'+(5171+i)+'/')
    assert.equal(await shell.locator('.studio').getAttribute('data-theme'),id)
    assert.deepEqual(errors,[])
    report.shells.push(id)
    await shell.close()
    await server.close()
    server=null
  }
  report.passed=true
} catch(e){
  report.errors.push(String(e))
  throw e
} finally {
  await writeReport(out,'acceptance',report)
  console.log(JSON.stringify(report,null,2))
  await server?.close()
  await browser.close()
}
