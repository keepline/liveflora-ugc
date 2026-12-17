import { canonical, cross, recipeId, type HybridRules, type RecipeV1 } from '@liveflora/core-recipe'
import { createRng, hashToString, type Rng } from '@liveflora/core-rng'
import { encodeRecipe } from '@liveflora/core-share'

export const species = { hydrangea: '绣球', lotus: '荷花' }
export type Kind = keyof typeof species
export const colors = ['花青', '胭脂', '藤黄', '石绿', '紫苑', '墨色']
const mineral = ['#3667AB', '#BE465F', '#E5AC3C', '#398975', '#8961A7', '#263F42']
const pond = ['#2C7693', '#CB516C', '#D9A22F', '#488564', '#94649A', '#334043']
const mutations = [
  ['#496A87','#D27975','#EEBF74','#41786F','#D79B5E','#213F47'],
  ['#3D817F','#B65770','#D9B347','#467660','#6AB3B2','#203945'],
]
export const randomSeed = () => 1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000
export function fresh(kind: Kind = 'hydrangea', seed=3721, author='花间客'): RecipeV1 {
  const lotus = kind === 'lotus'
  return canonical({
    v:1, theme:'flora', species:kind, seed,
    topology:{ size:.56, density:.61, leaf:lotus?1:0, bend:.53, form:lotus?1:0 },
    style:{ width:.45, wet:.66, bleed:.48, ink:.76, tint:lotus?.88:.12 },
    physics:{ wind:.32, elasticity:.62 }, daynight:{time:.5, lamp:1},
    audio:{ pitch:.38, gain:.46, ambience:.43 },
    palette:lotus?pond:mineral, strokes:[], lineage:{parents:[], name:lotus?'映日红':'雨霁蓝', author},
  })
}

// All entry points, including local storage and the scene file, use the same checks.
export function checked(input: RecipeV1) {
  const r = canonical(input)
  if(r.theme!=='flora' || !Object.hasOwn(species,r.species)) throw Error('仅支持花间集的绣球与荷花配方')
  if(r.palette.length!==6) throw Error('此花种需要六色颜料')
  const model=fresh(r.species as Kind)
  for(const group of ['topology','style','physics','audio','daynight'] as const)
    if(Object.keys(model[group]).some(key=>!Object.hasOwn(r[group],key))) throw Error('配方缺少花间集的参数')
  encodeRecipe(r)
  return r
}

export const hybridRules: HybridRules = {
  swap:{topology:['leaf','form'],style:['wet','width','tint'],daynight:['lamp','time']},
  swapChance:.5, palette:'mix', mutationChance:0,
}
export function breed(a:RecipeV1,b:RecipeV1,seed:number,name:string,author:string) {
  if(recipeId(a)===recipeId(b)) throw Error('请选择两株不同的作品')
  const child=cross(a,b,seed,hybridRules)
  child.species=child.topology.form>.5?'lotus':'hydrangea'
  // One bounded mutation roll per offspring, not one per parameter.
  const rng=createRng(seed).fork('mutation').fork('mineral')
  const rare=rng.float()<.05
  if(rare) child.palette=rng.pick(mutations)
  child.lineage={...child.lineage,name,author}
  return {recipe:checked(child),rare}
}

export function generateTopology(r:RecipeV1, rng:Rng) {
  const p=r.topology
  const lotus=r.species==='lotus'
  const bend=Math.round(rng.int(-56,56)*(.4+p.bend))
  const x=437+bend, y=rng.int(236,270)
  const radius=Math.round((lotus?164:173)*(.84+.28*p.size))+rng.int(-12,12)
  const left=x>414 || rng.int(0,1)===1
  const side=left?-1:1
  const leaves=Array.from({length:rng.int(6,9)},(_,i)=>{
    const k=i%2===0?1:-1
    const row=i>>1
    return { x:400+Math.round(bend*.35)+k*rng.int(0,38), y:460+row*65+rng.int(-23,18),
      dx:k*(rng.int(203,277)-row*12), dy: rng.int(-161,-68)+row*42,
      width:rng.int(44,74), curve:rng.int(-72,72), flip:rng.int(0,1) }
  })
  const heads=[
    {x,y,r:radius},
    {x:400+side*rng.int(138,172),y:y+rng.int(130,175),r:Math.round(radius*rng.range(.51,.64))},
    {x:400-side*rng.int(163,195),y:y+rng.int(155,197),r:rng.int(38,56)}
  ].map((h,i)=>{
    const count = lotus ? (i===2?5:rng.int(18,24)) :
      Math.round((i===0?61:i===1?35:12)*(.61+.55*p.density))+rng.int(-2,4)
    const florets=Array.from({length:count},(_,j)=>({
      angle:j*1375+rng.int(-70,70), spacing:rng.int(93,106),
      turn:rng.int(0,359),size:rng.int(81,119), petals:rng.int(0,4)===0?5:4,
      tilt:rng.int(-28,28),
    }))
    return {...h,florets,aspect:rng.int(80,94)}
  })
  return {lotus,bend,leaves,heads}
}
export type Topology = ReturnType<typeof generateTopology>
export const topology=(r:RecipeV1)=>generateTopology(r,createRng(r.seed).fork('topology'))
export const topologyHash=(r:RecipeV1)=>hashToString(JSON.stringify(topology(r)))
