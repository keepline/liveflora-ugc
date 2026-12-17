import { quantize, recipeId } from '@liveflora/core-recipe'
import { decodeRecipe, encodeRecipe } from '@liveflora/core-share'
import { hashToString, createRng } from '@liveflora/core-rng'
import { checked } from './genes.ts'
import type { Work } from './genes.ts'

export type Site={work:Work,x:number,y:number,size:number,salt:number}
export type Reef={sites:Site[],time:number}
export const limit=24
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
    sites.push({work:r,x:q(x),y:q(y),size:quantize(rng.range(.25,.93)),salt})
  }
  return {...reef,sites}
}

// TODO(core-share): replace the scene manifest with a native, length-bounded scene codec.
// Each LF1 entry keeps its own CRC and validation. The manifest binds the ordered dictionary.
export function reefCode({sites,time}:Reef) {
  if(!sites.length || sites.length>limit) throw new Error('礁盘需要 1 至 24 个生物')
  const dictionary=new Map<Work,string>()
  for(const {work} of sites)if(!dictionary.has(work))dictionary.set(work,encodeRecipe(work))
  const works=[...new Set(dictionary.values())]
  const manifest:Work={v:1,theme:'coral',species:'reef-1',seed:1,topology:{},style:{},physics:{},audio:{},
    palette:['#FFFFFF'],daynight:{time},lineage:{parents:[],name:hashToString(works.join('~'))},
    strokes:sites.map(s=>({x:s.x,y:s.y,r:s.size,color:0,pigment:1,t:s.salt*32+works.indexOf(dictionary.get(s.work)!)}))}
  return [encodeRecipe(manifest),...works].join('~')
}
export function readCode(text:string) {
  const result=decodeRecipe(text)
  if(!result.ok) throw new Error(result.error)
  return result.recipe
}
export function parseReef(input:string):Reef {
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
export const normalReef=(r:Reef)=>({...r,time:quantize(r.time),sites:r.sites.map(s=>({...s,x:q(s.x),y:q(s.y),size:quantize(s.size)}))})
