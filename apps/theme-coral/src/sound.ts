import { ambientParams, noiseSamples, playVoice } from '@liveflora/core-audio'
import type { AudioEventMap } from '@liveflora/core-audio'
import { deriveSeed } from '@liveflora/core-rng'
import type { Work } from './genes'

export const sounds:AudioEventMap={
  drip:p=>({voice:'drip',pitch:298+166*p.pitch,gain:.13}),
  current:{voice:'wind',noise:'pink',pitch:332,gain:.072,duration:.65},
  pulse:{voice:'modal',pitch:93,gain:.036,duration:1.18},
  bubble:p=>({voice:'bubble',pitch:242+185*p.pitch,gain:.058,duration:.34})
}

// TODO(core-audio): use the shared AudioEngine once it exposes a filtered master bus.
export class LagoonSound {
  private ctx?:AudioContext
  private bus?:BiquadFilterNode
  private ambience?:GainNode
  private serial=0
  private last=new Map<string,number>()
  async toggle(e:Event){
    if(!e.isTrusted || !navigator.userActivation.isActive)return false
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext()
      const bus=this.bus=ctx.createBiquadFilter()
      bus.type='lowpass';bus.frequency.value=1150;bus.Q.value=.25
      bus.connect(ctx.destination)
      const loop=ctx.createBufferSource(),buffer=ctx.createBuffer(1,ctx.sampleRate*6,ctx.sampleRate)
      buffer.getChannelData(0).set(noiseSamples('brown',buffer.length,deriveSeed(135,'audio')))
      loop.buffer=buffer;loop.loop=true
      this.ambience=ctx.createGain();this.ambience.gain.value=.045
      loop.connect(this.ambience).connect(bus);loop.start()
    }else if(this.ctx.state==='running'){await this.ctx.suspend();return false}
    await this.ctx.resume()
    return this.ctx.state==='running'
  }
  light(r:Work,glow:number){
    if(!this.ctx||!this.bus||!this.ambience)return
    const params=ambientParams(glow,r.audio)
    this.ambience.gain.setTargetAtTime(params.gain,this.ctx.currentTime,.22)
    this.bus.frequency.setTargetAtTime(params.cutoff+430,this.ctx.currentTime,.22)
  }
  emit(voice:string,r:Work,delay=.15){
    const ctx=this.ctx, map=sounds[voice]
    if(ctx?.state!=='running'||!this.bus||!map||ctx.currentTime-(this.last.get(voice)??-10)<delay)return
    this.last.set(voice,ctx.currentTime)
    playVoice(ctx,this.bus,typeof map==='function'?map(r.audio,1):map,deriveSeed(deriveSeed(r.seed,'audio'),String(this.serial++)))
  }
  destroy(){void this.ctx?.close()}
}
