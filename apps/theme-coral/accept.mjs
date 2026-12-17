import { strict as assert } from 'node:assert'
import { cpus, hostname, platform, arch } from 'node:os'
import { writeFile, mkdir } from 'node:fs/promises'
import { launch, measure, trackErrors } from '../../tools/visual-check/common.mjs'
import { decodeRecipe, shareLink } from '@liveflora/core-share'
import { recipeId } from '@liveflora/core-recipe'
import { parseReef } from './src/reef.ts'

const base='http://127.0.0.1:5172/'
const dir=new URL('./artifacts/',import.meta.url)
await mkdir(dir,{recursive:true})
const path=name=>decodeURIComponent(new URL(name,dir).pathname).replace(/^\/(?=[A-Z]:)/,'')
const save=(name,obj)=>writeFile(new URL(name+'.json',dir),JSON.stringify(obj,null,2)+'\n')
const browser=await launch()
const report={timestamp:new Date().toISOString(),browser:browser.version(),system:[hostname(),platform(),arch(),cpus()[0].model],
  errors:[],warnings:[],screens:[],checks:[]}
const check=(name)=>{report.checks.push(name);console.log('PASS',name)}
let page
const btn=(name)=>page.getByRole('button',{name,exact:true})
const press=async name=>btn(name).click()
const canvas=()=>page.locator('main>canvas')
const info=()=>canvas().evaluate(c=>({...c.dataset}))
async function shot(name){
  await page.mouse.move(3,3)
  await page.waitForTimeout(220)
  await page.screenshot({path:path(name+'.png')})
  report.screens.push(name+'.png')
}
async function start(url,options={}){
  if(page)await page.close()
  page=await browser.newPage({viewport:{width:1440,height:900},...options})
  page.setDefaultTimeout(8500)
  const errors=trackErrors(page)
  report.errors.push(errors)
  page.on('console',m=>{if(m.type()==='warning'||m.text().includes('PixiJS Warning'))report.warnings.push(m.text().slice(0,380))})
  page.on('request',req=>{if(!req.url().startsWith(base)&&!req.url().startsWith('data:')&&!req.url().startsWith('blob:'))errors.push('external '+req.url())})
  // Inspect the actual Web Audio output without changing system audio settings.
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(...args){
      if(args[0] instanceof AudioDestinationNode){
        const meter=this.context.createAnalyser()
        connect.call(this,meter)
        window.outputMeter=meter
      }
      return connect.apply(this,args)
    }
  })
  await page.goto(url)
  await page.waitForSelector('main canvas[data-frames]')
  await page.waitForTimeout(500)
}
async function paint(x,y){
  const b=await canvas().boundingBox()
  await page.mouse.click(b.x+b.width*x,b.y+b.height*y)
}
async function importText(text){
  await press('导入')
  await page.getByLabel('导入口令').fill(text)
  await press('还原作品')
}
async function exportScene(){
  await press('分享')
  const code=await page.getByLabel('礁盘口令').inputValue()
  await press('关闭')
  return code
}
async function readLocal(){
  return page.evaluate(()=>JSON.parse(localStorage.getItem('tidal.studio.v1')))
}
try{
  await start(base)
  report.renderer=await canvas().evaluate(c=>{
    const gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,context:gl.getParameter(gl.VERSION),
      viewport:[innerWidth,innerHeight],resolution:[c.width,c.height],dpr:devicePixelRatio}
  })
  const first=await info()
  assert.equal(first.backend,'webgl')
  await shot('01-editor')
  await press('开启声音')
  await press('换一组')
  const generated=await info()
  assert.notEqual(generated.topology,first.topology)
  await press('修改名称和署名')
  await page.getByLabel('作品名称').fill('月澜水母')
  await page.getByLabel('你的署名').fill('星河')
  await press('保存署名')
  await press('荧光色 4')
  await paint(.444,.245)
  await press('荧光色 6')
  await paint(.546,.28)
  assert.equal((await info()).strokes,'2')
  await page.waitForTimeout(95)
  report.peak=await page.evaluate(()=>{
    const meter=window.outputMeter,samples=new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(samples)
    return Math.max(...samples.map(Math.abs))
  })
  assert(report.peak>.0001)
  await press('关闭声音')
  await press('撤销点染')
  assert.equal((await info()).strokes,'1')
  await press('重做点染')
  await page.waitForTimeout(990)
  assert.equal((await info()).strokes,'2')
  await shot('02-pigment')
  check('换一组、署名、双笔点染、Web Audio 输出非零、撤销与重做')
  await press('高级参数')
  await page.locator('.lf-advanced input').first().waitFor()
  await press('高级参数')
  await press('自动循环')
  await page.waitForTimeout(700)
  await press('暂停循环')
  await press('白天')
  await shot('03-day')
  await press('黄昏')
  await shot('04-dusk')
  await press('夜晚')
  await shot('05-night')
  const original=await info()
  check('高级参数、循环和手动晨昏')
  await press('种入礁盘')
  await press('繁衍至 20 株')
  await page.waitForTimeout(2450)
  const sceneData=await info()
  assert.equal(sceneData.count,'20')
  assert.equal(sceneData.variants,'20')
  assert.equal(sceneData.skins,'1')
  await shot('06-reef')
  const fps=await measure(page,10000)
  report.performance={...fps,...report.renderer,system:report.system,browser:report.browser,instances:20,
    variantSalts:20,sharedArtworks:1,species:'jelly',targetFps:50,meetsTarget:fps.fps>=50}
  await save('fps',report.performance)
  console.log(report.performance)
  const reefCode=await exportScene()
  const originalReef=parseReef(reefCode)
  assert.equal(originalReef.sites.length,20)
  report.reefChars=reefCode.length
  check('20 个水母自然变体、10 秒 Pixi 采样、礁盘导出')
  await press('分享选中生物')
  await page.locator('.lf-qr').waitFor()
  await shot('07-share')
  const code=await page.getByLabel('作品口令').inputValue()
  const result=decodeRecipe(code)
  assert(result.ok)
  assert.equal(recipeId(result.recipe),original.id)
  const download=page.waitForEvent('download')
  await press('下载分享卡')
  await (await download).saveAs(path('share-card.png'))
  await press('关闭')
  await press('换一组')
  await importText(code.slice(0,-1)+(code.endsWith('1')?'0':'1'))
  assert.match(await page.getByRole('alert').innerText(),/校验/)
  await press('关闭')
  await press('导入')
  await page.locator('input[type=file]').setInputFiles(path('share-card.png'))
  await page.getByRole('dialog').waitFor({state:'hidden'})
  assert.equal((await info()).id,original.id)
  await press('换一组')
  await importText(code)
  assert.equal((await info()).id,original.id)
  const url=shareLink(result.recipe,base)
  await start(url)
  await page.reload()
  await page.waitForSelector('main canvas[data-frames]')
  const restored=await info()
  assert.equal(restored.topology,original.topology)
  assert.equal(restored.id,original.id)
  report.roundTrip={id:original.id,reloaded:restored.id,topology:restored.topology,strokes:restored.strokes,chars:code.length}
  check('下载分享卡、坏码拒绝、图片识别、口令粘贴、全新上下文链接重载同 ID 同结构')
  await press('Remix')
  const fork=(await readLocal()).work
  assert.equal(fork.lineage.remixOf,original.id)
  await page.waitForTimeout(2350)
  await shot('08-remix')
  await press('基因拼接')
  await page.locator('.entry').first().click()
  const child=(await readLocal()).work
  assert.deepEqual(child.lineage.parents,[recipeId(fork),original.id])
  assert(child.lineage.credits.some(c=>c.author==='星河'))
  report.lineage=child.lineage
  await page.waitForTimeout(2350)
  await shot('09-hybrid')
  await press('我的图鉴')
  assert((await page.locator('.entry').count())>=3)
  await shot('10-library')
  await press('关闭')
  check('Remix 来源、双亲 ID、署名和本地图鉴')
  await importText(reefCode)
  assert.equal((await info()).count,'20')
  assert.equal(await exportScene(),reefCode)
  const site=originalReef.sites[0],b=await canvas().boundingBox()
  await page.mouse.move(b.x+b.width*site.x,b.y+b.height*site.y)
  await page.mouse.down()
  await page.mouse.move(b.x+b.width*.54,b.y+b.height*.41,{steps:9})
  await page.mouse.up()
  assert.notEqual(await exportScene(),reefCode)
  await press('创作台')
  await press('分枝珊瑚')
  await page.waitForTimeout(2200)
  await shot('11-coral')
  await press('种入礁盘')
  const remixed=parseReef(await exportScene())
  assert.equal(remixed.sites.length,21)
  assert.deepEqual(remixed.sites[0].work,originalReef.sites[0].work)
  assert.equal(remixed.sites.at(-1).work.species,'branch')
  report.authors=[...new Set(remixed.sites.map(s=>s.work.lineage.author))]
  assert.equal(report.authors.length,2)
  await page.reload();await page.waitForSelector('main canvas[data-frames]')
  await press('共创礁盘 21')
  assert.equal((await info()).count,'21')
  await page.waitForTimeout(550)
  await shot('12-collaboration')
  check('礁盘原样往返、拖动、第二作者种入珊瑚和刷新持久化')
  await start(base,{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  const mobile=await canvas().boundingBox()
  await page.touchscreen.tap(mobile.x+mobile.width*.52,mobile.y+mobile.height*.27)
  assert.equal((await info()).strokes,'1')
  await page.waitForTimeout(1000)
  await shot('13-mobile')
  await press('创作参数')
  await page.waitForTimeout(450)
  await shot('14-drawer')
  check('Chrome 移动模拟视口 390×844 DPR 2 触摸点染与 Vaul')
  await start(base+'?webgpu')
  const gpu=await info()
  report.gpuBackend=gpu.backend
  assert.equal(gpu.backend,'webgpu')
  assert.equal(gpu.topology,first.topology)
  await shot('15-webgpu')
  check('WebGPU 双着色器和拓扑')
  assert.deepEqual(report.errors.flat(),[])
  report.passed=true
} catch(e){
  report.failure=String(e)
  await page?.screenshot({path:path('../node_modules/failure.png')}).catch(()=>{})
  throw e
} finally {
  report.errors=report.errors.flat()
  await save('acceptance',report)
  await browser.close()
}
