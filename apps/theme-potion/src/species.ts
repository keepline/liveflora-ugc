import {canonical, cross, recipeId, type RecipeV1, type HybridRules} from '@liveflora/core-recipe'
import {createRng, hashToString, type Rng} from '@liveflora/core-rng'
import {decodeAny, decodeRecipe, encodeRecipe, encodeScene, type SceneV1} from '@liveflora/core-share'

export const drops = [
  ['蔷薇','#EB7488','绽放小花'], ['琥珀','#F6B444','点亮星纹'], ['新芽','#5ABC83','长出新叶'],
  ['月露','#52BBD9','凝成露珠'], ['暮紫','#A38ADD','浮现斑点'],
] as const
// Each trio is one complete swatch: spirit, bloom and foliage.
export const swatches = [
  ['#FFAB8B','#EE7882','#479679'],['#95DFBA','#FF937D','#429D8B'],
  ['#A8BEFF','#AB87DA','#468F8F'],['#FFC867','#F48073','#6D9C60'],
  ['#FA9FBA','#E894BE','#449782'],['#88D9E2','#7E99DB','#459E94'],
  ['#D3AAEF','#E781A4','#418C89'],['#A0F3EA','#BE83F6','#4085A0'],
].map(c=>[...c,...drops.map(d=>d[1])])
export const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const names=['杏桃','薄荷','雾蓝','蜜糖','樱桃','海盐','紫苏','极光']
const nick=(color:number,rng:Rng)=>names[color]+rng.pick(['啵啵','软糖','绵绵','团子','泡芙','球球','糯糯'])
export function invent(seed:number):RecipeV1{
  const root=createRng(seed), genes=root.fork('topology'), style=root.fork('style')
  const color=style.int(0,6)
  return canonical({v:1,theme:'potion',species:'budling',seed,
    topology:{plant:genes.float(),spirit:genes.float()},
    style:{material:0,rare:0},palette:swatches[color],strokes:[],
    physics:{bounce:.65,wind:.46},daynight:{time:.5,lift:.6},
    audio:{pitch:root.fork('audio').range(.25,.8),ambience:.32},
    lineage:{name:nick(color,style),author:'小药师',parents:[]}})
}

export function validate(r:RecipeV1){
  if (r.theme!=='potion'||r.species!=='budling'||!swatches.some(p=>p.join()===r.palette.join()) ||
    [r.topology.plant,r.topology.spirit,r.style.material,r.style.rare,r.physics.bounce,
      r.physics.wind,r.daynight.lift,r.daynight.time,r.audio.pitch,r.audio.ambience].some(v=>!Number.isFinite(v)) ||
      r.strokes.some(s=>s.color<3)) throw new Error('请使用灵芽工坊的共生物种配方')
  encodeRecipe(r)
  return r
}

export function readRecipe(text:string){
  const result=decodeRecipe(text)
  if(!result.ok)throw new Error(result.error)
  return validate(result.recipe)
}

export function generate(r:RecipeV1, rng=createRng(r.seed).fork('topology')){
  // Quantised genes can each be transferred as one unit. A new seed supplies only
  // missing genes. Animation, natural variations and paint never pick parts.
  const plant=Math.round(255*(r.topology.plant??rng.float()))
  const spirit=Math.round(255*(r.topology.spirit??rng.float()))
  const a=createRng(plant).fork('topology'), b=createRng(spirit).fork('topology')
  const rx=b.int(100,118), ry=b.int(84,99)
  const gap=b.int(34,44), eyeY=-b.int(12,19), eyeRadius=b.int(8,11)
  return {
    plant:{kind:a.int(0,2),tilt:a.int(-16,16),petals:a.int(6,9),leaves:Array.from({length:a.int(6,9)},(_,i)=>({
      side:i%2===0?-1:1,length:a.int(100,152),angle:a.int(38,77),width:a.int(32,53)
    })),buds:[a.int(252,320),a.int(195,258)]},
    spirit:{rx,ry,ear:b.int(0,2),earLength:b.int(25,44),foot:b.int(14,21),pattern:b.int(0,2),
      eyes:[{x:-gap,y:eyeY,r:eyeRadius},{x:gap,y:eyeY,r:eyeRadius}],tuft:b.int(-15,15),
      spots:Array.from({length:b.int(5,10)},()=>({x:b.int(-60,60),y:b.int(-63,-42),r:b.int(2,6)}))},
  }
}
export type Form=ReturnType<typeof generate>
export const topologyHash=(r:RecipeV1)=>hashToString(JSON.stringify(generate(r)))
// Four tangent-continuous cubics form a plump pear. Offsets are bounded
// fractions of the same two radii used to position the face and paws.
export function outline({rx:x,ry:y}:Form['spirit']){
  return [[0,-y],[.66*x,-y],[x,-.42*y],[x,.17*y],[x,.78*y],[.62*x,y],[0,y],
    [-.62*x,y],[-x,.78*y],[-x,.17*y],[-x,-.42*y],[-.66*x,-y],[0,-y]]
}
export const rules:HybridRules={swap:{topology:['plant','spirit']},swapChance:.5,mutationChance:0,palette:'a'}
export function breed(a:RecipeV1,b:RecipeV1,seed:number,author:string){
  if(recipeId(a)===recipeId(b))throw new Error('请选择两个不同的物种')
  const rng=createRng(seed).fork('mutation').fork('budling')
  const child=cross(a,b,seed,{...rules,palette:rng.pick(['a','b'] as const)})
  const rare=rng.int(1,100)<=5?rng.int(1,3):0
  child.style.rare=rare/3
  if(rare===1)child.style.material=.5
  if(rare===3)child.palette=swatches[7]
  child.lineage.author=author
  child.lineage.name=nick(swatches.findIndex(p=>p[0]===child.palette[0]),createRng(seed).fork('style'))
  // The same bounded generator reconstructs both inherited parts on every load.
  return validate(canonical(child))
}
export function rarity(r:RecipeV1){
  const rare=Math.round(r.style.rare*3)
  return rare?['','水晶异变','星纹异变','极光异变'][rare]:r.seed%7===0?'稀有':r.seed%3===0?'罕见':'普通'
}
export type Entry={recipe:RecipeV1;note:string;origin:'自创'|'领养'|'Remix'|'杂交'}
export type Collection='图鉴'|'温室'
export function collectionScene(kind:Collection,entries:Entry[],time=.5):SceneV1 {
  return {v:1,theme:'potion',kind:kind==='温室'?'greenhouse':'library',time:kind==='温室'?time:undefined,
    recipes:entries.map(e=>e.recipe),
    instances:entries.map(({note},recipe)=>({recipe,x:0,y:0,size:1,note}))}
}
export const collection=(kind:Collection,entries:Entry[],time=.5)=>encodeScene(collectionScene(kind,entries,time))
function checkUnique(entries:Entry[]){
  if(new Set(entries.map(e=>recipeId(e.recipe))).size!==entries.length)throw new Error('集合有重复物种')
}
export function collectionFromScene(scene:SceneV1):{kind:Collection;entries:Entry[];time:number}{
  if(scene.kind!=='library'&&scene.kind!=='greenhouse')throw new Error('请选择图鉴或温室口令')
  if(scene.kind==='greenhouse'&&scene.time===undefined)throw new Error('温室时刻无效')
  const recipes=scene.recipes.map(validate)
  const entries=scene.instances.map(({recipe,note})=>({
    recipe:recipes[recipe],note:note??recipes[recipe].lineage.note??'',origin:'领养' as const
  }))
  checkUnique(entries)
  return {kind:scene.kind==='library'?'图鉴':'温室',entries,time:scene.time??.5}
}
export function readCollection(text:string):{kind:Collection;entries:Entry[];time:number}{
  if(!text.trimStart().startsWith('{')){
    const result=decodeAny(text)
    if(!result.ok)throw new Error(result.error)
    if(result.type!=='scene')throw new Error('请使用集合口令')
    return collectionFromScene(result.scene)
  }
  // Read the original 灵芽1 JSON envelope, validating every LF1 before merging.
  if(text.length>600000)throw new Error('集合过大')
  const data=JSON.parse(text)
  if(data?.version!=='灵芽1'||!['图鉴','温室'].includes(data.kind)||!Array.isArray(data.items)
    ||!data.items.length||data.items.length>(data.kind==='温室'?20:200))throw new Error('集合格式或数量有误')
  if(data.kind==='温室'&&(!Number.isFinite(data.time)||data.time<0||data.time>1))throw new Error('温室时刻无效')
  const entries:Entry[]=data.items.map((item:Record<string,unknown>)=>{
    if(typeof item?.code!=='string'||typeof item.note!=='string'||item.note.length>100)throw new Error('图鉴条目无效')
    return {recipe:readRecipe(item.code),note:item.note,origin:'领养' as const}
  })
  checkUnique(entries)
  return {kind:data.kind,entries,time:data.time??.5}
}
