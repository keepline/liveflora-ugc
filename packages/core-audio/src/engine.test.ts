import { afterEach, expect, it, vi } from 'vitest'
import { AudioEngine } from './index'

// Minimal Web Audio graph: record connections and schedules without emulating DSP.
function mockAudio() {
  const clock = {sampleRate:48000,currentTime:1}
  function param() {
    return {value:0,setTargetAtTime:vi.fn(),setValueAtTime:vi.fn(),
      linearRampToValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()}
  }
  function node() {
    return {context:clock,connect:vi.fn((to:unknown)=>to),disconnect:vi.fn()}
  }
  function source() {
    return {...node(),start:vi.fn(),stop:vi.fn(),onended:null as null|(()=>void)}
  }
  const ctx = {
    ...clock,state:'running',destination:node(),resume:vi.fn(),close:vi.fn(),
    createGain:vi.fn(()=>({...node(),gain:param()})),
    createBiquadFilter:vi.fn(()=>({...node(),frequency:param(),Q:param(),type:''})),
    createAnalyser:vi.fn(node),
    createBuffer:vi.fn((_:number,length:number)=>{
      const samples = new Float32Array(length)
      return {getChannelData:()=>samples,length}
    }),
    createBufferSource:vi.fn(()=>({...source(),loop:false})),
    createOscillator:vi.fn(()=>({...source(),frequency:param()})),
  }
  vi.stubGlobal('navigator',{userActivation:{isActive:true}})
  vi.stubGlobal('AudioContext',class { constructor(){return ctx} })
  return ctx
}
const click = {isTrusted:true,type:'click'} as Event
afterEach(()=>vi.unstubAllGlobals())

it('routes existing event voices through one lowpass and post-filter analyser',async()=>{
  const ctx = mockAudio(), audio = new AudioEngine()
  audio.setBusLowpass({frequency:1150,q:.25})
  expect(audio.analyser).toBeUndefined()
  expect(await audio.unlock(click)).toBe(true)
  await audio.unlock(click)
  expect(ctx.createBiquadFilter).toHaveBeenCalledTimes(1)
  const master = ctx.createGain.mock.results[0].value
  const bus = ctx.createBiquadFilter.mock.results[0].value
  const meter = ctx.createAnalyser.mock.results[0].value
  expect(audio.analyser).toBe(meter)
  expect(master.connect).toHaveBeenCalledExactlyOnceWith(bus)
  expect(bus.connect).toHaveBeenCalledExactlyOnceWith(meter)
  expect(meter.connect).toHaveBeenCalledExactlyOnceWith(ctx.destination)
  expect([bus.type,bus.frequency.value,bus.Q.value]).toEqual(['lowpass',1150,.25])
  expect(audio.emit('bubble')).toBe(true)
  expect(ctx.createGain.mock.results[1].value.connect).toHaveBeenCalledWith(master)
  audio.setBusLowpass({enabled:false})
  expect(bus.frequency.setTargetAtTime).toHaveBeenLastCalledWith(24000,1,.02)
  audio.setBusLowpass({enabled:true})
  expect(bus.frequency.setTargetAtTime).toHaveBeenLastCalledWith(1150,1,.02)
  audio.setBusLowpass({frequency:-100,q:Infinity})
  expect(bus.frequency.setTargetAtTime).toHaveBeenLastCalledWith(20,1,.02)
  expect(bus.Q.setTargetAtTime).toHaveBeenLastCalledWith(.707,1,.02)
  audio.setMuted(true)
  expect(audio.emit('hum')).toBe(false)
  expect(master.gain.setTargetAtTime).toHaveBeenLastCalledWith(0,1,.015)
  await audio.destroy()
  expect(audio.analyser).toBeUndefined()
  for (const n of [master,bus,meter]) expect(n.disconnect).toHaveBeenCalledOnce()
})

it('queues ambient playback until unlock, reuses the loop and replaces only its color source',async()=>{
  const ctx = mockAudio(), audio = new AudioEngine()
  audio.startAmbient({color:'pink',cutoff:900,gain:.2})
  audio.startHum()
  audio.stopHum()
  expect(await audio.unlock(new Event('click'))).toBe(false)
  expect(ctx.createGain).not.toHaveBeenCalled()
  await audio.unlock(click)
  expect(ctx.createOscillator).not.toHaveBeenCalled()
  const bus = ctx.createBiquadFilter.mock.results[0].value
  expect(bus.frequency.value).toBe(24000)
  const filter = ctx.createBiquadFilter.mock.results[1].value
  const master = ctx.createGain.mock.results[0].value
  const amp = ctx.createGain.mock.results[1].value
  const first = ctx.createBufferSource.mock.results[0].value
  expect(first.loop).toBe(true)
  expect(first.connect).toHaveBeenCalledWith(filter)
  expect(filter.connect).toHaveBeenCalledWith(amp)
  expect(amp.connect).toHaveBeenCalledWith(master)
  expect(filter.frequency.value).toBe(900)
  const samples:Float32Array = ctx.createBuffer.mock.results[0].value.getChannelData()
  expect(samples.some(n=>n!==0)).toBe(true)
  audio.startAmbient({gain:2})
  audio.setAmbient({cutoff:50000})
  expect(ctx.createBufferSource).toHaveBeenCalledOnce()
  expect(amp.gain.setTargetAtTime).toHaveBeenLastCalledWith(1,1,.025)
  expect(filter.frequency.setTargetAtTime).toHaveBeenLastCalledWith(24000,1,.02)
  audio.setAmbient({color:'white'})
  expect(first.stop).toHaveBeenCalledOnce()
  expect(first.disconnect).toHaveBeenCalledOnce()
  const second = ctx.createBufferSource.mock.results[1].value
  expect(second.connect).toHaveBeenCalledWith(filter)
  audio.stopAmbient()
  audio.stopAmbient()
  expect(amp.gain.setTargetAtTime).toHaveBeenLastCalledWith(0,1,.015)
  expect(second.stop).toHaveBeenCalledExactlyOnceWith(1.12)
  second.onended!()
  for (const n of [second,filter,amp]) expect(n.disconnect).toHaveBeenCalledOnce()
  await audio.destroy()
})

it('modulates a single sustained carrier with a tunable LFO and fades both out',async()=>{
  const ctx = mockAudio(), audio = new AudioEngine()
  audio.startHum({pitch:310,gain:.08,vibratoRate:4,vibratoDepth:7})
  await audio.unlock(click)
  const [carrier,lfo] = ctx.createOscillator.mock.results.map(r=>r.value)
  const [master,depth,amp] = ctx.createGain.mock.results.map(r=>r.value)
  expect(lfo.connect).toHaveBeenCalledWith(depth)
  expect(depth.connect).toHaveBeenCalledWith(carrier.frequency)
  expect(carrier.connect).toHaveBeenCalledWith(amp)
  expect(amp.connect).toHaveBeenCalledWith(master)
  expect([carrier.frequency.value,lfo.frequency.value,depth.gain.value,amp.gain.value]).toEqual([310,4,7,0])
  audio.startHum({pitch:440})
  audio.setHum({vibratoRate:100,vibratoDepth:-3})
  expect(ctx.createOscillator).toHaveBeenCalledTimes(2)
  expect(carrier.frequency.setTargetAtTime).toHaveBeenLastCalledWith(440,1,.02)
  expect(lfo.frequency.setTargetAtTime).toHaveBeenLastCalledWith(20,1,.02)
  expect(depth.gain.setTargetAtTime).toHaveBeenLastCalledWith(0,1,.02)
  expect(amp.gain.setTargetAtTime).toHaveBeenLastCalledWith(.08,1,.025)
  audio.stopHum()
  audio.stopHum()
  expect(amp.gain.setTargetAtTime).toHaveBeenLastCalledWith(0,1,.015)
  for (const osc of [carrier,lfo]) expect(osc.stop).toHaveBeenCalledExactlyOnceWith(1.12)
  carrier.onended!()
  for (const n of [carrier,lfo,amp,depth]) expect(n.disconnect).toHaveBeenCalledOnce()
  await audio.destroy()
})

it('schedules a finite mapped hum and releases live sources when destroyed',async()=>{
  const ctx = mockAudio(), audio = new AudioEngine()
  audio.configure({v:1,theme:'potion',species:'芽',seed:4,topology:{},style:{},physics:{},daynight:{},
    audio:{pitch:.5},palette:['#773355'],strokes:[],lineage:{parents:[]}},{
    call:p=>({voice:'hum',pitch:300+p.pitch*100,duration:1.25,vibratoRate:3,gain:.1}),
  })
  await audio.unlock(click)
  expect(audio.emit('call',.5)).toBe(true)
  const [carrier,lfo] = ctx.createOscillator.mock.results.map(r=>r.value)
  expect([carrier.frequency.value,lfo.frequency.value]).toEqual([350,3])
  const amp = ctx.createGain.mock.results[2].value
  expect(amp.gain.linearRampToValueAtTime.mock.calls).toEqual([[.05,1.25],[0,2.25]])
  for (const osc of [carrier,lfo]) expect(osc.stop).toHaveBeenCalledWith(2.25)
  carrier.onended!()
  audio.startAmbient()
  audio.startHum()
  await audio.destroy()
  await audio.destroy()
  expect(audio.state).toBe('locked')
  expect(ctx.close).toHaveBeenCalledOnce()
  for (const {value} of [...ctx.createOscillator.mock.results.slice(2),...ctx.createBufferSource.mock.results]) {
    expect(value.stop).toHaveBeenCalledWith(1)
    expect(value.disconnect).toHaveBeenCalled()
  }
})
