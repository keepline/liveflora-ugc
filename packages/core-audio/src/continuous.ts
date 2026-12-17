import { createRng } from '@liveflora/core-rng'

export type NoiseColor = 'white'|'pink'|'brown'
export type BusLowpassOptions = {frequency?:number, q?:number, enabled?:boolean}
export type AmbientOptions = {color?:NoiseColor, gain?:number, cutoff?:number}
export type HumOptions = {pitch?:number, gain?:number, vibratoRate?:number, vibratoDepth?:number}

export function noiseSamples(kind:NoiseColor,length:number,seed:number) {
  const r=createRng(seed), samples=new Float32Array(length)
  let a=0,b=0,c=0,brown=0
  for(let i=0;i<length;i++){
    const white=2*r.float()-1
    if(kind==='white') samples[i]=white
    else if(kind==='brown'){
      brown=.983*brown+.085*white
      samples[i]=brown
    } else {
      a=.99765*a+.099046*white
      b=.963*b+.2965164*white
      c=.57*c+1.0526913*white
      samples[i]=.18*(a+b+c+.1848*white)
    }
  }
  return samples
}

function bounded(n:number|undefined, fallback:number, min:number, max:number) {
  return n !== undefined && Number.isFinite(n) ? Math.min(max,Math.max(min,n)) : fallback
}

function tune(param:AudioParam, value:number, time:number, initial:boolean) {
  if (initial) param.value = value
  else param.setTargetAtTime(value,time,.02)
}

export function tuneBus(filter:BiquadFilterNode, options:BusLowpassOptions, initial=false) {
  const ctx = filter.context, nyquist = ctx.sampleRate/2
  const cutoff = options.enabled === false ? nyquist : bounded(options.frequency,nyquist,20,nyquist)
  tune(filter.frequency,cutoff,ctx.currentTime,initial)
  tune(filter.Q,bounded(options.q,.707,0,30),ctx.currentTime,initial)
}

function fadeOut(amp:GainNode, sources:AudioScheduledSourceNode[], immediate:boolean) {
  const now = amp.context.currentTime
  if (!immediate) amp.gain.setTargetAtTime(0,now,.015)
  for (const source of sources) source.stop(now + (immediate ? 0 : .12))
}

function loopBuffer(ctx:BaseAudioContext,color:NoiseColor,seed:number) {
  const length = Math.round(ctx.sampleRate*4), overlap = Math.round(ctx.sampleRate*.025)
  const buffer = ctx.createBuffer(1,length,ctx.sampleRate)
  const data = buffer.getChannelData(0), noise = noiseSamples(color,length+overlap,seed)
  data.set(noise.subarray(0,length))
  // Blend the continuation into the first 25 ms so the loop has no level jump.
  for (let i=0; i<overlap; i++) data[i] += (noise[length+i]-data[i])*(1-i/overlap)
  return buffer
}

export function createAmbient(ctx:BaseAudioContext,out:AudioNode,options:AmbientOptions,seed:number) {
  const filter = ctx.createBiquadFilter(), amp = ctx.createGain()
  filter.type = 'lowpass'
  amp.gain.value = 0
  filter.connect(amp).connect(out)
  let source:AudioBufferSourceNode, color:NoiseColor
  function set(next:AmbientOptions) {
    const now = ctx.currentTime
    tune(filter.frequency,bounded(next.cutoff,1200,20,ctx.sampleRate/2),now,!source)
    amp.gain.setTargetAtTime(bounded(next.gain,.045,0,1),now,.025)
    const nextColor = next.color ?? 'brown'
    if (source && color === nextColor) return
    // A playing AudioBufferSourceNode cannot be assigned a different buffer.
    const buffer = loopBuffer(ctx,nextColor,seed)
    if (source) { source.stop(); source.disconnect() }
    color = nextColor
    source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(filter)
    source.start()
  }
  set(options)
  function dispose() {
    source.disconnect()
    filter.disconnect()
    amp.disconnect()
  }
  function stop(immediate=false) {
    if (!immediate) source.onended = dispose
    fadeOut(amp,[source],immediate)
    if (immediate) dispose()
  }
  return {set,stop}
}

export function createHum(ctx:BaseAudioContext,out:AudioNode,options:HumOptions,duration?:number) {
  const carrier = ctx.createOscillator(), lfo = ctx.createOscillator()
  const depth = ctx.createGain(), amp = ctx.createGain()
  lfo.connect(depth).connect(carrier.frequency)
  carrier.connect(amp).connect(out)
  amp.gain.value = 0
  function set(next:HumOptions,initial=false) {
    const now = ctx.currentTime
    const pitch = bounded(next.pitch,380,20,Math.min(4000,ctx.sampleRate*.45))
    tune(carrier.frequency,pitch,now,initial)
    tune(lfo.frequency,bounded(next.vibratoRate,5.3,0,20),now,initial)
    tune(depth.gain,bounded(next.vibratoDepth,6,0,Math.min(pitch/2,100)),now,initial)
    const gain = bounded(next.gain,.045,0,1)
    if (duration === undefined) amp.gain.setTargetAtTime(gain,now,.025)
    else {
      const seconds = bounded(duration,1.5,.04,30)
      amp.gain.setValueAtTime(0,now)
      amp.gain.linearRampToValueAtTime(gain,now+seconds*.2)
      amp.gain.linearRampToValueAtTime(0,now+seconds)
    }
  }
  function dispose() {
    for (const node of [carrier,lfo,depth,amp]) node.disconnect()
  }
  function stop(immediate=false) {
    fadeOut(amp,[carrier,lfo],immediate)
    if (immediate) dispose()
  }
  carrier.onended = dispose
  set(options,true)
  const now = ctx.currentTime
  for (const osc of [carrier,lfo]) {
    osc.start(now)
    if (duration !== undefined) osc.stop(now+bounded(duration,1.5,.04,30))
  }
  return {set,stop}
}
