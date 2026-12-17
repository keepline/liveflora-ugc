import { deriveSeed } from '@liveflora/core-rng'
import type { RecipeV1 } from '@liveflora/core-recipe'
import { createAmbient, createHum, noiseSamples, tuneBus } from './continuous.ts'
import type { AmbientOptions, BusLowpassOptions, HumOptions, NoiseColor } from './continuous.ts'
export { noiseSamples }
export type { AmbientOptions, BusLowpassOptions, HumOptions, NoiseColor }

export type AudioParams=RecipeV1['audio']
export type Voice='bubble'|'drip'|'wind'|'brush'|'modal'|'night'|'hum'
export type SoundRecipe=HumOptions & {voice:Voice; duration?:number; noise?:NoiseColor}
export interface AudioEventMap {
  [event:string]:SoundRecipe | ((params:AudioParams,intensity:number)=>SoundRecipe) | undefined
}
export const defaultAudioMap:AudioEventMap={
  drip:{voice:'drip'},brush:{voice:'brush'},wind:{voice:'wind'},bubble:{voice:'bubble'},
  bloom:{voice:'modal'},night:{voice:'night'},hum:{voice:'hum',gain:.045},
}
const clamp=(x:number)=>Math.min(1,Math.max(0,x))

export type Envelope={attack:number;decay:number;sustain:number;hold:number;release:number}
export function adsr(gain:AudioParam,time:number,peak:number,e:Envelope) {
  const t1=time+e.attack,t2=t1+e.decay,t3=t2+e.hold
  gain.setValueAtTime(0,time)
  gain.linearRampToValueAtTime(peak,t1)
  gain.linearRampToValueAtTime(peak*e.sustain,t2)
  gain.setValueAtTime(peak*e.sustain,t3)
  gain.linearRampToValueAtTime(0,t3+e.release)
  return t3+e.release
}
export function sweep(ctx:BaseAudioContext,type:BiquadFilterType,from:number,to:number,duration:number,q=1) {
  const filter=ctx.createBiquadFilter()
  filter.type=type
  filter.Q.value=q
  filter.frequency.setValueAtTime(Math.max(1,from),ctx.currentTime)
  filter.frequency.exponentialRampToValueAtTime(Math.max(1,to),ctx.currentTime+duration)
  return filter
}

function tone(ctx:BaseAudioContext,out:AudioNode,start:number,end:number,duration:number,gain:number,delay=0) {
  const osc=ctx.createOscillator(), amp=ctx.createGain(), t=ctx.currentTime+delay
  osc.frequency.setValueAtTime(start,t)
  osc.frequency.exponentialRampToValueAtTime(end,t+duration*.55)
  const stop=adsr(amp.gain,t,gain,{attack:.004,decay:.22*duration,sustain:.28,hold:.04*duration,release:.74*duration})
  osc.connect(amp).connect(out)
  osc.start(t)
  osc.stop(stop)
}

export function modal(ctx:BaseAudioContext,out:AudioNode,pitch:number,gain:number,duration=1) {
  ;[1,1.498,2.013,2.734,4.16].forEach((ratio,i)=>
    tone(ctx,out,pitch*ratio,pitch*ratio,duration/(1+i*.42),gain/(1+i*1.8),i*.002))
}

export function ambientParams(glow:number,params:AudioParams={}) {
  const night=clamp(glow)
  return {gain:(.025+.065*(params.ambience ?? .45))*(1-.3*night),
    cutoff:350+500*(params.brightness ?? .5)+night*760, modulation:.12+.14*night}
}

export function playVoice(ctx:BaseAudioContext,out:AudioNode,s:SoundRecipe,seed:number) {
  const v=s.voice, pitch=s.pitch ?? 480, gain=s.gain ?? .13
  if(v==='hum'){
    createHum(ctx,out,s,s.duration ?? 1.5)
    return
  }
  if(v==='bubble') return tone(ctx,out,pitch*.65,pitch*2.5,s.duration ?? .23,gain)
  if(v==='drip'){
    tone(ctx,out,pitch*1.7,pitch*3.1,s.duration ?? .18,gain)
    return tone(ctx,out,pitch*.78,pitch*1.3,.29,gain*.48,.028)
  }
  if(v==='modal') return modal(ctx,out,pitch,gain,s.duration)
  const brush=v==='brush', d=s.duration ?? (brush?.19:2.4)
  const noise=ctx.createBufferSource(), amp=ctx.createGain()
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*d),ctx.sampleRate)
  buffer.getChannelData(0).set(noiseSamples(s.noise ?? (brush?'pink':'brown'),buffer.length,seed))
  noise.buffer=buffer
  const filter=sweep(ctx,'bandpass',brush?3100:pitch,brush?650:pitch*1.6,d,brush?.8:2)
  const t=ctx.currentTime
  const stop=adsr(amp.gain,t,gain,{attack:d*.12,decay:d*.1,sustain:.7,hold:d*.4,release:d*.38})
  if(!brush) {
    const mod=ctx.createOscillator(), depth=ctx.createGain()
    mod.frequency.value=v==='night'?.26:.12
    depth.gain.value=pitch*.38
    mod.connect(depth).connect(filter.frequency)
    mod.start(t)
    mod.stop(stop)
  }
  noise.connect(filter).connect(amp).connect(out)
  noise.start(t)
  noise.stop(stop)
}

export class AudioEngine {
  private ctx?:AudioContext
  private master?:GainNode
  private lowpass?:BiquadFilterNode
  private meter?:AnalyserNode
  private busOptions:BusLowpassOptions={}
  private ambientOptions:AmbientOptions={}
  private humOptions:HumOptions={}
  private ambientOn=false
  private humOn=false
  private ambience?:ReturnType<typeof createAmbient>
  private hum?:ReturnType<typeof createHum>
  private volume=.65
  private muted=false
  private serial=0
  private seed=0
  private params:AudioParams={}
  private map:AudioEventMap=defaultAudioMap
  get state(){return this.ctx?.state ?? 'locked'}
  get analyser(){return this.meter}
  configure(recipe:RecipeV1,map:AudioEventMap=defaultAudioMap) {
    this.params={...recipe.audio}
    this.seed=deriveSeed(recipe.seed,'audio')
    this.serial=0
    this.map=map
  }
  async unlock(event:Event) {
    if(!event.isTrusted || !/^(pointerdown|pointerup|click|touchend|keydown)$/.test(event.type) ||
      (navigator.userActivation && !navigator.userActivation.isActive)) return false
    if(!this.ctx) {
      this.ctx=new AudioContext()
      this.master=this.ctx.createGain()
      this.master.gain.value=this.muted?0:this.volume
      this.lowpass=this.ctx.createBiquadFilter()
      this.lowpass.type='lowpass'
      tuneBus(this.lowpass,this.busOptions,true)
      this.meter=this.ctx.createAnalyser()
      this.master.connect(this.lowpass).connect(this.meter).connect(this.ctx.destination)
      if(this.ambientOn) this.startAmbient()
      if(this.humOn) this.startHum()
    }
    const ctx=this.ctx
    await ctx.resume()
    return this.ctx===ctx && ctx.state==='running'
  }
  private updateGain(){
    if(this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted?0:this.volume,this.ctx.currentTime,.015)
  }
  setVolume(n:number){this.volume=clamp(n); this.updateGain()}
  setMuted(value:boolean){this.muted=value; this.updateGain()}
  setBusLowpass(options:BusLowpassOptions) {
    Object.assign(this.busOptions,options)
    if(this.lowpass) tuneBus(this.lowpass,this.busOptions)
  }
  startAmbient(options:AmbientOptions={}) {
    this.ambientOn=true
    this.setAmbient(options)
    if(!this.ambience && this.ctx && this.master)
      this.ambience=createAmbient(this.ctx,this.master,this.ambientOptions,deriveSeed(this.seed,'ambient'))
  }
  setAmbient(options:AmbientOptions) {
    Object.assign(this.ambientOptions,options)
    this.ambience?.set(this.ambientOptions)
  }
  stopAmbient() {
    this.ambientOn=false
    this.ambience?.stop()
    this.ambience=undefined
  }
  startHum(options:HumOptions={}) {
    this.humOn=true
    this.setHum(options)
    if(!this.hum && this.ctx && this.master)
      this.hum=createHum(this.ctx,this.master,this.humOptions)
  }
  setHum(options:HumOptions) {
    Object.assign(this.humOptions,options)
    this.hum?.set(this.humOptions)
  }
  stopHum() {
    this.humOn=false
    this.hum?.stop()
    this.hum=undefined
  }
  emit(event:string,intensity=1) {
    const entry=this.map[event]
    if(!this.ctx || !this.master || this.state!=='running' || !entry || this.muted) return false
    const s=typeof entry==='function'?entry(this.params,intensity):entry
    const pitch=s.pitch ?? 240+520*(this.params.pitch ?? .5)
    playVoice(this.ctx,this.master,{...s,pitch,gain:(s.gain ?? .16)*clamp(intensity)*(.5+(this.params.gain ?? .5))},
      deriveSeed(this.seed,String(this.serial++)))
    return true
  }
  ambient(glow:number) { return ambientParams(glow,this.params) }
  async destroy(){
    const ctx=this.ctx
    this.ambientOn=this.humOn=false
    this.ambience?.stop(true)
    this.hum?.stop(true)
    this.ambience=undefined
    this.hum=undefined
    this.master?.disconnect()
    this.lowpass?.disconnect()
    this.meter?.disconnect()
    this.master=undefined
    this.lowpass=undefined
    this.meter=undefined
    this.ctx=undefined
    await ctx?.close()
  }
}
