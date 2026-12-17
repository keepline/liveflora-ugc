import {AudioEngine,type AudioEventMap} from '@liveflora/core-audio'
import type {RecipeV1} from '@liveflora/core-recipe'

export const audioMap:AudioEventMap={
  drop:{voice:'drip',pitch:390,gain:.12},
  pop:{voice:'bubble',pitch:254,duration:.29},
  boing:p=>({voice:'bubble',pitch:140+p.pitch*155,duration:.19}),
  hum:p=>({voice:'hum',pitch:300+170*p.pitch,gain:.034,duration:1.5,vibratoRate:5.3,vibratoDepth:6}),
  breeze:{voice:'wind',pitch:380,noise:'brown',duration:4.6,gain:.075},
}
export class Sounds {
  engine=new AudioEngine()
  private next=0
  private enabled=false
  private night=false
  configure(r:RecipeV1){
    this.engine.configure(r,audioMap)
  }
  async toggle(event:Event){
    if(!this.enabled){
      if(!await this.engine.unlock(event))throw new Error('请点击按钮开启声音')
      this.next=0
    }
    this.enabled=!this.enabled
    this.engine.setMuted(!this.enabled)
    if(this.enabled)this.engine.emit('pop',.52)
    return this.enabled
  }
  tick(glow:number){
    const c=this.engine.analyser?.context
    if(!this.enabled||!c||document.hidden)return
    const t=c.currentTime
    const enteringNight=!this.night&&glow>=.38
    this.night=glow>=.38
    if(t<this.next&&!enteringNight)return
    this.next=t+4.2
    if(!this.night){this.engine.emit('breeze',this.engine.ambient(glow).gain*12);return}
    this.engine.emit('hum',glow)
  }
  destroy(){void this.engine.destroy()}
}
