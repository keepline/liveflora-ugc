import {it,expect} from 'vitest'
import {DayNightClock,FlowField,FpsMeter,Spring,VerletPoint} from './motion'
import {valueNoise,curlNoise,fbm,worley} from './noise'

it('covers sunrise, noon, night and wrapping time',()=>{
  const c=new DayNightClock(.5),day=c.sample()
  expect(day.glow).toBe(0)
  expect(day.sun.y).toBeCloseTo(1)
  const night=c.advance(.5)
  expect(night.t).toBe(0)
  expect(night.glow).toBe(1)
  expect(night.ambient[0]).toBeLessThan(day.ambient[0])
  expect(c.advance(.25).shadowLength).toBeGreaterThan(day.shadowLength)
})
it('noise remains finite with deterministic negative, fractional and large coordinates',()=>{
  for(const x of [-31.5,-.07,0,1433.1]){
    for(const n of [valueNoise,fbm,worley]){
      expect(n(x,3,9)).toBe(n(x,3,9))
      expect(n(x,3,9)).toBeGreaterThanOrEqual(0)
    }
    expect(Number.isFinite(curlNoise(x,3,5).x)).toBe(true)
  }
})
it('pointer impulses decay even with zero base wind',()=>{
  const field=new FlowField({strength:0})
  field.disturb(.5,.5)
  const initial=field.sample(.6,.5).x
  expect(initial).toBeGreaterThan(.5)
  field.step(1)
  expect(field.sample(.6,.5).x).toBeLessThan(initial*.1)
})
it('spring settles, Verlet anchors stay fixed, fps uses elapsed seconds',()=>{
  const spring=new Spring()
  for(let i=0;i<180;i++)spring.step(12,1/60)
  expect(spring.value).toBeCloseTo(12,3)
  const a=new VerletPoint({x:0,y:0},true), b=new VerletPoint({x:0,y:3})
  b.step({x:0,y:10},1/60)
  b.constrain(a,1)
  expect(b.position.y).toBeCloseTo(1)
  expect(a.position.y).toBe(0)
  const meter=new FpsMeter()
  for(let i=0;i<31;i++)meter.tick(1/60)
  expect(meter.fps).toBe(60)
})
