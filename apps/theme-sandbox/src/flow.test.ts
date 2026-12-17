import {it,expect} from 'vitest'
import {createRng,deriveSeed} from '@liveflora/core-rng'
import {canonical,THEMES} from '@liveflora/core-recipe'
import {crc8,encodeRecipe,decodeRecipe,shareLink,readHash,MAX_CODE} from '@liveflora/core-share'
import {generateTopology} from './art'
import {sampleRecipe} from './sample'
import {studioStore} from './store'

for(const theme of THEMES){
  it(theme+' replays 100 seeds through LF1, links and canonical topology',()=>{
    for(let seed=0;seed<100;seed++){
      const r=sampleRecipe(theme,seed)
      const random=createRng(seed)
      for(let t=0;t<seed%24;t++)r.strokes.push({x:random.float(),y:random.float(),r:.035,color:random.int(0,5),pigment:.6,t})
      const code=encodeRecipe(r)
      expect(code).toMatch(/^LF1\.(flora|coral|potion)\.[\w-]+\.[0-9a-f]{2}$/)
      const link=shareLink(r,'https://example.invalid/')
      expect(readHash(link)).toBe(code)
      const result=decodeRecipe(code)
      expect(result).toEqual({ok:true,recipe:canonical(r)})
      expect(decodeRecipe(link)).toEqual(result)
      if(!result.ok)throw Error(result.error)
      const topology=()=>createRng(deriveSeed(seed,'topology'))
      expect(generateTopology(result.recipe,topology())).toEqual(generateTopology(r,topology()))
      expect(encodeRecipe(result.recipe)).toBe(code)
    }
  })
}
it('detects corrupt payloads, wrong outer themes, invalid versions and hostile size',()=>{
  const crc=(s:string)=>crc8(new TextEncoder().encode(s))
  expect(crc('123456789')).toBe(0xf4)
  const code=encodeRecipe(sampleRecipe())
  const wrap=(body:string)=>body+'.'+crc(body).toString(16).padStart(2,'0')
  const mismatch=wrap(code.slice(0,-3).replace('flora','coral'))
  for(const broken of ['',code+'a',code.replace('flora','coral'),code.replace('LF1','LF2'),
    mismatch,wrap('LF1.flora.abcd'),'LF1.flora.'+'a'.repeat(MAX_CODE)+'.ef','#r=%FF']){
    const result=decodeRecipe(broken)
    expect(result.ok).toBe(false)
    if(!result.ok)expect(result.error.length).toBeGreaterThan(4)
  }
})
it('allows undo/redo and clears redo after divergent edits',()=>{
  const store=studioStore(sampleRecipe('flora',1))
  const {put,back,forward}=store.getState()
  put(sampleRecipe('flora',2));back()
  expect(store.getState().recipe.seed).toBe(1)
  forward()
  expect(store.getState().recipe.seed).toBe(2)
  back();put(sampleRecipe('flora',3));forward()
  expect(store.getState().recipe.seed).toBe(3)
})
