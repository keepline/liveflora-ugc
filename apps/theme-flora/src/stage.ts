import {Container,Sprite,Texture} from 'pixi.js'
import {createEngine,DayNightClock,FlowField,PigmentLayer,PluginRegistry} from '@liveflora/core-engine'
import {AudioEngine} from '@liveflora/core-audio'
import {recipeId,type RecipeV1} from '@liveflora/core-recipe'
import {createRng} from '@liveflora/core-rng'
import {floraPlugin,paint,sounds,type Artwork} from './plugin'
import {topology,topologyHash} from './recipe'
import {appearance,type Plant} from './scene'
import {landscape,glowArt,haze} from './landscape'
import {clamp,mix,dot,paper} from './painting'
import {addDrop,addPlant,edit,safely,set,state,useStudio} from './store'

type Instance={plugin:ReturnType<typeof floraPlugin>,display:Container,holder:Container,place?:Plant,index:number}
const painted=(r:RecipeV1)=>JSON.stringify([r.seed,r.species,r.topology,r.style,r.palette,r.physics.elasticity])
export const audio=new AudioEngine()
export function activate(e:Event) {
  if(state().sound&&audio.state!=='running')void audio.unlock(e).catch(()=>set({sound:false}))
}

export async function mount(canvas:HTMLCanvasElement) {
  let resize=()=>{}
  const engine=await createEngine(canvas,{quality:'high',onResize:()=>resize()})
  const {app}=engine
  const clock=new DayNightClock(),field=new FlowField({gust:.84,turbulence:.25})
  const registry=new PluginRegistry()
  const ground=new Sprite(),moon=new Sprite(),mist=new Sprite()
  const trees=new Container(), marks=new PigmentLayer(app.renderer,'medium')
  const pad=paper(200,56)
  for(let i=32;i>0;i--)dot(pad,100,28,i*3,'#152E2710',i*.82)
  const padTexture=Texture.from(pad.canvas,true)
  const sprites:Instance[]=[]
  const cache=new Map<string,Artwork>()
  const focus=new Sprite(padTexture)
  focus.tint='#FFDF87'
  focus.anchor.set(.5)
  focus.blendMode='add'
  app.stage.addChild(ground,mist,moon,marks.sprite,focus,trees)
  let unregister:(()=>void)|undefined
  let time=-1,frames=0,editorScale=1
  let ambientDelay=0,cricketDelay=0
  let w=0,h=0
  const replace=(s:Sprite,canvas:HTMLCanvasElement)=>{
    if(s.texture!==Texture.EMPTY)s.texture.destroy(true)
    s.texture=Texture.from(canvas,true)
    s.width=w;s.height=h
  }
  function sky(){
    const {garden,r}=state()
    replace(ground,landscape(w,h,garden))
    replace(moon,glowArt(w,h,garden,r.daynight.lamp>.5))
  }
  function layout(){
    const {garden,selected}=state()
    editorScale=Math.min(w/794,h/827)
    marks.sprite.width=marks.sprite.height=editorScale*800
    marks.sprite.position.set(w*.5-400*editorScale,h*.46-380*editorScale)
    marks.sprite.alpha=.23
    marks.sprite.visible=!garden
    focus.visible=false
    for(const {holder,place,index} of sprites) {
      if(place) {
        const {x,y}=place
        holder.position.set(w*x,h*y)
        const scale=Math.min(w/1340,h/780)*(.201+(y-.48)*.34)
        holder.scale.set(scale)
        if(index===selected){
          focus.visible=true
          focus.position.copyFrom(holder.position)
          focus.width=scale*510;focus.height=scale*100
        }
      }else{
        holder.scale.set(editorScale)
        holder.position.set(w*.5-7*editorScale,h*.46+390*editorScale)
      }
    }
  }
  function release() {
    unregister?.()
    for(const s of sprites) {
      s.plugin.destroy?.()
      s.holder.destroy({children:true})
    }
    sprites.length=0
    for(const art of cache.values())art.destroy()
    cache.clear()
  }
  function build(){
    release()
    const {r,plants,garden}=state()
    marks.clear()
    const make=(recipe:RecipeV1,index:number,place?:Plant)=>{
      let art:Artwork|undefined
      if(place){
        const id=recipeId(recipe)
        if(!cache.has(id))cache.set(id,paint(topology(recipe),recipe,.73))
        art=cache.get(id)
      }
      const plugin=floraPlugin(recipe,place?appearance(place):null,art)
      if(!sprites.length)unregister=registry.register(plugin)
      const t=plugin.generateTopology(recipe,createRng(recipe.seed).fork('topology'))
      const holder=new Container()
      if(place){
        const shadow=new Sprite(padTexture)
        shadow.anchor.set(.5);shadow.scale.set(2.1,1.55)
        holder.addChild(shadow)
      }
      const display=plugin.buildDisplayObject(t,recipe.style)
      holder.addChild(display)
      sprites.push({plugin,display,holder,place,index})
    }
    if(garden)plants.forEach((p,i)=>make(p.recipe,i,p))
    else make(r,0)
    sprites.sort((a,b)=>(a.place?.y??0)-(b.place?.y??0))
    for(const s of sprites)trees.addChild(s.holder)
    layout()
    if(!garden)for(const stroke of r.strokes)marks.deposit(stroke,r.palette)
    time=-1
    canvas.dataset.count=String(sprites.length)
    canvas.dataset.variants=String(garden?new Set(plants.map(appearance).filter(n=>n!==null)).size:0)
  }
  function lighting(t:number){
    if(t===time)return
    time=t
    clock.time=t
    const {glow}=clock.sample()
    const morning=clamp(1-Math.abs(t-.28)*8.5),dusk=clamp(1-Math.abs(t-.725)*9)
    ground.tint=mix(mix(mix('#FFFFFF','#BBDAD9',morning),'#FFD298',dusk),'#324B69',glow**1.65)
    moon.alpha=clamp((glow-.45)/.55)
    mist.alpha=.58*morning+.28*dusk
    mist.tint=mix('#D2F0EE','#FFCC72',dusk)
    canvas.closest('main')?.classList.toggle('night',glow>.56)
    for(const {plugin} of sprites)plugin.applyDayNight(t)
    canvas.dataset.phase=String(t)
  }
  resize=()=>{
    w=app.screen.width;h=app.screen.height
    replace(mist,haze(w,h))
    sky();layout()
  }
  const metadata=()=>{
    const {r}=state()
    canvas.dataset.id=recipeId(r)
    canvas.dataset.topology=topologyHash(r)
    canvas.dataset.strokes=String(r.strokes.length)
    canvas.dataset.backend=engine.backend
    field.seed=r.seed
    field.strength=r.physics.wind
    audio.configure(r,sounds)
  }
  resize();build();metadata();lighting(state().r.daynight.time)
  const unsubscribe=useStudio.subscribe((s,last)=>{
    const {r,garden}=s
    if(s.sound!==last.sound)audio.setMuted(!s.sound)
    if(s.auto!==last.auto&&!s.auto)lighting(r.daynight.time)
    if(r!==last.r)metadata()
    if(garden!==last.garden||r.daynight.lamp!==last.r.daynight.lamp)sky()
    if(garden!==last.garden||garden&&s.plants!==last.plants||!garden&&painted(r)!==painted(last.r))build()
    else if(!garden&&JSON.stringify(r.strokes)!==JSON.stringify(last.r.strokes)) {
      if(r.strokes.length===last.r.strokes.length+1&&JSON.stringify(r.strokes.slice(0,-1))===JSON.stringify(last.r.strokes)){
        const stroke=r.strokes.at(-1)!
        marks.deposit(stroke,r.palette)
        sprites[0].plugin.paintBrush(stroke)
      }else build()
    } else if(s.selected!==last.selected)layout()
    if(!s.auto||time===-1||r.daynight.time!==last.r.daynight.time)lighting(r.daynight.time)
  })
  app.ticker.add(ticker=>{
    const dt=Math.min(.05,ticker.deltaMS/1000)
    if(state().auto)lighting(clock.advance(dt/60).t)
    if(mist.alpha>0){
      mist.width=w*1.07
      mist.x=(Math.sin(field.time*.18)*.032-.035)*w
    }
    field.step(dt)
    for(const s of sprites)s.plugin.physicsStep(dt,field)
    if(state().sound&&audio.state==='running'){
      ambientDelay-=dt;cricketDelay-=dt
      if(ambientDelay<=0){
        audio.emit('wind',clamp(Math.abs(field.sample(.5,.4).x)*1.3)*(.5+state().r.audio.ambience))
        ambientDelay=1.64
      }
      if(cricketDelay<=0&&clock.sample().glow>.3){
        audio.emit('night',clock.sample().glow*(.35+state().r.audio.ambience))
        cricketDelay=frames%3?.38:1.25
      }
    }
    canvas.dataset.frames=String(++frames)
    canvas.dataset.audio=audio.state
  })
  let pointer=-1,prevX=0,prevY=0,lastDrag=0
  function handle(e:PointerEvent) {
    const {garden,tool,placing}=state()
    const box=canvas.getBoundingClientRect()
    const x=(e.clientX-box.left)/box.width*w,y=(e.clientY-box.top)/box.height*h
    const down=e.type==='pointerdown'
    if(down) {
      if(pointer!==-1||e.button!==0)return
      pointer=e.pointerId
      canvas.setPointerCapture(pointer)
      activate(e)
    }else if(e.pointerId!==pointer)return
    if(garden&&down){
      if(placing)safely(()=>addPlant(clamp(x/w),Math.max(.48,Math.min(.965,y/h))))
      else{
        const near=sprites.slice().reverse().find(({holder})=>{
          const scale=holder.scale.x
          return Math.abs(x-holder.x)<scale*325&&y<holder.y+12&&y>holder.y-scale*740
        })
        if(near)set({selected:near.index})
      }
    }
    if(tool==='wind'||garden){
      field.disturb(x/w,y/h,down?1.7:2.1)
      if(down)audio.emit('wind',1)
      return
    }
    if(!down&&(performance.now()-lastDrag<68||Math.hypot(prevX-x,prevY-y)<editorScale*29))return
    prevX=x;prevY=y;lastDrag=performance.now()
    const local=sprites[0].display.toLocal({x,y})
    if(local.x<0||local.y<0||local.x>800||local.y>800)return
    safely(()=>{
      addDrop(local.x/800,local.y/800,!down)
      if(down&&state().sound)void audio.unlock(e).then(()=>audio.emit('drip',.8)).catch(()=>set({sound:false}))
      else audio.emit('brush',.85)
    })
  }
  const up=()=>{pointer=-1}
  const keys=(e:KeyboardEvent)=>{
    if(state().menu||state().garden||e.target instanceof HTMLInputElement)return
    if(e.code==='Space'&&e.target===canvas) {e.preventDefault();safely(()=>addDrop(.52,.32,false))}
  }
  canvas.addEventListener('pointerdown',handle)
  canvas.addEventListener('pointermove',handle)
  canvas.addEventListener('lostpointercapture',up)
  canvas.addEventListener('keydown',keys)
  return {
    capture(){
      for(const s of sprites)s.plugin.finish()
      return engine.snapshot()
    },
    stopAuto(){safely(()=>edit({daynight:{...state().r.daynight,time:clock.time}},{auto:false}))},
    destroy(){
      unsubscribe()
      canvas.removeEventListener('pointerdown',handle)
      canvas.removeEventListener('pointermove',handle)
      canvas.removeEventListener('lostpointercapture',up)
      canvas.removeEventListener('keydown',keys)
      release();marks.destroy()
      padTexture.destroy(true);moon.texture.destroy(true);ground.texture.destroy(true);mist.texture.destroy(true)
      engine.destroy()
    }
  }
}
