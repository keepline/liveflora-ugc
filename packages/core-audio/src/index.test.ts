import {it,expect} from 'vitest'
import {ambientParams,AudioEngine,noiseSamples} from './index'
it('keeps audio locked until trusted input',async()=>{
  const a=new AudioEngine()
  expect(a.state).toBe('locked')
  expect(await a.unlock(new Event('click'))).toBe(false)
  expect(a.emit('drip')).toBe(false)
  a.setVolume(.2);a.setMuted(true)
  await a.destroy()
})
it('colors noise deterministically and responds to night glow',()=>{
  const variation=(values:Float32Array)=>values.slice(1).reduce((sum,v,i)=>sum+Math.abs(v-values[i]),0)
  const w=noiseSamples('white',2000,48),p=noiseSamples('pink',2000,48),b=noiseSamples('brown',2000,48)
  expect(b).toEqual(noiseSamples('brown',2000,48))
  expect(variation(w)).toBeGreaterThan(variation(p))
  expect(variation(p)).toBeGreaterThan(variation(b))
  expect(ambientParams(1).gain).toBeLessThan(ambientParams(0).gain)
})
