import {expect,it} from 'vitest'
import {createRng,deriveSeed,hash32,hashToString,mulberry32,STREAMS} from './index'

it('pins the uint32 mulberry32 sequence',()=>{
  const next=mulberry32(1234)
  expect(Array.from({length:5},()=>next()*2**32)).toEqual([314799534,3021131492,3877737075,4168477787,175938938])
})
it('replays complete streams including Gaussian draws',()=>{
  function run(seed:number){
    const r=createRng(seed)
    return Array.from({length:128},()=>[r.float(),r.range(-1,1),r.int(-4,4),r.pick([3,8]),r.gaussian()])
  }
  expect(run(4294967295)).toEqual(run(-1))
  expect(run(42)).toEqual(run(42))
  expect(run(42)).not.toEqual(run(43))
})
it('forks relative to the initial seed, never to cursor position',()=>{
  const root=createRng(7331)
  const values=STREAMS.map(k=>root.fork(k).float())
  expect(new Set(values).size).toBe(STREAMS.length)
  for(const k of STREAMS){
    const child=root.fork(k)
    for(let i=0;i<130;i++){child.float();root.float()}
    expect(STREAMS.map(key=>root.fork(key).float())).toEqual(values)
    expect(root.fork(k).float()).toBe(createRng(deriveSeed(7331,k)).float())
  }
})
it('guards empty picks and invalid bounds',()=>{
  const r=createRng(0)
  expect(r.int(7,7)).toBe(7)
  expect(()=>r.pick([])).toThrow()
  expect(()=>r.int(3,2)).toThrow()
  expect(hash32(-1)).toBe(hash32(0xffffffff))
  expect(hashToString('花')).toMatch(/^[a-z0-9]{7}$/)
})
