import { describe,it,expect } from 'vitest'
import { canonical, recipeId, variant } from '@liveflora/core-recipe'
import { encodeRecipe, shareLink } from '@liveflora/core-share'
import { anatomy, checked, createWork, forkWork, rarity, splice, topologyHash } from './genes'
import { normalReef, parseReef, populate, readCode, reefCode } from './reef'

describe('潮光 LF1',()=>{
  for(const kind of ['branch','jelly'] as const) it(kind+' · 50 个种子、六笔、口令和链接重载',()=>{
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
  it('24 个实例保留位置、变体、完整配方与作者，损坏或调换子作品拒绝',()=>{
    const reef=normalReef(populate(populate({sites:[],time:.76},b,9),a,24))
    const code=reefCode(reef),[meta,x,y]=code.split('~')
    expect(parseReef(code)).toEqual(reef)
    expect(new Set(reef.sites.map(s=>variant(s.work,s.salt).variantSeed)).size).toBe(24)
    expect(()=>parseReef([meta,y,x].join('~'))).toThrow()
    expect(()=>parseReef(code.slice(0,-3))).toThrow()
    expect(()=>populate(reef,a)).toThrow()
  })
})
