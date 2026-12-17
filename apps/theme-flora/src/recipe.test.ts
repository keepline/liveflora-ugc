import {describe,it,expect} from 'vitest'
import {encodeRecipe,decodeRecipe,shareLink} from '@liveflora/core-share'
import {canonical,recipeId,remix} from '@liveflora/core-recipe'
import {breed,checked,fresh,topologyHash} from './recipe'
import {appearance,bed,gardenFile,readGarden} from './scene'

describe('花间集 LF1',()=>{
  const a=fresh(), b=fresh('lotus',8065,'听雨')
  it('40 种子双品类，含笔迹、链接和样式变化的拓扑回归',()=>{
    const hashes=[]
    for(let i=0;i<40;i++) {
      const base=fresh(i%2?'lotus':'hydrangea',1001+i*179)
      const r=canonical({...base,strokes:[{x:.45,y:.31,r:.16,pigment:.84,color:i%6,t:i}]})
      for(const input of [encodeRecipe(r),shareLink(r,'http://127.0.0.1:5171')]) {
        const d=decodeRecipe(input)
        if(!d.ok) throw Error(d.error)
        expect(checked(d.recipe)).toEqual(r)
        expect(encodeRecipe(d.recipe)).toBe(encodeRecipe(r))
        expect(topologyHash(d.recipe)).toBe(topologyHash({...base,style:{...base.style,wet:0}}))
      }
      hashes.push(topologyHash(r))
    }
    expect(new Set(hashes).size).toBe(40)
    expect(hashes).toMatchSnapshot()
  })
  it('可重放的变体与整园，损坏和跨题材数据被拒绝',()=>{
    const plants=bed(a,true)
    const file=gardenFile({plants,time:.5,lamp:1})
    const restored=readGarden(file)
    expect(restored.plants).toEqual(plants)
    expect(restored.plants.map(appearance)).toEqual(plants.map(appearance))
    expect(new Set(plants.map(appearance)).size).toBe(20)
    expect(bed(a,false).every(p=>appearance(p)===null)).toBe(true)
    expect(file).toMatch(/^LS1\./)
    expect(()=>readGarden(file+'!')).toThrow()
    expect(()=>checked({...a,theme:'coral'})).toThrow()
    expect(()=>checked({...a,species:'cluster'})).toThrow()
    expect(()=>checked({...a,physics:{}})).toThrow()
    const doc={version:'flora-garden-1',time:.751,lamp:.343,
      plants:[null,0].map(instance=>({x:.45,y:.68,instance,code:encodeRecipe(a)}))}
    const old=readGarden(JSON.stringify(doc))
    expect(old.plants.map(p=>p.instance)).toEqual([null,0])
    expect(readGarden('https://example.org/flowers/#s='+gardenFile(old))).toEqual(old)
    expect(()=>readGarden(JSON.stringify({...doc,time:19}))).toThrow()
  })
  it('Remix、杂交不改亲本，双亲、花型与变异表可重放',()=>{
    const copy=remix(a,{},'青鸟')
    expect(copy.lineage.remixOf).toBe(recipeId(a))
    const gen=(seed:number)=>breed(copy,b,seed,'半夏','荷风')
    const kids=Array.from({length:200},(_,i)=>gen(1000+i))
    expect(kids[0]).toEqual(gen(1000))
    expect(kids[0].recipe.lineage.parents).toEqual([recipeId(copy),recipeId(b)])
    expect(kids[0].recipe.lineage.credits?.map(c=>c.author)).toContain('花间客')
    expect(new Set(kids.map(k=>k.recipe.species)).size).toBe(2)
    expect(kids.filter(k=>k.rare).length).toBeGreaterThan(0)
    expect(kids.filter(k=>k.rare).length).toBeLessThan(25)
    expect(a).toEqual(fresh())
  })
})
