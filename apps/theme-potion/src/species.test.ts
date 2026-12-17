import {expect,it} from 'vitest'
import {canonical, recipeId, remix, variant} from '@liveflora/core-recipe'
import {createRng} from '@liveflora/core-rng'
import {encodeRecipe} from '@liveflora/core-share'
import {invent,generate,breed,outline,swatches,topologyHash,readRecipe,collection,readCollection} from './species'

it('locks 20 topology hashes and reconstructs LF1, independent of style, time and paint',()=>{
  const fixture='0vu6g4j 1tsllpk 1uit55w 0jncr8d 1sxi3va 0wzxkic 06y0mio 078diai 1koqfbf 16upptj 0khptt4 0t8ecc2 0okuegf 0a6mt2e 055zo1t 1o0ihl6 0ap5b2m 072uubi 1l7rzjl 06hk3b1'.split(' ')
  fixture.forEach((hash,seed)=>{
    const r=invent(seed)
    expect(topologyHash(r)).toBe(hash)
    const painted=canonical({...r,style:{...r.style,material:.8},daynight:{...r.daynight,time:0},
      strokes:[{x:.374,y:.58,color:5,r:.092,pigment:.8,t:1}]})
    const code=encodeRecipe(painted),loaded=readRecipe(code)
    expect(loaded).toEqual(painted)
    expect(encodeRecipe(loaded)).toBe(code)
    expect(topologyHash(loaded)).toBe(hash)
    expect(variant(loaded,123).id).toBe(recipeId(painted))
    expect(()=>readRecipe(code.slice(0,-1)+'!')).toThrow()
  })
})
function check(r:ReturnType<typeof invent>){
  const s=generate(r).spirit
  expect(swatches).toContainEqual(r.palette)
  expect(s.eyes).toHaveLength(2)
  const [l,h]=s.eyes
  expect(l).toEqual({...h,x:-h.x})
  expect(l.y+l.r).toBeLessThan(0)
  expect(l.r).toBeGreaterThanOrEqual(8)
  expect(l.r).toBeLessThanOrEqual(11)
  expect(h.x+h.r).toBeLessThan(s.rx*.6)
  expect(h.x).toBeGreaterThan(2*h.r)
  expect(s.rx/s.ry).toBeGreaterThanOrEqual(1)
  expect(s.rx/s.ry).toBeLessThan(1.42)
  expect(s.earLength/s.ry).toBeLessThan(.54)
  expect(s.foot/s.ry).toBeLessThan(.26)
  const p=outline(s)
  expect(p[0]).toEqual(p[12])
  for(let i=0;i<12;i+=3){
    const [x,y]=p[i], [a,b]=p[(i+11)%12], [c,d]=p[i+1]
    expect((x-a)*(d-y)-(y-b)*(c-x)).toBeCloseTo(0)
    expect((x-a)*(c-x)+(y-b)*(d-y)).toBeGreaterThan(0)
  }
}
it('checks paired upper eyes, proportions, smooth closure and harmony for 100 random seeds and their children',()=>{
  const rng=createRng(74103)
  for(let i=0;i<100;i++){
    const a=invent(rng.int(0,0xffffffff)),b=invent(rng.int(0,0xffffffff))
    const child=breed(a,b,i,'咕咕')
    check(a)
    check(child)
    for(const key of ['plant','spirit'] as const)
      expect([generate(a)[key],generate(b)[key]]).toContainEqual(generate(child)[key])
    expect(child.lineage.parents).toEqual([recipeId(a),recipeId(b)])
  }
})
it('restricts mutations to three outcomes at about 5% per child',()=>{
  let count=0
  const a=invent(6),b=invent(12)
  for(let i=0;i<1000;i++){
    const r=breed(a,b,i,'林')
    expect([0,1/3,2/3,1]).toContain(r.style.rare)
    if(r.style.rare)count++
  }
  console.info('mutations per 1000:',count)
  expect(count).toBeGreaterThan(25)
  expect(count).toBeLessThan(75)
})
it('preserves credits and notes, rejects invalid entries before accepting a collection',()=>{
  const a=invent(7),b=remix(a,{name:'莓果'},'荔枝')
  const entries=[a,b].map(recipe=>({recipe,note:'早起的小家伙',origin:'领养' as const}))
  const text=collection('图鉴',entries)
  expect(readCollection(text).entries).toEqual(entries)
  expect(readCollection(text).entries[1].recipe.lineage.remixOf).toBe(recipeId(a))
  expect(text).toMatch(/^LS1\./)
  expect(()=>readCollection(text+'!')).toThrow()
  const old=JSON.stringify({version:'灵芽1',kind:'图鉴',items:entries.map(e=>({code:encodeRecipe(e.recipe),note:e.note}))})
  expect(readCollection(old).entries).toEqual(entries)
  expect(()=>readCollection(old.replace(encodeRecipe(b),'bad'))).toThrow()
  expect(()=>readRecipe(encodeRecipe({...a,theme:'coral'}))).toThrow()
  expect(()=>readRecipe(encodeRecipe({...a,palette:['#000000']}))).toThrow()
  const garden=collection('温室',entries,.84)
  expect(readCollection(garden)).toEqual({kind:'温室',entries,time:.84})
  expect(readCollection('https://example.org/potion/#s='+garden)).toEqual({kind:'温室',entries,time:.84})
  expect(()=>collection('温室',entries,1.1)).toThrow()
  expect(()=>readCollection(JSON.stringify({version:'灵芽1',kind:'温室',time:2,items:[{}]}))).toThrow()
  expect(()=>readCollection(collection('温室',[entries[0],entries[0]]))).toThrow()
})
