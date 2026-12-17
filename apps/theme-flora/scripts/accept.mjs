import assert from 'node:assert/strict'
import {cpus,platform,release,arch} from 'node:os'
import {resolve,join} from 'node:path'
import {mkdir,readFile} from 'node:fs/promises'
import {launch,trackErrors,measure,writeReport} from '../../../tools/visual-check/common.mjs'
import {decodeScene} from '@liveflora/core-share'
import {preview} from 'vite'

const root=resolve(import.meta.dirname,'..'),dir=join(root,'artifacts')
await mkdir(dir,{recursive:true})
const url='http://127.0.0.1:5171/'
const running=await fetch(url).then(r=>r.ok).catch(()=>false)
const server=running?null:await preview({root,preview:{host:'127.0.0.1',port:5171,strictPort:true}})
const browser=await launch()
const report={date:new Date().toISOString(),url,server:running?'existing':'Vite preview dist',browser:browser.version(),
  machine:{platform:platform(),release:release(),arch:arch(),cpu:cpus()[0].model},screenshots:[],errors:[]}
const button=(p,name)=>p.getByRole('button',{name,exact:true})
const waitFrames=async p=>p.waitForFunction(()=>Number(document.querySelector('.viewport canvas')?.dataset.frames)>5)
const snap=async(p,name)=>{
  await p.mouse.move(1,1)
  await p.screenshot({path:join(dir,name+'.png'),animations:'disabled'})
  report.screenshots.push(name+'.png')
}
const data=p=>p.locator('.viewport canvas').evaluate(c=>({...c.dataset}))
const state=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('flower-book.v1.library')||'[]'))
const settle=p=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
async function save(p,action,name){
  const event=p.waitForEvent('download')
  await button(p,action).click()
  const path=join(dir,name)
  await (await event).saveAs(path)
  return path
}
async function verify(p){
  const errors=trackErrors(p)
  report.errors.push(errors)
  p.setDefaultTimeout(12000)
  const click=name=>button(p,name).click()
  const canvas=p.locator('.viewport canvas')
  await p.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    window.peak=0
    AudioNode.prototype.connect=function(...args) {
      const result=connect.apply(this,args)
      if(args[0]===this.context.destination) {
        const analyser=this.context.createAnalyser()
        connect.call(this,analyser)
        const values=new Float32Array(analyser.fftSize)
        const interval=setInterval(()=>{
          analyser.getFloatTimeDomainData(values)
          for(const v of values)window.peak=Math.max(window.peak,Math.abs(v))
          if(window.peak>.004)clearInterval(interval)
        },8)
      }
      return result
    }
  })
  await p.goto(url)
  await waitFrames(p)
  report.machine.renderer=await canvas.evaluate(c=>{
    const gl=c.getContext('webgl2'), ext=gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  })
  const base=await data(p)
  await snap(p,'editor')
  await click('换一组')
  assert.notEqual((await data(p)).topology,base.topology)
  report.rerolled=await data(p)
  await p.mouse.move(510,280)
  await p.mouse.down()
  for(const dx of [40,85,124]){
    await p.waitForTimeout(100)
    await p.mouse.move(510+dx,280+dx*.42)
  }
  await p.mouse.up()
  report.dragStrokes=Number((await data(p)).strokes)
  assert(report.dragStrokes>=2)
  // Reproducible input after exercising the random button.
  const seed=p.getByLabel('种子',{exact:true})
  if(await seed.inputValue()==='5382')await click('换一组')
  await seed.fill('5382')
  await seed.press('Enter')
  await click('高级参数')
  await p.locator('.lf-advanced input').first().waitFor()
  report.bindings=await p.locator('.lf-advanced input').count()
  await click('高级参数')
  await click('风与昼夜')
  const wind=p.getByRole('slider',{name:'风力',exact:true})
  await wind.press('Home')
  await p.waitForTimeout(850)
  await click('笔墨')
  const box=await canvas.boundingBox()
  const x=box.x+box.width*.53,y=box.y+box.height*.30
  const sample=async()=>{
    const bytes=await p.screenshot({clip:{x:Math.floor(x)-95,y:Math.floor(y)-95,width:190,height:190}})
    return p.evaluate(async b=>{
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'image/png'}))
      const c=document.createElement('canvas');c.width=c.height=190
      const g=c.getContext('2d')
      g.drawImage(bitmap,0,0)
      const pix=g.getImageData(0,0,190,190).data
      let n=0
      for(let i=0;i<pix.length;i+=4)if(pix[i]-pix[i+1]>38)n++
      return n
    },bytes.toString('base64'))
  }
  const before=await sample()
  await p.mouse.click(x,y)
  await p.waitForTimeout(130)
  const early=await sample()
  await snap(p,'wet-edge')
  await p.waitForTimeout(1350)
  const late=await sample()
  report.pigment={before,early,late}
  assert(late>early&&early>before,'red patch should grow')
  await click('石绿')
  await p.mouse.click(x-138,y+145)
  await p.waitForTimeout(1300)
  await snap(p,'painted')
  const painted=await data(p)
  assert.equal(painted.strokes,'2')
  await click('撤销');assert.equal((await data(p)).strokes,'1')
  await click('重做');assert.equal((await data(p)).id,painted.id)
  await click('拨风')
  await p.mouse.move(x-145,y)
  await p.mouse.down();await p.mouse.move(x+90,y+90,{steps:9});await p.mouse.up()
  assert.equal((await data(p)).strokes,'2')
  await click('点染')
  await click('风与昼夜')
  await wind.press('End');await wind.press('ArrowLeft')
  await click('播放昼夜');await p.waitForTimeout(500)
  const phase=+(await data(p)).phase
  await click('暂停昼夜');assert(phase>.503)
  await click('笔墨')
  for(const [button,name] of [['晨','dawn'],['暮','dusk'],['夜','night'],['昼','day']]){
    await click(button);await settle(p);await snap(p,name)
  }
  const source=await data(p)
  const {topology}=source
  assert.equal(topology,painted.topology)
  report.audioPeak=await p.evaluate(()=>window.peak)
  assert(report.audioPeak>.001)
  await click('种入庭院');await settle(p)
  assert.equal((await data(p)).count,'1')
  await snap(p,'planted')
  await click('分享')
  await p.getByAltText('作品二维码').waitFor()
  const code=await p.getByLabel('作品口令').inputValue()
  assert.match(code,/^LF1\.flora\./)
  await snap(p,'share')
  const card=await save(p,'下载分享卡','share-card.png')
  report.screenshots.push('share-card.png')
  await click('关闭')
  await click('换一组')
  await click('导入')
  const changed=await data(p)
  const input=p.getByLabel('导入口令')
  await input.fill(code.slice(0,-2)+(code.endsWith('00')?'01':'00'))
  await click('还原作品')
  await p.getByRole('alert').filter({hasText:'校验'}).waitFor()
  assert.equal((await data(p)).id,changed.id)
  await input.fill(code);await click('还原作品')
  assert.equal((await data(p)).id,source.id)
  await p.reload()
  await waitFrames(p)
  const restored=await data(p)
  assert.equal(restored.id,source.id);assert.equal(restored.topology,source.topology)
  const shared=await browser.newPage()
  const sharedErrors=trackErrors(shared)
  report.errors.push(sharedErrors)
  await shared.goto(url+'#r='+code)
  await waitFrames(shared)
  report.link=await data(shared)
  assert.equal(report.link.id,source.id)
  assert.deepEqual(sharedErrors,[])
  await shared.close()
  await snap(p,'restored')
  await click('换一组')
  await click('导入')
  await p.locator('.lf-dialog input[type=file]').setInputFiles(card)
  await p.locator('.lf-dialog').waitFor({state:'hidden'})
  const scanned=await data(p)
  assert.equal(scanned.id,source.id)
  await click('Remix')
  const remix=await data(p)
  assert.notEqual(remix.id,source.id)
  await click('分享')
  const credits=await p.getByTestId('lineage').innerText()
  assert.match(credits,/原作.*Remix/)
  await click('关闭')
  await snap(p,'remix')
  await click('杂交')
  await p.getByLabel('亲本二').selectOption({index:2})
  await p.getByLabel('花名',{exact:true}).fill('青岚')
  await p.getByLabel('署名',{exact:true}).fill('听雨')
  await snap(p,'cross')
  await click('杂交并保存')
  await p.locator('.lf-dialog').waitFor({state:'hidden'})
  const hybrid=await data(p)
  assert.notEqual(hybrid.id,remix.id)
  await click('作品集')
  const history=await p.getByTestId('lineage').first().innerText()
  assert.match(history,/亲本.*杂交 听雨/)
  await snap(p,'hybrid')
  await click('关闭')
  report.flow={source,codeChars:code.length,restored,scanned,remix,credits,hybrid,history,libraryCount:(await state(p)).length}
  assert(report.flow.libraryCount>=2)
  await click('荷花')
  await seed.fill('5311');await seed.press('Enter')
  await p.waitForTimeout(1850)
  await snap(p,'lotus')
  await click('绣球')
  await seed.fill('3721');await seed.press('Enter')
  await click('我的庭院')
  await click('同株复制')
  await click('自动摆放一株')
  assert.equal((await data(p)).count,'2')
  assert.equal((await data(p)).variants,'1')
  await click('自然变体')
  p.on('dialog',d=>d.accept())
  await click('铺满 20 株')
  await p.waitForTimeout(2050)
  const garden=await data(p)
  assert.equal(garden.variants,'20')
  assert.equal(garden.count,'20')
  await snap(p,'garden')
  const size=p.viewportSize()
  const perf={browser:report.browser,machine:report.machine,viewport:size,plants:20,variants:20,...await measure(p,10000)}
  assert(perf.seconds>=10)
  report.performance=perf
  await writeReport(dir,'fps',perf)
  const file=await save(p,'导出花圃','garden.ls1')
  const doc=decodeScene(await readFile(file,'utf8'))
  assert(doc.ok)
  assert.equal(doc.scene.instances.length,20)
  await click('移除选中花株')
  assert.equal((await data(p)).count,'19')
  await p.locator('input[accept*=".ls1"]').setInputFiles(file)
  await p.waitForFunction(()=>document.querySelector('.viewport canvas').dataset.variants==='20')
  await click('采种')
  await click('夜');await p.waitForTimeout(1900)
  await snap(p,'garden-night')
  await p.reload();await waitFrames(p);await click('我的庭院')
  assert.equal((await data(p)).variants,'20')
  assert.deepEqual(errors,[])
}
async function mobile(p) {
  const errors=trackErrors(p)
  report.errors.push(errors)
  p.setDefaultTimeout(9000)
  await p.goto(url);await waitFrames(p)
  await p.touchscreen.tap(206,318)
  await p.waitForTimeout(1400)
  assert.equal((await data(p)).strokes,'1')
  await snap(p,'mobile')
  await button(p,'创作参数').tap()
  await p.locator('.lf-drawer').waitFor()
  await p.waitForTimeout(550)
  await snap(p,'mobile-drawer')
  await p.locator('.lf-drawer').getByRole('button',{name:'高级参数'}).tap()
  await p.locator('.lf-advanced input').first().waitFor()
  await p.locator('.lf-drawer').getByRole('button',{name:'种入庭院'}).tap()
  await waitFrames(p)
  await p.getByLabel('庭院',{exact:true}).waitFor()
  report.mobile=await data(p)
  assert.equal(report.mobile.count,'1')
  assert.deepEqual(errors,[])
}
try{
  await verify(await browser.newPage({viewport:{width:1440,height:900}}))
  await mobile(await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}))
  assert(report.performance.fps>=50)
  report.passed=true
  console.log('PASS',report.performance,report.flow)
}catch(error){
  report.failure=String(error);console.error(error);process.exitCode=1
}finally{
  report.errors=report.errors.flat()
  await writeReport(dir,'acceptance',report)
  await browser.close()
  await server?.close()
}
