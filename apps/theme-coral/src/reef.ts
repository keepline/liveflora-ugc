import { quantize, recipeId } from '@liveflora/core-recipe'
import { decodeAny, decodeRecipe, encodeScene, SCENE_LIMITS, type SceneV1 } from '@liveflora/core-share'
import { hashToString, createRng } from '@liveflora/core-rng'
import { checked, checkedSite } from './genes.ts'
import type { Work } from './genes.ts'

export type Site={work:Work,x:number,y:number,size:number,salt:number}
export type Reef={sites:Site[],time:number}
export const limit=SCENE_LIMITS.reef.max
const q=(x:number)=>quantize(x,1023)
export function populate(reef:Reef,r:Work,total=reef.sites.length+1):Reef {
  if(total>limit) throw new Error('礁盘已满，请先移除一个生物')
  const sites=reef.sites.slice()
  for(let i=sites.length;i<total;i++){
    const rng=createRng(r.seed).fork('variant').fork(String(i))
    const jelly=r.species==='jelly'
    const order=[12,6,18,8,16,11,14,1,3,9,15,19,0,5,2,4,7,10,13,17,20,21,22,23][i]
    const x=.12+order%5*.19+rng.range(-.052,.052)+(Math.floor(order/5)%2?-.028:.028)
    const y=jelly?.214+Math.floor(order/5)*.171+rng.range(-.051,.051):.665+Math.floor(order/5)*.055
    const used=new Set(sites.map(s=>s.salt))
    let salt=rng.int(0,2047)
    while(used.has(salt)) salt=(salt+1)%2048
    if(r.species==='seagrass'){
      const n=sites.filter(s=>s.work.species==='seagrass').length
      sites.push({work:r,x:[.28,.73,.16,.85,.39,.64][n%6]+Math.floor(n/6)*.024,y:.662+(n%3)*.035-Math.floor(n/6)*.052,size:.76,salt})
    }else if(r.species==='anemone'){
      sites.push({work:r,x:q(x),y:q(y-.145),size:Math.max(.76,quantize(rng.range(.25,.93))),salt})
    }else sites.push({work:r,x:q(x),y:q(y),size:quantize(rng.range(.25,.93)),salt})
  }
  return {...reef,sites}
}

export function reefScene({sites,time}:Reef):SceneV1 {
  return {v:1,kind:'reef',theme:'coral',time,recipes:sites.map(s=>s.work),
    instances:sites.map(({x,y,size,salt},recipe)=>({recipe,x,y,size,variant:salt}))}
}
export const reefCode=(reef:Reef)=>encodeScene(reefScene(reef))
function fromScene(scene:SceneV1):Reef {
  if(scene.kind!=='reef'||scene.time===undefined)throw new Error('请选择带潮汐时间的礁盘')
  const works=scene.recipes.map(checkedSite)
  const used=new Set<number>()
  const sites=scene.instances.map(({recipe,x,y,size,variant:salt})=>{
    if(salt==null||used.has(salt))throw new Error('礁盘变体种子缺失或重复')
    used.add(salt)
    return {work:works[recipe],x,y,size,salt}
  })
  return {sites,time:scene.time}
}
export function readTransfer(text:string):Reef|Work {
  if(text.trimStart().startsWith('LF1.')&&text.includes('~'))return legacyReef(text)
  const result=decodeAny(text)
  if(!result.ok)throw new Error(result.error)
  return result.type==='scene'?fromScene(result.scene):checked(result.recipe)
}
export function parseReef(text:string):Reef {
  const result=readTransfer(text)
  if(!('sites' in result))throw new Error('需要整座礁盘的口令')
  return result
}
export function readCode(text:string) {
  const result=decodeRecipe(text)
  if(!result.ok) throw new Error(result.error)
  return result.recipe
}
// Phase 1 used a checksummed LF1 manifest followed by a tilde-separated dictionary.
function legacyReef(input:string):Reef {
  if(input.length>56000) throw new Error('礁盘口令过长')
  const [head,...items]=input.trim().split('~')
  const meta=readCode(head)
  if(meta.theme!=='coral'||meta.species!=='reef-1'||!meta.strokes.length||meta.strokes.length>limit ||
    items.length>limit||meta.lineage.name!==hashToString(items.join('~'))||meta.daynight.time===undefined)
    throw new Error('礁盘版本不支持或作品列表损坏')
  const works=items.map(code=>checked(readCode(code)))
  const sites=meta.strokes.map(s=>{
    const work=works[s.t%32]
    if(!work)throw new Error('礁盘缺少作品')
    return {work,x:s.x,y:s.y,size:s.r,salt:Math.floor(s.t/32)}
  })
  if(new Set(sites.map(s=>s.salt)).size!==sites.length || new Set(sites.map(s=>recipeId(s.work))).size!==works.length)
    throw new Error('礁盘索引重复或未使用')
  return {sites,time:meta.daynight.time}
}
