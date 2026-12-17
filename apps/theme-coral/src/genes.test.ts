import { oldReef } from '../fixtures/legacy.ts'
import { describe,it,expect } from 'vitest'
import { canonical, recipeId, variant } from '@liveflora/core-recipe'
import { decodeScene, encodeRecipe, encodeScene, shareLink } from '@liveflora/core-share'
import { anatomy, checked, createGrass, createWork, leafCount, forkWork, rarity, splice, topologyHash } from './genes'
import { parseReef, populate, readCode, reefCode, reefScene } from './reef'

describe('潮光 LF1',()=>{
  for(const kind of ['branch','jelly','anemone'] as const) it(kind+' · 50 个种子、六笔、口令和链接重载',()=>{
    const hashes=new Set<string>()
    for(let seed=0;seed<50;seed++){
      const original=createWork(kind,seed,'蓝鲸')
      const r=canonical({...original,strokes:original.palette.map((_,i)=>({x:.4+i*.05,y:.28,r:.08,pigment:.86,color:i,t:i}))})
      const code=encodeRecipe(r)
      for(const text of [code,shareLink(r,'http://127.0.0.1:5172')]){
        const restored=checked(readCode(text))
        expect(restored).toEqual(r)
        expect(encodeRecipe(restored)).toBe(code)
        expect(topologyHash(restored)).toBe(topologyHash(original))
        expect(anatomy(restored)).toEqual(anatomy(original))
      }
      hashes.add(topologyHash(r))
    }
    expect(hashes.size).toBe(50)
  })
  it('固定种子拓扑指纹',()=>{
    expect(topologyHash(createWork('jelly',24816))).toBe('0yuimbg')
    expect(topologyHash(createWork('branch',24816))).toBe('195otho')
  })
  const a=createWork('jelly',24816,'鲸'),b=createWork('branch',8,'鱼')
  it('异种和错误口令拒绝',()=>{
    expect(()=>splice(a,b,42,'藻')).toThrow()
    expect(()=>checked(readCode(encodeRecipe({...a,theme:'potion'})))).toThrow()
    expect(()=>checked({...a,style:{}})).toThrow()
    expect(()=>readCode(encodeRecipe(a)+'0')).toThrow()
  })
  it('署名、交换、连续插值和突变表',()=>{
    const remix=forkWork(a,'藻')
    expect(remix.lineage.remixOf).toBe(recipeId(a))
    const donor=createWork('jelly',935,'月')
    let rare=0
    for(let seed=0;seed<500;seed++){
      const r=splice(remix,donor,seed,'灯')
      expect(r.lineage.parents).toEqual([recipeId(remix),recipeId(donor)])
      expect(r.lineage.credits?.map(c=>c.author)).toEqual(['鲸','藻','藻','月'])
      expect([a.topology.form,donor.topology.form]).toContain(r.topology.form)
      expect(r.style.bloom).toBeGreaterThan(remix.style.bloom)
      expect(r.style.bloom).toBeLessThan(donor.style.bloom)
      if(rarity(r)){rare++;expect(['金冕','极光','绯焰']).toContain(rarity(r))}
    }
    expect(rare).toBeGreaterThan(10)
    expect(rare).toBeLessThan(40)
  })
  it('24 个实例保留位置、变体、完整配方与作者，损坏口令拒绝',()=>{
    const reef=populate(populate({sites:[],time:.76},b,9),a,24)
    const code=reefCode(reef)
    expect(code).toMatch(/^LS1\./)
    expect(parseReef(code)).toEqual(reef)
    expect(new Set(reef.sites.map(s=>variant(s.work,s.salt).variantSeed)).size).toBe(24)
    expect(()=>parseReef(code.slice(0,-3))).toThrow()
    expect(()=>populate(reef,a)).toThrow()
  })
  it('海葵同类杂交、海草编辑和 LS1 字典保留完整位置与 32 位变体',()=>{
    const original=createWork('anemone',937,'阿星'),copy=forkWork(original,'白鲸')
    const child=splice(copy,original,123,'月')
    expect(child.species).toBe('anemone')
    expect(child.lineage.parents).toEqual([recipeId(copy),recipeId(original)])
    expect(()=>splice(child,a,49,'月')).toThrow()
    const grass=createGrass(273,'白鲸')
    const edited=canonical({...grass,topology:{density:1,curl:.19},palette:['#68DFFF']})
    expect(leafCount(edited)).toBe(16)
    const reef=populate(populate({sites:[],time:.67123},child),edited,3)
    Object.assign(reef.sites[1],{x:.123456,y:.81123,size:.66,salt:0xffffffff})
    reef.sites[2].salt=0
    const code=reefCode(reef)
    expect(parseReef('https://example.org/project/coral/#s='+code)).toEqual(reef)
    expect(reefCode(parseReef(code))).toBe(code)
    const result=decodeScene(code)
    expect(result.ok&&result.scene.recipes.length).toBe(2)
    const broken=reefScene(reef)
    broken.recipes[1]={...edited,topology:{}}
    expect(()=>parseReef(encodeScene(broken))).toThrow(/海草/)
    expect(()=>checked(edited)).toThrow()
    const duplicate=reefScene(reef)
    duplicate.instances[2].variant=0xffffffff
    expect(()=>parseReef(encodeScene(duplicate))).toThrow(/重复/)
  })
  it('读取旧版 LF1 礁盘清单并以 LS1 重导出',()=>{
    const old=oldReef
    const reef=parseReef(old)
    expect(reef).toEqual(populate({sites:[],time:1},createWork('branch',24816),2))
    expect(parseReef(reefCode(reef))).toEqual(reef)
    expect(()=>parseReef(old+'!')).toThrow()
  })
})
