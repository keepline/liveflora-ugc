import { createRng, deriveSeed } from '@liveflora/core-rng'
import type { RecipeV1 } from '@liveflora/core-recipe'

export type NoiseColor='white'|'pink'|'brown'
export type AudioParams=RecipeV1['audio']
export type Voice='bubble'|'drip'|'wind'|'brush'|'modal'|'night'
export type SoundRecipe={voice:Voice; pitch?:number; gain?:number; duration?:number; noise?:NoiseColor}
export interface AudioEventMap {
  [event:string]:SoundRecipe | ((params:AudioParams,intensity:number)=>SoundRecipe) | undefined
}
export const defaultAudioMap:AudioEventMap={
  drip:{voice:'drip'},brush:{voice:'brush'},wind:{voice:'wind'},bubble:{voice:'bubble'},
  bloom:{voice:'modal'},night:{voice:'night'},
}
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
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
  private volume=.65
  private muted=false
  private serial=0
  private seed=0
  private params:AudioParams={}
  private map:AudioEventMap=defaultAudioMap
  get state(){return this.ctx?.state ?? 'locked'}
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
      this.master.connect(this.ctx.destination)
      this.updateGain()
    }
    await this.ctx.resume()
    return this.ctx.state==='running'
  }
  private updateGain(){
    if(this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted?0:this.volume,this.ctx.currentTime,.015)
  }
  setVolume(n:number){this.volume=clamp(n); this.updateGain()}
  setMuted(value:boolean){this.muted=value; this.updateGain()}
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
  async destroy(){ const ctx=this.ctx; this.master=undefined; this.ctx=undefined; await ctx?.close() }
}
