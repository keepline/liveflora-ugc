import {Container,Sprite,Texture} from 'pixi.js'
import {DayNightClock,Spring,type FlowField,type ThemePlugin} from '@liveflora/core-engine'
import {createRng} from '@liveflora/core-rng'
import type {RecipeV1} from '@liveflora/core-recipe'
import {generate,rules,type Form} from './species'
import {plant,mound,lumens} from './botany'
import {center,jelly,face,pigment} from './spirit'
import {light,sheet} from './ink'
import {audioMap} from './sound'

export class Textures {
  cache=new Map<string,Texture>()
  get(key:string,draw:()=>HTMLCanvasElement){
    let t=this.cache.get(key)
    if(!t){
      t=Texture.from(draw(),true)
      this.cache.set(key,t)
    }
    return t
  }
  release(key:string){
    this.cache.get(key)?.destroy(true)
    this.cache.delete(key)
  }
  destroy(){this.cache.forEach(t=>t.destroy(true));this.cache.clear()}
}
export function makeSpecimen(r:RecipeV1,cache:Textures,q:number,variantSeed?:number){
  const root=new Container(),stalk=new Container(),body=new Container()
  const clock=new DayNightClock(),squish=new Spring(0,194,10)
  const variation=variantSeed===undefined?null:createRng(variantSeed)
  const phase=variation?.range(0,6.28)??0
  const size=variation?.range(.85,1.08)??1
  const lean=variation?.range(-.11,.11)??0
  const shade=variation?.pick([0xffdfbf,0xcffff7,0xf6d7ff,0xffffe5])??0xffffff
  const flip=variation?.pick([-1,1])??1
  const key=JSON.stringify([r.seed,r.topology,r.palette,r.style])
  let time=phase,glow=0,height=0,velocity=0,tap=0
  let closed:Sprite,open:Sprite,shine:Sprite,aura:Sprite,base:Sprite,back:Sprite,front:Sprite,skin:Sprite
  const stains:{s:Sprite;life:number;radius:number}[]=[]
  const put=(host:Container,id:string,draw:()=>HTMLCanvasElement,w:number,h=w)=>{
    const s=new Sprite(cache.get(id,draw))
    s.width=w;s.height=h
    return host.addChild(s)
  }
  const plugin:ThemePlugin<Form>={
    id:'potion',species:['budling'],generateTopology:generate,audioMap,hybridRules:rules,
    buildDisplayObject(f){
      base=put(root,'earth',()=>mound(q),640)
      root.addChild(stalk)
      stalk.scale.x=flip
      stalk.pivot.set(320,543);stalk.position.set(320,543)
      back=put(stalk,key+'back',()=>plant(r,f.plant,false,q),640)
      shine=put(stalk,key+'light',()=>lumens(f.plant,q),640)
      stalk.addChild(body)
      body.position.set(320,center)
      body.tint=shade
      aura=put(body,'halo',()=>{
        const c=sheet(400,400,q)
        light(c,200,200,200,'#FFFFA6FA')
        light(c,200,200,173,'#88FFD5FF')
        return c.canvas
      },400)
      aura.anchor.set(.5)
      skin=put(body,key+'jelly',()=>jelly(r,f.spirit,q),360)
      skin.anchor.set(.5)
      closed=put(body,key+'closed',()=>face(f.spirit,false,q),200,120)
      open=put(body,key+'open',()=>face(f.spirit,true,q),200,120)
      closed.anchor.set(.5);open.anchor.set(.5)
      front=put(stalk,key+'front',()=>plant(r,f.plant,true,q),640)
      return root
    },
    paintBrush(stroke){
      // Store the layer bit in the ordinal tick. Positions use the unposed
      // 640-square canvas so paint follows breath and flight after import.
      const attached=!!(stroke.t%2)
      const s=put(attached?body:stalk,['ink',stroke.t,stroke.color,stroke.pigment].join('/'),()=>pigment(r,stroke,q),150)
      s.anchor.set(.5)
      s.position.set(stroke.x*640-(attached?320:0),stroke.y*640-(attached?center:0))
      if(attached)body.setChildIndex(s,body.getChildIndex(closed))
      stains.push({s,life:1,radius:stroke.r*640/75})
    },
    applyDayNight(t){
      clock.time=t;glow=clock.sample().glow
      shine.alpha=glow
      aura.alpha=glow*.91
      front.tint=back.tint=base.tint=(Math.round((shade>>16)*(1-.42*glow))<<16)+
        (Math.round(((shade>>8)&255)*(1-.3*glow))<<8)+(shade&255)
    },
    physicsStep(dt,field:FlowField){
      time+=dt
      tap=Math.max(0,tap-dt)
      stalk.rotation=lean+(.021*Math.sin(time*1.42)+.009*Math.sin(time*2.8))*field.strength*2
      if(velocity||height){
        velocity-=1240*dt
        height+=velocity*dt
        if(height<=0){
          height=0
          squish.velocity=-Math.min(4,-velocity*.013)
          velocity=velocity< -94?-velocity*(.16+r.physics.bounce*.41):0
        }
      }
      const deformation=squish.step(0,dt)+.026*Math.sin(time*2.8)+Math.min(.12,Math.abs(velocity)*.00025)
      body.scale.set(size*(1-deformation*.72),size*(1+deformation))
      body.y=center+5*(1-size)-deformation*69-height-glow*(27+r.daynight.lift*50+10*Math.sin(time*2.1))
      body.x=320+glow*Math.sin(time*1.7)*13
      body.rotation=-stalk.rotation*.5+Math.sin(time*2)*.024
      open.visible=(glow>.24||tap>0)&&time%4.9>.15
      closed.visible=!open.visible
      for(const item of stains){
        item.life=Math.min(1,item.life+dt*1.48)
        const spread=1-(1-item.life)**3
        item.s.width=item.s.height=150*item.radius*(.14+.86*spread)
      }
    },
    destroy(){root.destroy({children:true})},
  }
  function jump(){
    velocity=(280+r.physics.bounce*184)*(1-glow*.45)
    squish.velocity=-3.7
    tap=1.9
  }
  return {plugin,root,body,stalk,phase,jump,
    // Test the actual front petals before attaching a drop to the moving body.
    onBody(x:number,y:number,local:{x:number;y:number}){
      const opaque=(sprite:Sprite,u:number,v:number)=>{
        const c=sprite.texture.source.resource as HTMLCanvasElement
        return c.getContext('2d')!.getImageData(Math.floor(u*q),Math.floor(v*q),1,1).data[3]>40
      }
      return !opaque(front,x,y)&&opaque(skin,local.x+180,local.y+180)
    },
    // Only the single editor calls this. Scene instances share immutable textures.
    edit(next:RecipeV1){
      if(next.style.material!==r.style.material){
        cache.release(key+'jelly')
        skin.texture=cache.get(key+'jelly',()=>jelly(next,generate(next).spirit,q))
      }
      if(JSON.stringify(r.strokes)!==JSON.stringify(next.strokes)){
        const fresh=next.strokes.length===r.strokes.length+1
        for(const item of stains)item.s.destroy()
        stains.length=0
        next.strokes.forEach(s=>plugin.paintBrush(s))
        if(fresh){
          stains.at(-1)!.life=0
          if(next.strokes.at(-1)!.t%2)jump()
        }
      }
      r=next
    },
  }
}
