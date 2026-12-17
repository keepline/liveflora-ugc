import { createHash } from 'node:crypto'
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib'
import { expect, it, vi } from 'vitest'
import { canonical, packRecipe, recipeId } from '@liveflora/core-recipe'
import type { RecipeV1, Theme } from '@liveflora/core-recipe'
import {
  decodeAny, decodeRecipe, decodeScene, encodeRecipe, encodeScene, MAX_SCENE_BYTES,
  MAX_SCENE_CODE, sceneLink, shareLink,
} from './index'
import type { SceneV1 } from './index'

function work(theme:Theme,seed=1):RecipeV1 {
  return {v:1,theme,species:'芽',seed,topology:{},style:{},physics:{},daynight:{},audio:{},
    palette:['#BB2266'],strokes:[],lineage:{parents:[],note:'配方描述🌱'}}
}
const place = {recipe:0,x:0,y:1,size:1}
const garden:SceneV1 = {
  v:1,kind:'garden',theme:'flora',note:'春日',time:0,lamp:1,recipes:[work('flora')],
  instances:[{...place,variant:null},{...place,x:.365,variant:0},{...place,variant:0xffffffff}],
}
const origin = 'https://example.invalid'

it('uses the page directory by default and keeps explicit origin routing',()=>{
  const dir=origin+'/liveflora-ugc/flora/'
  const r=garden.recipes[0]
  vi.stubGlobal('document',{baseURI:dir+'index.html?gpu=1#r=old'})
  try {
    expect(shareLink(r)).toBe(dir+'#r='+encodeRecipe(r))
    expect(sceneLink(garden)).toBe(dir+'#s='+encodeScene(garden))
    expect(shareLink(r,origin+'/other/')).toBe(origin+'/flora/#r='+encodeRecipe(r))
    expect(sceneLink(garden,origin+'/other/')).toBe(origin+'/flora/#s='+encodeScene(garden))
  } finally { vi.unstubAllGlobals() }
})

// Build valid outer checksums independently to exercise the inner validation.
function wrap(bytes:Uint8Array) {
  const body = 'LS1.' + Buffer.from(bytes).toString('base64url')
  return body + '.' + crc32(body).toString(16).padStart(8,'0')
}
const forge = (value:unknown) => wrap(deflateRawSync(JSON.stringify(value)))
const wire = {...garden,recipes:[Buffer.from(packRecipe(garden.recipes[0])).toString('base64url')]}
function reject(code:string,pattern=/[\u4e00-\u9fff]/) {
  const result = decodeScene(code)
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.error).toMatch(pattern)
  expect(decodeAny(code).ok).toBe(false)
}

it('opens a core-v1 LF1 with full credits and reproduces its exact bytes and ID',()=>{
  const old = 'LF1.potion.Y2T6DwRsDM87Fz7ZsZOJjSEjNTM9o0STlaE4I7EgNY2RhaE4syr1P5Auz8xLYQDSJZm5YH5Jfl7qEaaFH-b8n2nM-J9ZxPrZ__-NDNVKBYlFqXklxUpW0UoVSjpKlUqxOkqJpSUZ-UVKVkpPds4EihWl5mZW-KcB-YlJyUB-XmJuKpDzbE7Hkx3dT3b1AIWSi1JTMsGmVCtlpsBVwg16PmUTyKD8HJDG_KLM9My8xByl2thaAA.98'
  const result = decodeRecipe(old)
  if (!result.ok) throw Error(result.error)
  expect(result.recipe.lineage).toEqual({parents:['x','y'],author:'乙',remixOf:'abc',name:'月下二',
    credits:[{id:'abc',author:'甲',role:'original'}]})
  expect(recipeId(result.recipe)).toBe('035k7po')
  expect(encodeRecipe(result.recipe)).toBe(old)
  for (const input of [old,'#r='+old,shareLink(result.recipe,origin)])
    expect(decodeAny(input)).toEqual({...result,type:'recipe'})
  expect(decodeRecipe(encodeRecipe(work('flora')))).toEqual({ok:true,recipe:work('flora')})
})

it('preserves garden light, null vs zero seeds, coordinates, notes and hash links',()=>{
  const code = encodeScene(garden)
  const link = sceneLink(garden,origin)
  expect(link).toBe(origin+'/flora/#s='+code)
  for (const input of [code,link,'#s='+code]) {
    expect(decodeScene(input)).toEqual({ok:true,scene:garden})
    expect(decodeAny(input)).toEqual({ok:true,type:'scene',scene:garden})
  }
  expect(decodeRecipe(code).ok).toBe(false)
  const empty = {...garden,recipes:[],instances:[]}
  expect(decodeScene(encodeScene(empty))).toEqual({ok:true,scene:empty})
})

it('stores canonical recipes once, remaps references and keeps reef order and salt',()=>{
  const a = {...work('coral'),style:{size:.25,tint:.1}}
  const b = {...a,lineage:{parents:[],note:'另一件作品'}}
  const copy = {...a,palette:['#bb2266'],style:{tint:.1,size:.25001}}
  const reef:SceneV1 = {v:1,kind:'reef',theme:'coral',time:.713,recipes:[a,copy,b],
    instances:[{...place,recipe:2,variant:2047},{...place,recipe:1,size:.6,variant:5},{...place,variant:0}]}
  const code = encodeScene(reef)
  const json = JSON.parse(inflateRawSync(Buffer.from(code.split('.')[1],'base64url')).toString())
  expect(json.recipes).toHaveLength(2)
  const result = decodeScene(code)
  if (!result.ok) throw Error(result.error)
  expect(result.scene.recipes).toEqual([canonical(a),canonical(b)])
  expect(result.scene.instances).toEqual(reef.instances.map((item,i)=>({...item,recipe:i===0?1:0})))
  expect(reef.instances.map(i=>i.recipe)).toEqual([2,1,0])
  expect(encodeScene(result.scene)).toBe(code)
})

it.each([
  ['garden','flora',32], ['reef','coral',24], ['greenhouse','potion',20], ['library','potion',200],
] as const)('round-trips a full %s and rejects excess instances and dictionary entries',(kind,theme,max)=>{
  const recipes = Array.from({length:max},(_,i)=>work(theme,i))
  const instances = recipes.map((_,i)=>({...place,recipe:max-1-i,note:i ? '第'+i+'株' : ''}))
  const scene:SceneV1 = {v:1,kind,theme,recipes,instances,...(kind==='library'?{}:{time:.84})}
  expect(decodeScene(encodeScene(scene))).toEqual({ok:true,scene})
  expect(()=>encodeScene({...scene,instances:[...instances,place]})).toThrow(/数量/)
  expect(()=>encodeScene({...scene,recipes:[...recipes,work(theme,max)]})).toThrow(/字典/)
  if (kind!=='garden') expect(()=>encodeScene({...scene,instances:[]})).toThrow(/数量/)
})

it('encodes large libraries without spreading the full payload into a function call',()=>{
  const recipes = Array.from({length:200},(_,i)=>{
    const recipe = work('potion',i)
    recipe.lineage.credits = Array.from({length:24},(_,j)=>{
      const hex = createHash('sha256').update(i+'/'+j).digest('hex')
      return {id:hex.slice(0,32),author:hex.slice(32),role:'parent'}
    })
    return recipe
  })
  const scene:SceneV1 = {v:1,kind:'library',theme:'potion',recipes,
    instances:recipes.map((_,recipe)=>({...place,recipe,note:'🌱'.repeat(120)}))}
  const code = encodeScene(scene)
  expect(code.length).toBeGreaterThan(131072)
  expect(decodeScene(code)).toEqual({ok:true,scene})
})

it('rejects invalid fields, cross-theme recipes, counts and bad references even with valid CRC',()=>{
  for (const patch of [
    {v:2},{kind:'reef'},{kind:'constructor'},{theme:'coral'},{lamp:-.1},{time:1.1},{unknown:1},
    {note:'x'.repeat(121)},{note:'a\nb'},{note:String.fromCharCode(0xd800)},
    {instances:Array(33).fill(place)},{recipes:Array(33).fill(wire.recipes[0])},
    ...[{recipe:1},{recipe:-1},{recipe:.1},{x:-.1},{y:1.01},{size:-1},{size:1.1},
      {variant:2**32},{variant:-1},{variant:1.5},{note:'\0'},{note:'x'.repeat(121)},{extra:true}]
      .map(p=>({instances:[{...place,...p}]})),
  ]) {
    expect(()=>encodeScene({...garden,...patch} as SceneV1)).toThrow(/[\u4e00-\u9fff]/)
    reject(forge({...wire,...patch}))
  }
  expect(()=>encodeScene({...garden,recipes:[work('potion')]})).toThrow(/题材/)
  expect(()=>encodeScene({...garden,instances:[{...place,x:NaN}]})).toThrow()
  reject(forge({...wire,recipes:[Buffer.from(packRecipe(work('potion'))).toString('base64url')]}),/题材/)
  reject(forge({...wire,recipes:[...wire.recipes,...wire.recipes]}),/重复/)
  reject(forge({...wire,recipes:['AQI']}))
})

it('fails closed on damaged, ambiguous, unsupported and oversized input',()=>{
  const code = encodeScene(garden)
  reject(code.replace('LS1.','LS2.'),/版本/)
  reject(code.slice(0,-1)+(code.endsWith('0')?'1':'0'),/校验/)
  reject('LS1.'+'a'.repeat(MAX_SCENE_CODE)+'.00000000',/过长/)
  reject(wrap(deflateRawSync(new Uint8Array(MAX_SCENE_BYTES+1))),/过大/)
  for (const bad of ['',code.slice(0,-3),code+'!',wrap(Uint8Array.of(255)),
    wrap(deflateRawSync(Uint8Array.of(255))),forge(null),'#s='+code+'&s='+code,'#s='+code+'&r='+encodeRecipe(work('flora'))])
    reject(bad)
})
