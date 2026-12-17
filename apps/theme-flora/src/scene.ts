import { decodeAny, decodeRecipe, encodeScene, SCENE_LIMITS, type SceneV1 } from '@liveflora/core-share'
import { variant, type RecipeV1 } from '@liveflora/core-recipe'
import { checked } from './recipe'

export type Plant={recipe:RecipeV1,x:number,y:number,instance:number|null}
export const capacity=SCENE_LIMITS.garden.max
export function plant(recipe:RecipeV1,index:number,natural:boolean,x?:number,y?:number):Plant {
  const positions=[.38,.65,.16,.84,.5,.26,.74,.1,.91,.45]
  return {recipe, x:x??positions[index%10], y:y??(.64+.09*(index%4)),
    instance:natural?crypto.getRandomValues(new Uint32Array(1))[0]:null}
}
export function bed(r:RecipeV1,natural:boolean) {
  return Array.from({length:20},(_,i)=>{
    const row=i>>2, col=i%4
    return plant(r,i,natural,[.113,.304,.679,.855][col]+(row%2?.059:-.018),.541+row*.098+(col%2)*.019)
  })
}
export const appearance=(p:Plant)=>p.instance===null?null:variant(p.recipe,p.instance).variantSeed
export type Garden={plants:Plant[],time:number,lamp:number}
export function gardenScene({plants,time,lamp}:Garden):SceneV1 {
  return {v:1,kind:'garden',theme:'flora',time,lamp,recipes:plants.map(p=>p.recipe),
    instances:plants.map(({x,y,instance},recipe)=>({recipe,x,y,size:1,variant:instance}))}
}
export const gardenFile=(garden:Garden)=>encodeScene(gardenScene(garden))
export function gardenFromScene(scene:SceneV1):Garden {
  if(scene.kind!=='garden'||scene.time===undefined||scene.lamp===undefined)throw Error('请选择含昼夜和灯光的花圃')
  const recipes=scene.recipes.map(checked)
  const plants=scene.instances.map(({x,y,variant,recipe})=>({x,y,instance:variant??null,recipe:recipes[recipe]}))
  return {plants,time:scene.time,lamp:scene.lamp}
}
const unit=(x:unknown):x is number=>typeof x==='number' && x>=0 && x<=1
export function readGarden(data:string):Garden {
  if(!data.trimStart().startsWith('{')){
    const result=decodeAny(data)
    if(!result.ok)throw Error(result.error)
    if(result.type!=='scene')throw Error('请选择整座花圃的场景配方')
    return gardenFromScene(result.scene)
  }
  // Phase 1 JSON files and cached gardens remain readable.
  if(data.length>128*1024) throw Error('花圃文件过大')
  const doc=JSON.parse(data)
  if(doc?.version!=='flora-garden-1'||!Array.isArray(doc.plants)||doc.plants.length>capacity||!unit(doc.time)||!unit(doc.lamp))
    throw Error('花圃版本、株数或光照参数有误')
  const plants=doc.plants.map((p:Record<string,unknown>)=>{
    if(!p||!unit(p.x)||!unit(p.y)||!(p.instance===null||typeof p.instance==='number'&&Number.isInteger(p.instance)&&p.instance>=0&&p.instance<=0xffffffff)
      ||typeof p.code!=='string') throw Error('花圃位置或实例种子有误')
    const result=decodeRecipe(p.code)
    if(!result.ok) throw Error(result.error)
    return {x:p.x,y:p.y,instance:p.instance,recipe:checked(result.recipe)}
  })
  return {plants,time:doc.time,lamp:doc.lamp}
}
