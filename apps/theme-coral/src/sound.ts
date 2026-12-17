import { AudioEngine } from '@liveflora/core-audio'
import type { AudioEventMap } from '@liveflora/core-audio'
import type { Work } from './genes'

export const sounds:AudioEventMap={
  drip:p=>({voice:'drip',pitch:298+166*p.pitch,gain:.13}),
  current:{voice:'wind',noise:'pink',pitch:332,gain:.072,duration:.65},
  pulse:{voice:'modal',pitch:93,gain:.036,duration:1.18},
  bubble:p=>({voice:'bubble',pitch:242+185*p.pitch,gain:.058,duration:.34})
}

export class LagoonSound {
  private engine=new AudioEngine()
  private enabled=false
  private work?:Work
  private last=new Map<string,number>()
  private configure(r:Work){
    if(this.work!==r){
      this.engine.configure(r,sounds)
      this.work=r
    }
  }
  async toggle(e:Event){
    if(this.enabled){
      this.enabled=false
      this.engine.setMuted(true)
      this.engine.stopAmbient()
      return false
    }
    if(!await this.engine.unlock(e))return false
    this.engine.setVolume(1)
    this.engine.setBusLowpass({frequency:1150,q:.25})
    this.engine.setMuted(false)
    this.engine.startAmbient({color:'brown'})
    this.enabled=true
    return true
  }
  light(r:Work,glow:number){
    this.configure(r)
    if(!this.enabled)return
    const {gain,cutoff}=this.engine.ambient(glow)
    this.engine.setAmbient({gain,cutoff})
    this.engine.setBusLowpass({frequency:cutoff+430})
  }
  emit(voice:string,r:Work,delay=.15){
    const ctx=this.engine.analyser?.context
    if(!this.enabled||!ctx||ctx.currentTime-(this.last.get(voice)??-10)<delay)return
    this.configure(r)
    if(this.engine.emit(voice))this.last.set(voice,ctx.currentTime)
  }
  destroy(){void this.engine.destroy()}
}
