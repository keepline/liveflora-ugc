import {Container, Sprite, Texture} from 'pixi.js'
import {createRng,deriveSeed} from '@liveflora/core-rng'
import {defaultAudioMap} from '@liveflora/core-audio'
import {createEngine,PluginRegistry,DayNightClock,FlowField,Spring,createFilter,PigmentLayer} from '@liveflora/core-engine'
import type {Engine,ThemePlugin} from '@liveflora/core-engine'
import type {RecipeV1,Stroke} from '@liveflora/core-recipe'
import {generateTopology,paper,branch,ROOT} from './art'
import type {Cluster} from './art'
import {hybridRules,audioMap} from './rules'

export function clusterPlugin(engine:Engine,r:RecipeV1):ThemePlugin<Cluster> {
  const {app}=engine
  const root=new Container()
  const pigment=new PigmentLayer(app.renderer,engine.quality)
  const clock=new DayNightClock()
  const grade=createFilter('grade')
  const layers:{sprite:Sprite; spring:Spring; phase:number}[]=[]
  const background=new Sprite()
  const lights=new Container()
  const sparks:{sprite:Sprite;x:number;y:number;phase:number}[]=[]
  const textures:Texture[]=[]
  let viewport=''
  const strokes:Stroke[]=[]
  function resize(){
    const {width:w,height:h}=app.screen
    const key=w+'x'+h
    if(viewport===key)return
    viewport=key
    if(background.texture!==Texture.EMPTY) background.texture.destroy(true)
    background.texture=Texture.from(paper(r.seed,w,h))
    background.width=w
    background.height=h
    const scale=Math.min(w,Math.max(1,h-46))/1000
    root.filterArea=app.screen
    for(const {sprite} of layers){
      sprite.position.set(w/2,h/2-14+(ROOT.y-500)*scale)
      sprite.width=sprite.height=scale*1000
    }
    pigment.sprite.width=w
    pigment.sprite.height=h
    if(strokes.length){pigment.clear();for(const s of strokes)pigment.deposit(s,r.palette)}
  }
  return {
    id:r.theme,species:['cluster'],generateTopology,
    audioMap:{...defaultAudioMap,...audioMap},hybridRules,
    buildDisplayObject(topology,style){
      root.addChild(background)
      for(const stem of topology.stems){
        const texture=Texture.from(branch(stem,topology,style))
        textures.push(texture)
        const sprite=new Sprite(texture)
        sprite.anchor.set(.5,ROOT.y/1000)
        root.addChild(sprite)
        layers.push({sprite,spring:new Spring(),phase:stem.phase})
      }
      root.addChild(pigment.sprite)
      const rng=createRng(deriveSeed(r.seed,'style')).fork('fireflies')
      const c=document.createElement('canvas')
      c.width=c.height=64
      const pen=c.getContext('2d')!
      const g=pen.createRadialGradient(32,32,0,32,32,32)
      g.addColorStop(0,'#fff9ce');g.addColorStop(.11,'#ffe497');g.addColorStop(.22,'#fac56566');g.addColorStop(1,'#f8aa2e00')
      pen.fillStyle=g;pen.fillRect(0,0,64,64)
      const glow=Texture.from(c)
      textures.push(glow)
      for(let i=0;i<48;i++){
        const sprite=new Sprite(glow)
        sprite.anchor.set(.5)
        sprite.scale.set(rng.range(.14,.66))
        lights.addChild(sprite)
        sparks.push({sprite,x:rng.range(-410,410),y:rng.range(-360,360),phase:rng.float()*6.28})
      }
      root.addChild(lights)
      root.filters=[grade]
      resize()
      return root
    },
    paintBrush(s){strokes.push(s);pigment.deposit(s,r.palette)},
    applyDayNight(t){
      clock.time=t
      const light=clock.sample()
      grade.setLighting(light)
      lights.alpha=light.glow
      lights.visible=light.glow>0
    },
    physicsStep(dt,field){
      resize()
      if(lights.visible){
        const {width,height}=app.screen
        const k=Math.min(width,height)/1000
        for(const {sprite,x,y,phase} of sparks){
          const a=field.time+phase
          sprite.position.set(width*.5+k*(x+15*Math.sin(a)),height*.5+k*(y+12*Math.cos(a*.74)))
          sprite.alpha=.6+.4*Math.sin(a*1.25)
        }
      }
      for(const {sprite,spring,phase} of layers) {
        const f=field.sample(phase/6.28,.3)
        sprite.rotation=spring.step(.045*f.x*(.65+Math.sin(field.time*1.4+phase)),dt)
      }
    },
    destroy(){
      root.removeFromParent()
      pigment.destroy()
      grade.destroy()
      background.texture.destroy(true)
      root.destroy({children:true})
      textures.forEach(t=>t.destroy(true))
    },
  }
}

export interface Scene {
  sync(r:RecipeV1):void
  disturb(x:number,y:number):void
  capture():HTMLCanvasElement
  destroy():void
}
export async function mountScene(canvas:HTMLCanvasElement,initial:RecipeV1):Promise<Scene> {
  const engine=await createEngine(canvas,{backend:new URLSearchParams(location.search).get('gpu')==='1'?'webgpu':'webgl'})
  const field=new FlowField()
  const registry=new PluginRegistry()
  let plugin:ThemePlugin<Cluster> | undefined
  let unregister:(()=>void) | undefined
  let lastKey='', previous:Stroke[]=[]
  const sync=(r:RecipeV1)=>{
    const key=JSON.stringify([r.theme,r.seed,r.topology,r.style,r.palette])
    const reset=lastKey!==key || previous.length>r.strokes.length ||
      previous.some((s,i)=>JSON.stringify(s)!==JSON.stringify(r.strokes[i]))
    if(!plugin || reset) {
      unregister?.()
      plugin?.destroy?.()
      plugin=clusterPlugin(engine,r)
      unregister=registry.register(plugin)
      const rng=createRng(deriveSeed(r.seed,'topology'))
      const cluster=plugin.generateTopology(r,rng)
      engine.app.stage.addChild(plugin.buildDisplayObject(cluster,r.style))
      field.seed=r.seed
      lastKey=key
      previous=[]
    }
    for(const s of r.strokes.slice(previous.length)) plugin.paintBrush(s)
    previous=r.strokes
    field.strength=r.physics.wind ?? .37
    plugin.applyDayNight(r.daynight.time ?? .5)
  }
  sync(initial)
  canvas.dataset.backend=engine.backend
  engine.app.ticker.add(ticker=>{
    const dt=Math.min(.05,ticker.deltaMS/1000)
    field.step(dt)
    plugin?.physicsStep(dt,field)
    canvas.dataset.frames=String(Number(canvas.dataset.frames || 0)+1)
    canvas.dataset.fps=String(engine.fps.fps)
  })
  return {sync,disturb:(x,y)=>field.disturb(x,y),capture:engine.snapshot,
    destroy(){unregister?.();plugin?.destroy?.();engine.destroy()}}
}
