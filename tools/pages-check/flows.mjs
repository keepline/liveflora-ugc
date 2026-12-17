import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFile} from 'node:fs/promises'
import {decodeAny,encodeScene} from '../../packages/core-share/src/index.ts'
import {recipeId} from '../../packages/core-recipe/src/index.ts'
import {oldReef} from '../../apps/theme-coral/fixtures/legacy.ts'
import {parseReef} from '../../apps/theme-coral/src/reef.ts'

// Observe connections to the real destination and read the engine's analyser.
// No replacement AudioContext, oscillators or synthetic sample data.
export function observeAudio(){
  const outputs=[],filters=[],oscillators=[]
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...args){
    const result=connect.apply(this,args)
    if(args[0]===this.context.destination)outputs.push(this)
    if(this instanceof BiquadFilterNode)filters.push(this)
    if(this instanceof OscillatorNode)oscillators.push(this)
    return result
  }
  window.readAudio=()=>{
    const meter=outputs[0],samples=new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(samples)
    return {destinations:outputs.length,peak:Math.max(...samples.map(Math.abs)),
      cutoff:filters.filter(f=>f.type==='lowpass').map(f=>Math.round(f.frequency.value)),
      pitches:oscillators.map(o=>+o.frequency.value.toFixed(1))}
  }
}
export async function checkAudio(p,click,theme){
  if(theme==='potion')await click(p,'午夜')
  await click(p,'开启声音')
  await p.waitForTimeout(650)
  const audio=await p.evaluate(()=>window.readAudio())
  assert.equal(audio.destinations,1)
  assert(audio.peak>.001)
  if(theme==='coral')assert(audio.cutoff.length>=2&&audio.cutoff.every(f=>f<2500))
  else assert(audio.pitches.includes(5.3))
  await click(p,'关闭声音')
  await p.waitForTimeout(400)
  audio.mutedPeak=await p.evaluate(()=>window.readAudio().peak)
  assert(audio.mutedPeak<.00001)
  if(theme==='potion')await click(p,'正午')
  return audio
}
function scene(code,kind){
  assert(code.startsWith('LS1.'))
  const result=decodeAny(code)
  assert(result.ok&&result.type==='scene'&&result.scene.kind===kind)
  assert.equal(encodeScene(result.scene),code)
  return result.scene
}
async function link({p,dir,copy},code){
  const url=await copy(p,'复制场景链接')
  assert.equal(url,dir+'#s='+code)
  assert.equal(decodeAny(url).type,'scene')
  return url
}
async function paste(p,click,text,potion=false){
  await click(p,potion?'领养':'导入')
  await p.getByLabel('导入口令').fill(text)
  await click(p,potion?'确认导入':'还原作品')
  await p.getByRole('dialog').waitFor({state:'hidden'})
}
async function flora(ctx){
  const {p,click,open,ready,code,out}=ctx
  await click(p,'种入庭院')
  await click(p,'同株复制');await click(p,'自动摆放一株')
  await click(p,'夜')
  await p.getByRole('switch',{name:'夜灯'}).click()
  const download=p.waitForEvent('download')
  await click(p,'导出花圃')
  const file=join(out,'garden.ls1')
  await (await download).saveAs(file)
  const text=await readFile(file,'utf8'),garden=scene(text,'garden')
  assert.equal(garden.time,0);assert.equal(garden.lamp,0)
  assert.equal(garden.instances.length,2);assert.equal(garden.instances[1].variant,null)
  assert.equal(garden.recipes.length,1)
  const url=await link(ctx,text)
  await click(p,'移除选中花株')
  await p.locator('input[accept*=".ls1"]').setInputFiles(file)
  const saved=page=>page.evaluate(()=>localStorage.getItem('flower-book.v1.garden'))
  await p.waitForFunction(()=>document.querySelector('canvas[data-count="2"]'))
  assert.equal(await saved(p),text)
  const fresh=await open(url);await ready(fresh)
  assert.equal(await saved(fresh),text)
  await fresh.close()
  const old=JSON.stringify({version:'flora-garden-1',time:.721,lamp:.33,plants:[{code,x:.3,y:.72,instance:0}]})
  await p.locator('input[accept*=".ls1"]').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(old)})
  await p.waitForFunction(()=>document.querySelector('canvas[data-count="1"]'))
  const converted=scene(await saved(p),'garden')
  assert.equal(converted.instances[0].variant,0)
  assert.equal(converted.time,.721);assert.equal(converted.lamp,.33)
  await p.reload();await ready(p);await click(p,'我的庭院')
  assert.equal(await p.locator('canvas[data-frames]').getAttribute('data-phase'),'0.721')
  await p.evaluate(old=>localStorage.setItem('flower-book.v1.garden',old),old)
  await p.reload();await ready(p);await click(p,'我的庭院')
  assert.equal(await p.locator('canvas[data-frames]').getAttribute('data-phase'),'0.721')
  await paste(p,click,url)
  assert.equal(await saved(p),text)
  return {kind:'garden',length:text.length,instances:garden.instances.length,file:true,legacy:true,link:true}
}
async function coral(ctx){
  const {p,click,open,ready,shot}=ctx
  const canvas=p.locator('main>canvas')
  const local=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('tidal.studio.v1')))
  const exportReef=async(page,withLink=false)=>{
    await click(page,'导出礁盘口令')
    const text=await page.getByLabel('礁盘口令',{exact:true}).inputValue()
    const url=withLink?await link(ctx,text):undefined
    await click(page,'关闭')
    return {text,url}
  }
  await click(p,'海葵')
  const box=await canvas.boundingBox()
  const point=(x,y)=>[box.x+x*box.width,box.y+y*box.height]
  await click(p,'荧光色 4')
  await p.mouse.click(...point(.5,.415))
  await p.waitForFunction(()=>document.querySelector('main>canvas').dataset.strokes==='1')
  await click(p,'白天');await p.waitForTimeout(250)
  await click(p,'夜晚');await p.waitForTimeout(950)
  await shot(p,'coral-anemone')
  const original=(await local(p)).work
  assert.equal(original.species,'anemone')
  await click(p,'分享')
  const code=await p.getByLabel('作品口令').inputValue()
  assert.deepEqual(decodeAny(code).recipe,original)
  await click(p,'关闭')
  await click(p,'保存至图鉴')
  await click(p,'Remix')
  const remix=(await local(p)).work
  assert.equal(remix.lineage.remixOf,recipeId(original))
  await click(p,'基因拼接')
  await p.locator('.entry').first().click()
  const child=(await local(p)).work
  assert.equal(child.species,'anemone')
  assert.deepEqual(child.lineage.parents,[recipeId(remix),recipeId(original)])
  await click(p,'我的图鉴')
  assert.equal(await p.locator('.entry').count(),3)
  await click(p,'关闭')
  await click(p,'种入礁盘')
  await p.getByRole('slider',{name:'个体大小'}).press('End')
  await click(p,'添加海草')
  const before=parseReef((await local(p)).reef).sites[1]
  await p.getByRole('slider',{name:'海草高度'}).press('End')
  await p.getByRole('slider',{name:'叶片数'}).press('ArrowRight')
  await p.getByRole('slider',{name:'叶片弯曲'}).press('End')
  await click(p,'海草颜色 2')
  await p.mouse.move(...point(before.x,before.y));await p.mouse.down()
  await p.mouse.move(...point(.3,.61),{steps:10});await p.mouse.up()
  await click(p,'添加海草')
  await click(p,'海草颜色 3')
  await p.getByRole('slider',{name:'叶片数'}).press('ArrowLeft')
  await p.waitForTimeout(2300)
  await shot(p,'coral-anemone-seagrass')
  const {text,url}=await exportReef(p,true)
  const reef=parseReef(text),grass=reef.sites[1]
  scene(text,'reef')
  assert.equal(reef.sites.length,3);assert.equal(reef.time,1)
  assert.deepEqual(reef.sites[0].work,child)
  assert.equal(grass.work.species,'seagrass')
  assert.equal(grass.work.palette[0],'#68DFFF')
  assert.equal(grass.size,1);assert.equal(grass.work.topology.curl,1)
  assert(grass.work.topology.density>before.work.topology.density)
  assert(Math.abs(grass.x-.3)<.01&&Math.abs(grass.y-.61)<.01)
  await click(p,'移除海草')
  assert.equal(parseReef((await local(p)).reef).sites.length,2)
  await paste(p,click,text)
  assert.equal((await exportReef(p)).text,text)
  await p.reload();await ready(p)
  assert.equal((await local(p)).reef,text)
  const fresh=await open(url);await ready(fresh)
  assert.equal((await exportReef(fresh)).text,text)
  await fresh.close()
  await paste(p,click,oldReef)
  const converted=(await exportReef(p)).text
  assert.deepEqual(parseReef(converted),parseReef(oldReef))
  await p.evaluate(old=>{
    const key='tidal.studio.v1',data=JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify({...data,reef:old}))
  },oldReef)
  await p.reload();await ready(p)
  await p.getByRole('button',{name:/共创礁盘/}).click()
  assert.equal((await exportReef(p)).text,converted)
  return {kind:'reef',legacy:true,instances:3,length:text.length,anemone:recipeId(child),remix:true,hybrid:true,link:true,
    grass:{size:grass.size,x:grass.x,y:grass.y,topology:grass.work.topology,color:grass.work.palette[0],deletedAndRestored:true}}
}
async function potion(ctx){
  const {p,click,open,ready,code}=ctx
  const bundle=async(page,kind,withLink=false)=>{
    await click(page,kind==='图鉴'?'导出图鉴口令':'管理与导出')
    const text=await page.getByLabel(kind+'口令',{exact:true}).inputValue()
    const url=withLink?await link(ctx,text):undefined
    await click(page,'关闭')
    return {text,url}
  }
  const note='夜里会哼歌的灵芽 🌱'
  await click(p,'录入图鉴')
  await p.getByLabel('一句描述').fill(note);await click(p,'确认录入')
  await click(p,'分享')
  await p.getByAltText('作品二维码').waitFor()
  const saved=await p.getByLabel('作品口令').inputValue()
  assert.equal(decodeAny(saved).recipe.lineage.note,note)
  await click(p,'关闭')
  await click(p,'种入温室');await ready(p)
  await click(p,'创作台');await ready(p)
  await click(p,'换一组');await click(p,'种入温室');await ready(p)
  await click(p,'午夜')
  const room=await bundle(p,'温室',true)
  const greenhouse=scene(room.text,'greenhouse')
  assert.deepEqual(greenhouse.instances.map(i=>i.note),['',note])
  assert.equal(greenhouse.time,1)
  await click(p,'世界图鉴')
  const book=await bundle(p,'图鉴',true)
  const library=scene(book.text,'library')
  assert.equal(library.instances.length,2)
  for(const [kind,{text,url}] of [['图鉴',book],['温室',room]]){
    const fresh=await open(url)
    if(kind==='温室')await ready(fresh)
    assert.equal((await bundle(fresh,kind)).text,text)
    await fresh.close()
  }
  await paste(p,click,JSON.stringify({version:'灵芽1',kind:'温室',time:.31,items:[{code,note:'旧版领养'}]}),true)
  await ready(p)
  const old=scene((await bundle(p,'温室')).text,'greenhouse')
  assert.equal(old.time,.31);assert.equal(old.instances[0].note,'旧版领养')
  await p.reload();await ready(p);await click(p,'林间温室');await ready(p)
  assert.equal((await bundle(p,'温室')).text,encodeScene(old))
  await paste(p,click,room.text,true)
  assert.equal((await bundle(p,'温室')).text,room.text)
  return {library:book.text.length,greenhouse:room.text.length,order:true,note:true,legacy:true,links:true}
}
export const flows={flora,coral,potion}
