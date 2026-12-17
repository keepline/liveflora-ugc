import { canonical, cross, recipeId, remix } from '@liveflora/core-recipe'
import type { HybridRules, RecipeV1 } from '@liveflora/core-recipe'
import { createRng, hashToString } from '@liveflora/core-rng'
import type { Rng } from '@liveflora/core-rng'
import { encodeRecipe } from '@liveflora/core-share'

export type Work = RecipeV1
export type Kind = 'jelly' | 'branch'
export const kinds = { jelly: '水母', branch: '分枝珊瑚' }
export const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]
const spectra = [
  ['#59FFE3','#66C8FF','#B79CFF','#FF93D2','#FFAE85','#FFEE98'],
  ['#FF9F89','#FF83B8','#D8A4FF','#62D9FF','#8FFFDA','#FFDA86'],
  ['#BB9BFF','#74DAFF','#84FFF3','#FDA4DC','#FFD997','#FFA89B'],
  ['#78DFFF','#80FFE7','#ACABFF','#FFC0EE','#FF9D96','#FFF4A5'],
]
const mutations = [
  {name:'金冕', color:'#FFE14C'}, {name:'极光',color:'#AAFF52'}, {name:'绯焰',color:'#FF427D'},
]

export function createWork(kind:Kind, seed:number, author='潜水员'):Work {
  const root=createRng(seed), genes=root.fork('topology'), style=root.fork('style')
  const jelly=kind==='jelly'
  const name=style.pick(jelly?['星纱','镜月','云绡','幻蓝','月影','风铃']:['晚霞','绯羽','瑚光','赤潮','琉璃','千枝'])
  const palette=spectra[seed===24816 ? (jelly?0:1) : style.pick(jelly?[0,2,3]:[1,1,2,0])]
  return canonical({
    v:1,theme:'coral',species:kind,seed,
    topology:{form:genes.float(), density:genes.float(), reach:genes.float(), pattern:genes.float(), curl:genes.float()},
    style:{transparency:.38, bloom:.72, grain:.45, intensity:.8, rare:0},
    palette, strokes:[], physics:{spring:.56}, daynight:{time:.88}, audio:{pitch:style.float(),ambience:.55},
    lineage:{parents:[],name:(seed===24816?(jelly?'星纱':'绯羽'):name)+(jelly?'水母':'珊瑚'),author}
  })
}

export function checked(input:Work) {
  const r=canonical(input)
  const groups={topology:['form','density','reach','pattern','curl'],style:['transparency','bloom','grain','intensity','rare'],
    physics:['spring'],daynight:['time'],audio:['pitch','ambience']} as const
  if(r.theme!=='coral'||(r.species!=='jelly' && r.species!=='branch')||r.palette.length!==6 ||
    Object.entries(groups).some(([group,keys])=>keys.some(key=>!Object.hasOwn(r[group as keyof typeof groups],key))))
    throw new Error('只支持潮光工坊的水母或分枝珊瑚配方')
  encodeRecipe(r)
  return r
}
export const hybridRules:HybridRules={
  swap:{topology:['form','density','pattern','curl'],style:['rare']},mutationChance:0,palette:'mix'
}
export const rarity=(r:Work)=>mutations[Math.round(r.style.rare*3)-1]?.name
export function splice(a:Work,b:Work,seed:number,author:string) {
  if(a.species!==b.species || recipeId(a)===recipeId(b)) throw new Error('请选择两件不同的同类作品')
  const child=cross(a,b,seed,hybridRules)
  const mutation=createRng(seed).fork('mutation').fork('fluorescence')
  const rare=mutation.float()<.05 ? mutation.int(1,3):0
  child.style.rare=rare/3
  if(rare) child.palette[0]=mutations[rare-1].color
  child.lineage.author=author
  child.lineage.name=(rarity(child) || '双星')+(a.species==='jelly'?'水母':'珊瑚')
  return checked(child)
}
export const forkWork=(r:Work,author:string)=>checked(remix(r,{
  name:Array.from(r.lineage.name||'潮光').slice(0,20).join('')+' · Remix',
  style:{...r.style,bloom:r.style.bloom>.7?.57:.84},
},author))

export type Limb={x:number,y:number,u:number,v:number,bend:number,w:number,end:boolean}
export type Jelly={kind:'jelly',width:number,height:number,folds:number,pattern:number,arms:number,curl:number,
  threads:{at:number,length:number,phase:number,drift:number}[]}
export type Coral={kind:'branch',form:number,limbs:Limb[],pattern:number}
export type Anatomy=Jelly|Coral
export function grow(r:Work,rng:Rng):Anatomy {
  const {form,density,reach,pattern,curl}=r.topology
  if(r.species==='jelly'){
    const count=16+Math.round(density*16)
    return {kind:'jelly',width:221+Math.round(form*56),height:153+Math.round((1-form)*65),
      folds:12+rng.int(0,5)+Math.round(pattern*6),pattern:Math.round(pattern*2),arms:rng.int(4,6),curl,
      threads:Array.from({length:count},(_,i)=>({
        at:(i/(count-1)*2-1)*.96,length:rng.int(320,490)+Math.round(reach*65),phase:rng.int(0,628)/100,drift:rng.int(-96,96)
      }))}
  }
  // A context-sensitive binary branching grammar. Quantize joints before recursion.
  const type=Math.round(form*2), levels=4+Math.round(2*density), limbs:Limb[]=[]
  function branch(x:number,y:number,angle:number,len:number,w:number,n:number) {
    const a=angle*Math.PI/180
    const u=x+Math.round(Math.sin(a)*len), v=y-Math.round(Math.cos(a)*len)
    limbs.push({x,y,u,v,bend:rng.int(-12,12),w,end:n===0})
    if(!n) return
    const next=angle*(type===2?.88:.73), spread=[23,38,29][type]+curl*12
    for(const sign of [-1,1]){
      const turn=next+sign*rng.range(.45,1.15)*spread
      branch(u,v,Math.min(82,Math.max(-82,turn)),len*rng.range(.62,.86),Math.max(3,Math.round(w*rng.range(.6,.84))),n-1)
    }
  }
  for(let i=-2;i<=2;i++) branch(500+i*9,863,i*(type===2?37:30)+rng.int(-7,7),
    (129+reach*55)*(1-Math.abs(i)*.095),rng.int(25,43),levels-(i===0?0:1))
  return {kind:'branch',form:type,limbs,pattern:Math.round(pattern*2)}
}
export const anatomy=(r:Work)=>grow(r,createRng(r.seed).fork('topology'))
export const topologyHash=(r:Work)=>hashToString(JSON.stringify(anatomy(r)))
