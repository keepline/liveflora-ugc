import {expect,it} from 'vitest'
import {attribution,canonical,cross,MAX_BINARY,migrate,packRecipe,recipeId,remix,unpackRecipe,variant} from './index'
import type {RecipeV1} from './index'

const a:RecipeV1={v:1,theme:'flora',species:'牡丹',seed:4294967295,topology:{height:.16,shape:.4},
  style:{size:1},physics:{wind:0},daynight:{time:1},audio:{tone:.77},palette:['#a1f09C','#FF9933'],
  strokes:[{x:1,y:.25,t:65535,r:.23,pigment:.9,color:1}],lineage:{parents:[],name:'月下',author:'甲'}}
const b:RecipeV1={...a,strokes:[],seed:2,topology:{height:.8,shape:.2},palette:['#112233'],lineage:{parents:[],author:'乙'}}

it('reads and reproduces the pre-Phase 2 core-v1 binary without a note',()=>{
  const bytes=Buffer.from('0100ffffffff0600e789a1e4b8b902060068656967687429050073686170656601040073697a65ff01040077696e640001040074696d65ff010400746f6e65c402a1f09cff993301ff03143be6ffff2d007b22706172656e7473223a5b5d2c22617574686f72223a22e794b2222c226e616d65223a22e69c88e4b88b227d','hex')
  const restored=unpackRecipe(bytes)
  expect(restored).toEqual(canonical(a))
  expect(restored.lineage).not.toHaveProperty('note')
  expect(recipeId(restored)).toBe('00l0h8l')
  expect(packRecipe(a)).toEqual(new Uint8Array(bytes))
  expect(packRecipe({...a,lineage:{...a.lineage,note:undefined}})).toEqual(new Uint8Array(bytes))
})
it('round-trips a Unicode lineage note up to 120 code points',()=>{
  const r={...a,lineage:{...a.lineage,note:'月🌱'.repeat(60)}}
  expect(unpackRecipe(packRecipe(r))).toEqual(canonical(r))
  expect(recipeId(r)).not.toBe(recipeId(a))
})
it('rejects empty, malformed, control and overlong lineage notes',()=>{
  for(const note of ['', 'a'.repeat(121), '🌱'.repeat(121), String.fromCharCode(0xd800), String.fromCharCode(0xdfff),
    'a\nb', '\0', '\u007f', '\u009f', null, 5])
    expect(()=>migrate({...a,lineage:{...a.lineage,note}}), JSON.stringify(note)).toThrow()
})

it('packs x/y at 10 bits, RGB indexes, uint32 and full UTF-8',()=>{
  const expected=canonical(a),r=unpackRecipe(packRecipe(a))
  expect(r).toEqual(expected)
  expect(r.strokes[0]).toEqual({...a.strokes[0],y:256/1023,r:59/255,pigment:230/255})
  expect(r.palette[0]).toBe('#A1F09C')
  expect(packRecipe(r)).toEqual(packRecipe(a))
  expect(packRecipe(a).length-packRecipe({...a,strokes:[]}).length).toBe(7)
})
it('rejects future versions, invalid colors, extra fields and out of range records',()=>{
  for(const patch of [{v:2},{seed:-1},{seed:2**32},{seed:1.5},{palette:['#abcdef']},{palette:Array(9).fill('#010203')},
    {topology:{x:1.001}},{audio:{p:NaN}},{audio:{'bad.key':0}},{unknown:0},{theme:'other'}])
    expect(()=>migrate({...a,...patch})).toThrow()
})
it('fails closed on truncated binary, trailing bytes and overlong JSON',()=>{
  const bytes=packRecipe(a)
  for(let i=0;i<bytes.length;i++) expect(()=>unpackRecipe(bytes.slice(0,i))).toThrow()
  expect(()=>unpackRecipe(Uint8Array.of(...bytes,0))).toThrow()
  expect(()=>unpackRecipe(new Uint8Array(MAX_BINARY+1))).toThrow()
  expect(()=>canonical({...a,strokes:Array(64).fill({...a.strokes[0],x:.345})})).toThrow(/5 KB/)
})
it('canonicalizes param key order and preserves identity on re-encode',()=>{
  expect(recipeId({...a,topology:{shape:.4,height:.16}})).toBe(recipeId(a))
  expect(recipeId(a)).toBe(recipeId(unpackRecipe(packRecipe(a))))
})
it('retains all generations and both parents across remix and hybridization',()=>{
  const c=remix(a,{name:'月下二'},'丙')
  const d=remix(c,{name:'月下三'},'丁')
  expect(c.lineage.remixOf).toBe(recipeId(a))
  expect(d.lineage.remixOf).toBe(recipeId(c))
  expect(d.lineage.credits?.map(x=>x.author)).toEqual(['甲','丙'])
  const child=cross(d,b,12,{swap:{topology:['shape']},swapChance:1,mutationChance:0,palette:'b'})
  expect(child.lineage.parents).toEqual([recipeId(d),recipeId(b)])
  expect(attribution(child.lineage)).toMatch(/甲.*Remix 丙.*Remix 丁.*亲本 丁.*亲本 乙/)
  expect(child.strokes[0].color).toBe(0)
  expect(child.topology.shape).toBe(.2)
  expect(child.topology.height).toBeGreaterThan(.16)
  expect(child.topology.height).toBeLessThan(.8)
  expect(a.lineage.author).toBe('甲')
})
it('uses isolated mutation randomness and refuses cross-theme parents',()=>{
  expect(cross(a,b,42)).toEqual(cross(a,b,42))
  expect(cross(a,b,42,{mutationChance:1}).topology).not.toEqual(cross(a,b,42,{mutationChance:0}).topology)
  expect(()=>cross(a,{...b,theme:'potion'},1)).toThrow()
})
it('keeps variant seeds outside the serialized work',()=>{
  const one=variant(a,8),two=variant(a,9)
  expect(one).toEqual(variant(a,8))
  expect(one.variantSeed).not.toBe(two.variantSeed)
  expect(one.recipe).toEqual(two.recipe)
  expect(one.id).toBe(recipeId(a))
})
