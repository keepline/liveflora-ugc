import {Container,Sprite,Texture,TilingSprite} from 'pixi.js'
import {createEngine,DayNightClock,FlowField} from '@liveflora/core-engine'
import {recipeId,variant,type RecipeV1,type Stroke} from '@liveflora/core-recipe'
import {createRng} from '@liveflora/core-rng'
import {clearing} from './forest'
import {grain,light,sheet,star} from './ink'
import {makeSpecimen,Textures} from './plugin'
import {center} from './spirit'
import {topologyHash} from './species'
import type {Sounds} from './sound'

export type View={recipe:RecipeV1;scene:RecipeV1[]|null;auto:boolean;time:number}
type Specimen=ReturnType<typeof makeSpecimen>
export async function world(canvas:HTMLCanvasElement,sound:Sounds,onTime:(t:number)=>void){
  const engine=await createEngine(canvas,{quality:'medium',backend:location.search.includes('gpu=1')?'webgpu':'webgl'})
  const {app}=engine
  const day=new Sprite(),night=new Sprite(),cast=new Container(),dust=new Container()
  const paper=new TilingSprite({texture:Texture.from(grain(),true)})
  app.stage.addChild(day,night,cast,dust,paper)
  const clock=new DayNightClock(),wind=new FlowField(),cache=new Textures()
  let specimens:Specimen[]=[],previous:View|undefined,frame=0,elapsed=0,last=-1
  let W=0,H=0
  const speck=sheet(48,48)
  light(speck,24,24,24,'#FFF2A6D4')
  star(speck,24,24,12,'#FFFFFF')
  const point=Texture.from(speck.canvas,true),rng=createRng(941).fork('style')
  const stars=Array.from({length:37},()=>{
    const s=dust.addChild(new Sprite(point))
    s.anchor.set(.5)
    s.scale.set(rng.range(.32,1.06))
    return {s,x:rng.float(),y:rng.float(),a:rng.range(0,6.28)}
  })
  function layout(w:number,h:number,garden:boolean){
    const narrow=w<600
    const mobile=canvas.closest('.lf-mobile')&&!canvas.parentElement?.classList.contains('focus')
    specimens.forEach(({root,phase},i)=>{
      if(garden){
        const cols=narrow?4:5,rows=20/cols,row=Math.floor(i/cols),depth=row/(rows-1)
        const top=narrow?74:88, stride=(h-top-(narrow?75:90))/rows
        const unit=Math.min(w/cols/556,stride/507)
        const span=(w-16)/cols*(.86+.13*depth)
        root.scale.set(unit*(.81+.23*depth+.065*Math.cos(phase)))
        root.pivot.set(320,570)
        root.position.set(w/2+(i%cols-(cols-1)/2+.085*Math.sin(phase)+(row%2-.5)*.09)*span,
          top+stride*(row+.89+.067*Math.sin(phase)))
      }else{
        root.pivot.set(320,320)
        root.scale.set(Math.max(.1,Math.min(w/633,(h-(mobile?172:54))/632)))
        root.position.set(w*.5,h*.5+(mobile?-28:-5))
      }
    })
  }
  function resize(){
    const {width:w,height:h}=app.screen
    if(!previous||(W===w&&H===h))return
    W=w;H=h
    const garden=!!previous.scene
    for(const layer of [day,night]){
      if(layer.texture!==Texture.EMPTY)layer.texture.destroy(true)
      layer.texture=Texture.from(clearing(w,h,layer===night,garden),true)
    }
    paper.width=w;paper.height=h
    layout(w,h,garden)
  }
  const clear=()=>{
    specimens.forEach(s=>s.plugin.destroy?.());specimens=[];cache.destroy()
  }
  const tick=(dt:number)=>{
    if(!previous)return
    resize()
    elapsed+=dt
    const lighting=previous.auto?clock.advance(dt/50):clock.sample()
    if(last!==clock.time){
      night.alpha=lighting.glow
      for(const item of specimens)item.plugin.applyDayNight(clock.time)
      last=clock.time
      onTime(clock.time)
    }
    wind.step(dt)
    for(const {plugin} of specimens)plugin.physicsStep(dt,wind)
    for(const {s,x,y,a} of stars){
      s.x=W*x+Math.cos(a+elapsed*.38)*14
      s.y=H*y+Math.sin(a+elapsed*.58)*18
      s.alpha=(.52+.46*Math.sin(elapsed*1.8+a*8))*(.6+.4*lighting.glow)
    }
    sound.tick(lighting.glow)
    canvas.dataset.frames=String(++frame)
  }
  app.ticker.add(t=>tick(Math.min(.04,t.deltaMS*.001)))
  canvas.dataset.backend=engine.backend
  function sync(view:View){
    const r=view.recipe,old=previous?.recipe,scene=view.scene
    const signature=(v:RecipeV1)=>JSON.stringify([v.seed,v.topology,v.palette,v.style.rare])
    const reset=previous?.scene!==scene||!old||signature(old)!==signature(r)
    const modeChanged=!!previous?.scene!==!!scene
    if(!previous||previous.time!==view.time||(!view.auto&&previous.auto))clock.time=view.time
    previous=view
    wind.strength=r.physics.wind
    sound.configure(r)
    canvas.dataset.id=recipeId(r)
    canvas.dataset.hash=topologyHash(r)
    canvas.dataset.strokes=String(r.strokes.length)
    if(reset){
      clear()
      const seeds:number[]=[]
      for(let i=0;i<(scene?20:1);i++){
        const source=scene?scene[i%scene.length]:r
        const v=scene?variant(source,i):null
        if(v)seeds.push(v.variantSeed)
        const item=makeSpecimen(source,cache,scene?.45:1.65,v?.variantSeed)
        const f=item.plugin.generateTopology(source,createRng(source.seed).fork('topology'))
        cast.addChild(item.plugin.buildDisplayObject(f,source.style))
        source.strokes.forEach(s=>item.plugin.paintBrush(s))
        specimens.push(item)
      }
      canvas.dataset.instances=String(specimens.length)
      canvas.dataset.variants=String(new Set(seeds).size)
      if(modeChanged)W=0
      if(W)layout(W,H,!!scene)
    }else if(!scene)specimens[0].edit(r)
    last=-1
    tick(0)
  }
  function touch(x:number,y:number,color:number|null):Stroke|undefined{
    if(!previous||previous.scene)return
    const item=specimens[0],r=previous.recipe
    const point={x,y},local=item.body.toLocal(point)
    if(color===null){
      item.jump()
      sound.engine.emit('boing')
      return
    }
    const ground=item.stalk.toLocal(point)
    const hit=item.onBody(ground.x,ground.y,local)
    const pos=hit?{x:local.x+320,y:local.y+center}:ground
    if(pos.x<0||pos.y<0||pos.x>640||pos.y>640)throw new Error('请点在灵物或植株附近')
    sound.engine.emit('drop')
    setTimeout(()=>sound.engine.emit('pop',.67),106)
    return {x:pos.x/640,y:pos.y/640,color:color+3,pigment:.9,r:.108,t:2*r.strokes.length+Number(hit)}
  }
  return {sync,touch,snapshot:engine.snapshot,current:()=>clock.time,destroy(){
    clear()
    for(const sprite of [day,night,paper])if(sprite.texture!==Texture.EMPTY)sprite.texture.destroy(true)
    point.destroy(true);engine.destroy()
  }}
}
export type World=Awaited<ReturnType<typeof world>>
