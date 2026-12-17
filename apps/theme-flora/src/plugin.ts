import { Container, Sprite, Texture } from 'pixi.js'
import { createRng } from '@liveflora/core-rng'
import { Spring, DayNightClock, type ThemePlugin } from '@liveflora/core-engine'
import { defaultAudioMap } from '@liveflora/core-audio'
import type { RecipeV1, Stroke } from '@liveflora/core-recipe'
import { generateTopology, hybridRules, species, type Topology } from './recipe'
import { flower, foliage, mix } from './painting'
import { wash } from './wash'

export const sounds={...defaultAudioMap,
  brush:{voice:'brush',noise:'pink',gain:.22,duration:.15},
  wind:{voice:'wind',noise:'brown',pitch:390,duration:2.6,gain:.22},
  night:{voice:'night',noise:'pink',pitch:3700,duration:.36,gain:.2},
} as const

export function paint(t:Topology,r:RecipeV1,scale:number) {
  const layers=[foliage(t,r,scale),...t.heads.map((h,i)=>flower(h,r,scale,i))]
  for(const s of r.strokes)for(const l of layers)wash(l,s,r)?.(1)
  const parts=layers.map(layer=>({layer,texture:Texture.from(layer.ctx.canvas,true)}))
  return {parts,destroy(){for(const p of parts)p.texture.destroy(true)}}
}
export type Artwork=ReturnType<typeof paint>

// One texture set per distinct garden recipe. Variants only change the pose and lighting.
export function floraPlugin(r:RecipeV1,instance:number|null,art?:Artwork):ThemePlugin<Topology>&{finish():void} {
  const root=new Container(), branch=new Spring(0,76,10), crown=new Spring(0,35,7)
  const clock=new DayNightClock()
  const rng=instance===null?null:createRng(instance).fork('variant')
  const lean=rng?.range(-.124,.124)??0
  const scale=rng?.range(.87,1.08)??1
  const hue=rng?.pick(['#FFEEFA','#F2FFEC','#FFF3DE','#ECF8FF','#FFFFFF'])??'#FFFFFF'
  let parts:{sprite:Sprite,rim?:Sprite,angle:number,scale:number}[]=[]
  let work=art, run:((p:number)=>void)[]=[]
  let elapsed=0,night=0
  function finish(){
    for(const update of run)update(1)
    run=[]
  }
  return {
    id:'flora',species:Object.keys(species),generateTopology,hybridRules,audioMap:sounds,
    buildDisplayObject(top){
      work??=paint(top,r,1.65)
      root.pivot.set(393,770)
      root.scale.set(scale)
      parts=work.parts.map(({layer,texture},i)=>{
        const sprite=new Sprite(texture)
        sprite.anchor.set(.5)
        sprite.position.set(layer.cx,layer.cy)
        sprite.width=sprite.height=layer.span*(i&&rng?rng.range(.90,1.07):1)
        const angle=i&&rng?rng.range(-.18,.18):0
        if(i&&rng){sprite.x+=rng.range(-10,10);sprite.y+=rng.range(-10,10)}
        let rim:Sprite|undefined
        if(!art) {
          rim=new Sprite(texture)
          rim.anchor.set(.5)
          rim.position.set(sprite.x+1.8,sprite.y-2)
          rim.tint='#A5E5FE'
          root.addChild(rim)
        }
        root.addChild(sprite)
        return {sprite,rim,angle,scale:sprite.scale.x}
      })
      return root
    },
    finish,
    paintBrush(s:Stroke){
      finish()
      elapsed=0
      for(const {layer,texture} of work!.parts){
        const draw=wash(layer,s,r)
        if(draw)run.push(p=>{draw(p);texture.source.update()})
      }
    },
    applyDayNight(time){
      clock.time=time
      night=clock.sample().glow
      const warm=Math.max(0,1-Math.abs(time-.735)*9)
      for(const [i,p] of parts.entries()){
        p.sprite.tint=mix(mix(hue,'#FFD69B',warm),i?'#9AB1EC':'#709AC2',night)
        if(p.rim)p.rim.alpha=night*.82
        const close=i?night*(r.species==='lotus'?.17:.06):0
        p.sprite.scale.set(p.scale*(1-close),p.scale*(1-close*.38))
        p.rim?.scale.copyFrom(p.sprite.scale)
      }
    },
    physicsStep(dt,field){
      if(run.length) {
        const prev=elapsed
        elapsed+=dt
        const f=elapsed/(.64+r.style.wet*.86)
        if(f>=1)finish()
        else if(Math.floor(elapsed*25)!==Math.floor(prev*25))for(const update of run)update(f)
      }
      const force=field.sample(.5+lean,.4+lean)
      const dx=branch.step((force.x*.054+force.y*.038)*(.65+r.physics.elasticity),dt)
      root.rotation=lean+dx
      const lag=crown.step(dx,dt)
      for(let i=1;i<parts.length;i++){
        const {sprite,rim,angle}=parts[i]
        sprite.rotation=angle+lag*.73+(lag-dx)*1.65
        if(rim)rim.rotation=sprite.rotation
      }
    },
    destroy(){
      root.destroy({children:true})
      if(!art)work?.destroy()
    }
  }
}
