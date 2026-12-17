import {AudioEngine,type AudioEventMap} from '@liveflora/core-audio'
import type {RecipeV1} from '@liveflora/core-recipe'

export const audioMap:AudioEventMap={
  drop:{voice:'drip',pitch:390,gain:.12},
  pop:{voice:'bubble',pitch:254,duration:.29},
  boing:p=>({voice:'bubble',pitch:140+p.pitch*155,duration:.19}),
  breeze:{voice:'wind',pitch:380,noise:'brown',duration:4.6,gain:.075},
}
export class Sounds {
  engine=new AudioEngine()
  private context?:AudioContext
  private next=0
  private enabled=false
  private night=false
  private pitch=.5
  configure(r:RecipeV1){
    this.pitch=r.audio.pitch
    this.engine.configure(r,audioMap)
  }
  async toggle(event:Event){
    if(!this.enabled){
      if(!await this.engine.unlock(event))throw new Error('请点击按钮开启声音')
      this.context??=new AudioContext()
      await this.context.resume()
      this.next=0
    }else await this.context?.suspend()
    this.enabled=!this.enabled
    this.engine.setMuted(!this.enabled)
    if(this.enabled)this.engine.emit('pop',.52)
    return this.enabled
  }
  tick(glow:number){
    const c=this.context
    if(!this.enabled||!c||document.hidden)return
    const t=c.currentTime
    const enteringNight=!this.night&&glow>=.38
    this.night=glow>=.38
    if(t<this.next&&!enteringNight)return
    this.next=t+4.2
    if(!this.night){this.engine.emit('breeze',this.engine.ambient(glow).gain*12);return}
    // TODO(core-audio): use a pitched hum voice when available.
    const voice=c.createOscillator(),lfo=c.createOscillator(),gain=c.createGain(),depth=c.createGain()
    voice.frequency.value=300+170*this.pitch
    voice.frequency.linearRampToValueAtTime(voice.frequency.value*1.18,t+.5)
    voice.frequency.linearRampToValueAtTime(voice.frequency.value*.96,t+1.35)
    lfo.frequency.value=5.3
    depth.gain.value=6
    lfo.connect(depth).connect(voice.frequency)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.034*glow,t+.32)
    gain.gain.linearRampToValueAtTime(0,t+1.5)
    voice.connect(gain).connect(c.destination)
    for(const node of [voice,lfo]){node.start();node.stop(t+1.6)}
  }
  destroy(){
    void this.engine.destroy()
    void this.context?.close()
  }
}
