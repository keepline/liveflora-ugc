import { Container, Sprite, Texture } from 'pixi.js'
import { createEngine, DayNightClock, FlowField, PluginRegistry } from '@liveflora/core-engine'
import { recipeId, variant } from '@liveflora/core-recipe'
import { createRng } from '@liveflora/core-rng'
import { toast } from '@liveflora/ui-kit'
import { Creature,Skin } from './creature'
import { lighting } from './light'
import { LagoonSound } from './sound'
import { plankton,seabed } from './seabed'
import { actions,attempt,useStudio } from './store'
import { anatomy,topologyHash } from './genes'
import type { Work } from './genes'

export async function lagoon(canvas:HTMLCanvasElement){
  const engine=await createEngine(canvas,{backend:location.search.includes('webgpu')?'webgpu':'webgl',quality:'high'})
  const {app}=engine
  const water=lighting('ocean'),wash=lighting('wash'),sky=new Sprite(Texture.WHITE)
  sky.filters=[water.filter]
  const bed=new Sprite(),plants=new Container(),dust=new Container()
  const particle=Texture.from(plankton(),true)
  const registry=new PluginRegistry()
  let detach:(()=>void)|undefined
  app.stage.addChild(sky,bed,dust,plants)
  const rng=createRng(48512).fork('style')
  const motes=Array.from({length:app.screen.width<600?141:245},()=>{
    const s=new Sprite(particle)
    s.anchor.set(.5);s.blendMode='add'
    const size=rng.pick([3,5,7,8,9,12,16,28,42])
    s.width=s.height=size
    s.tint=rng.pick([0xcfffff,0x9ffaff,0x5ddaff,0x6faaff,0xffbaa8])
    dust.addChild(s)
    return {s,x:rng.float(),y:rng.float(),k:rng.range(.25,1.5)}
  })
  const sound=new LagoonSound(),clock=new DayNightClock(),field=new FlowField({strength:.24,turbulence:.26,seed:435})
  const get=useStudio.getState
  let current:Creature[]=[],skins=new Map<string,Skin>()
  let t=0,frames=0,lightingTick=0
  const clear=(keepSkins=false)=>{
    detach?.();detach=undefined
    current.forEach(c=>c.destroy());current=[]
    if(!keepSkins){skins.forEach(s=>s.destroy());skins.clear()}
  }
  function build(){
    const s=get(),editor=s.view==='editor'
    clear(!editor)
    const used=new Set<string>()
    plants.filters=editor?[wash.filter]:null
    const add=(r:Work,code:string,seed?:number)=>{
      used.add(code)
      const shape=anatomy(r)
      if(!skins.has(code))skins.set(code,new Skin(r,shape,editor))
      const c=new Creature(r,skins.get(code)!,seed)
      if(!current.length)detach=registry.register(c)
      current.push(c);plants.addChild(c.buildDisplayObject(shape,r.style))
    }
    if(editor)add(s.work,'solo')
    else s.reef.sites.forEach(site=>{
      const v=variant(site.work,site.salt)
      add(site.work,v.id,v.variantSeed)
    })
    for(const [code,skin] of skins)if(!used.has(code)){skin.destroy();skins.delete(code)}
    canvas.dataset.count=String(current.length)
    canvas.dataset.skins=String(skins.size)
    canvas.dataset.variants=String(new Set(s.reef.sites.map(v=>v.salt)).size)
  }
  function update(s:ReturnType<typeof get>,prev?:ReturnType<typeof get>){
    const editor=s.view==='editor'
    if(prev?.view!==s.view){
      if(bed.texture!==Texture.EMPTY)bed.texture.destroy(true)
      bed.texture=Texture.from(seabed(!editor),true)
    }
    if(prev?.view!==s.view || !s.auto)clock.time=editor?s.work.daynight.time:s.reef.time
    if(prev?.view!==s.view)build()
    else if(editor&&s.work!==prev.work){
      const r=s.work,b=prev.work
      const same=r.seed===b.seed&&r.species===b.species&&JSON.stringify([r.topology,r.palette])===
        JSON.stringify([b.topology,b.palette])
      if(!same)build()
      else if(JSON.stringify(r.strokes)!==JSON.stringify(b.strokes)){
        if(r.strokes.length===b.strokes.length+1&&JSON.stringify(r.strokes.slice(0,-1))===JSON.stringify(b.strokes))
          current[0].paintBrush(r.strokes.at(-1)!)
        else build()
      }
      current[0].work=r
      if(same&&r.style.bloom!==b.style.bloom)current[0].updateBloom()
    }else if(!editor && s.reef!==prev.reef && (current.length!==s.reef.sites.length ||
        s.reef.sites.some((v,i)=>v.work!==prev.reef.sites[i].work||v.salt!==prev.reef.sites[i].salt)))build()
    if(!prev||prev.work!==s.work){
      canvas.dataset.id=recipeId(s.work);canvas.dataset.topology=topologyHash(s.work)
      canvas.dataset.strokes=String(s.work.strokes.length)
    }
  }
  update(get())
  const off=useStudio.subscribe(update)
  canvas.dataset.backend=engine.backend
  let drag:{index:number,x:number,y:number}|undefined
  let start:{x:number,y:number}|undefined
  const pos=(e:PointerEvent)=>{
    const rect=canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  const clamp=(u:number)=>Math.max(.06,Math.min(.94,u))
  function down(e:PointerEvent){
    if(!e.isPrimary||e.button!==0)return
    start=pos(e);canvas.setPointerCapture(e.pointerId)
    if(get().view==='reef'){
      const p=start
      const hits=current.map((c,i)=>({i,d:Math.hypot(c.root.x-p.x,c.root.y-p.y)/(c.root.scale.x*1000)}))
        .filter(o=>o.d<.43).sort((a,b)=>a.d-b.d)
      if(hits.length){
        const index=hits[0].i
        useStudio.setState({selected:index})
        drag={index,x:p.x-current[index].root.x,y:p.y-current[index].root.y}
      }
    }
  }
  function move(e:PointerEvent){
    const p=pos(e)
    field.disturb(p.x/app.screen.width,p.y/app.screen.height,1.55)
    if(Math.abs(e.movementX)+Math.abs(e.movementY)>4)sound.emit('current',get().work,.4)
    if(drag && current[drag.index]){
      const {width:w,height:h}=app.screen
      current[drag.index].root.position.set(w*clamp((p.x-drag.x)/w),h*clamp((p.y-drag.y)/h))
    }
  }
  function up(e:PointerEvent){
    const p=pos(e),s=get()
    if(s.view==='editor'&&start&&Math.hypot(p.x-start.x,p.y-start.y)<10){
      const pt=current[0].localPoint(p.x,p.y)
      if(pt){if(attempt(()=>actions.paint(pt)))sound.emit('drip',s.work,0)}
      else toast('点在生物身上，让荧光沿身体扩散',{id:'miss'})
    }
    if(drag&&current[drag.index]){
      const c=current[drag.index].root
      const idx=drag.index
      attempt(()=>actions.site(idx,{x:c.x/app.screen.width,y:c.y/app.screen.height}))
    }
    drag=undefined;start=undefined
  }
  function cancel(){drag=undefined;start=undefined}
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up)
  canvas.addEventListener('pointermove',move);canvas.addEventListener('pointercancel',cancel)
  app.ticker.add(ticker=>{
    const dt=Math.min(.05,ticker.deltaMS/1000),s=get(),editor=s.view==='editor'
    const {width:w,height:h}=app.screen
    t+=dt;field.step(dt)
    const light=s.auto?clock.advance(dt/64):clock.sample()
    const warm=Math.max(0,1-Math.abs(light.sun.y)*2.5),day=1-light.glow
    sky.width=bed.width=w;sky.height=bed.height=h
    bed.alpha=.87-.35*day
    water.set(t,day,warm,.5);wash.set(t,s.work.style.grain,0,0)
    if(t>lightingTick){
      sound.light(s.work,light.glow);sound.emit('bubble',s.work,4.3)
      lightingTick=t+.3
      if(s.auto)document.documentElement.style.setProperty('--tide',100*clock.time+'%')
    }
    for(const {s:star,x,y,k} of motes){
      star.x=w*x+Math.sin(t*.29+k*11)*14;star.y=h*((y+1-(t*k*.009)%1)%1)
      star.alpha=(.36+.24*Math.sin(t*k+22*y))*(.48+light.glow*.9)
    }
    current.forEach((c,i)=>{
      if(editor){
        const jelly=s.work.species==='jelly'
        const size=Math.min(w*(jelly?1.51:1.08),h*(w<650?.88:jelly?1.01:.914))
        c.setLayout(w*.5,h*(w<650?.45:jelly?.466:.443),size,w,h)
      }else if(i!==drag?.index){
        const site=s.reef.sites[i],grass=c.work.species==='seagrass'
        const scale=(.12+site.size*(grass?.38:c.work.species==='anemone'?.35:.24))*Math.min(w*.96,h)
        c.setLayout(site.x*w,site.y*h,scale,w,h)
        c.root.zIndex=Math.round(site.y*h)
      }
      c.applyDayNight(clock.time)
      if(c.physicsStep(dt,field))sound.emit('pulse',c.work,1.65)
    })
    canvas.dataset.frames=String(++frames)
  })
  return {sound,snapshot:engine.snapshot,time:()=>clock.time,destroy(){
    off();clear()
    canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up)
    canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointercancel',cancel)
    bed.texture.destroy(true);particle.destroy(true);water.filter.destroy();wash.filter.destroy()
    sound.destroy();engine.destroy()
  }}
}
export type Lagoon=Awaited<ReturnType<typeof lagoon>>
