import { Container, Mesh, MeshPlane, Texture } from 'pixi.js'
import { Spring } from '@liveflora/core-engine'
import type { FlowField, ThemePlugin } from '@liveflora/core-engine'
import type { Stroke } from '@liveflora/core-recipe'
import { createRng } from '@liveflora/core-rng'
import { grow, hybridRules } from './genes'
import type { Anatomy, Work } from './genes'
import { bloomMap, dye, illustrate } from './illustrate'
import { sounds } from './sound'

export class Skin {
  base:HTMLCanvasElement
  color:Texture
  bloom:Texture
  constructor(r:Work,body:Anatomy,large:boolean) {
    this.base=illustrate(r,body,large?1280:512)
    const painted=r.strokes.length?dye(this.base,r,r.strokes):this.base
    this.color=Texture.from(painted,true)
    this.bloom=Texture.from(bloomMap(painted,r.style.bloom),true)
  }
  destroy(){this.color.destroy(true);this.bloom.destroy(true)}
}

const cols=13, rows=33
const {sin,cos,PI}=Math
export class Creature implements ThemePlugin<Anatomy> {
  readonly id='coral'
  readonly species=['jelly','branch','anemone','seagrass']
  readonly audioMap=sounds
  readonly hybridRules=hybridRules
  readonly generateTopology=grow
  readonly root=new Container()
  private mesh!:MeshPlane
  private bloom!:Mesh
  private strokeList:Stroke[]=[]
  private fresh=1
  private previous=0
  private phase:number
  private heading:number
  private speed:number
  private flex=new Spring(0,34,8)
  private lag=new Spring(0,18,5)
  private lift=new Spring(0,19,5)
  private time=0
  private pulse=0
  private fieldX=.5
  private fieldY=.5
  private owned?:Texture
  constructor(public work:Work,public skin:Skin,seed?:number){
    const rng=createRng(seed??work.seed).fork('variant')
    this.phase=seed===undefined?0:rng.float()*PI*2
    this.heading=seed===undefined?(work.species==='jelly'?.13:0):rng.range(-.38,.38)
    if(work.species==='anemone'||work.species==='seagrass')this.heading*=.24
    this.speed=rng.range(1.44,2.22)
    this.strokeList=work.strokes.slice()
    if(seed!==undefined){
      this.root.tint=rng.pick([0xf5eaff,0xc4ffff,0xffdfec,0xd4eaff,0xefffff])
    }
  }
  buildDisplayObject(_body:Anatomy,style:Work['style']){
    const mesh=this.mesh=new MeshPlane({texture:this.skin.color,verticesX:cols,verticesY:rows})
    mesh.autoResize=false
    mesh.geometry.batchMode='batch'
    this.bloom=new Mesh({texture:this.skin.bloom,geometry:mesh.geometry})
    this.bloom.blendMode='add'
    this.root.addChild(this.bloom,mesh)
    this.root.pivot.set(500,this.work.species==='jelly'?465:500)
    mesh.alpha=1-style.transparency*.74
    return this.root
  }
  setLayout(x:number,y:number,size:number,width:number,height:number){
    this.root.position.set(x,y);this.root.scale.set(size/1000)
    this.fieldX=x/width;this.fieldY=y/height
  }
  paintBrush(s:Stroke){
    this.strokeList.push(s);this.fresh=0;this.previous=-1
  }
  private recolor(){
    const progress=Math.floor(this.fresh*9)
    if(progress===this.previous)return
    this.previous=progress
    const color=Texture.from(dye(this.skin.base,this.work,this.strokeList,this.fresh),true)
    this.mesh.texture=color
    this.owned?.destroy(true);this.owned=color
    if(this.fresh===1)this.updateBloom()
  }
  updateBloom(){
    const tex=Texture.from(bloomMap(this.mesh.texture.source.resource,this.work.style.bloom),true)
    this.bloom.texture=tex
    this.skin.bloom.destroy(true);this.skin.bloom=tex
  }
  applyDayNight(t:number){
    const night=(1+cos(2*PI*t))*.5
    const style=this.work.style
    this.bloom.alpha=Math.min(1,(.16+.64*night)*style.intensity*(.2+style.bloom))
    this.mesh.alpha=(1-style.transparency*.76)*(.89+.09*night)
  }
  physicsStep(dt:number,field:FlowField){
    if(this.fresh<1){
      this.fresh=Math.min(1,this.fresh+dt*1.24)
      this.recolor()
    }
    const {species}=this.work,jelly=species==='jelly'
    const flow=field.sample(this.fieldX,this.fieldY),elastic=.35+this.work.physics.spring*1.32
    const t=this.time+=dt, angle=t*this.speed+this.phase
    this.pulse=Math.max(0,sin(angle))**2
    const impulse=this.lift.step(-this.pulse*39+flow.y*13,dt)
    const sway=this.flex.step(Math.tanh(flow.x)*elastic,dt),tail=this.lag.step(sway,dt)
    this.root.rotation=this.heading+.029*sway+(jelly?.063*sin(angle*.39):0)
    const buffer=this.mesh.geometry.getAttribute('aPosition').buffer
    for(let row=0;row<rows;row++){
      const y=row/(rows-1),trail=Math.max(0,(y-.34)/.66)
      const pull=Math.max(0,1-y/.86)
      const bell=1-Math.min(1,trail*6)
      for(let col=0;col<cols;col++){
        const i=2*(row*cols+col),x=col/(cols-1),dx=x-.5
        if(jelly){
          const wave=sin(angle*1.26-trail*6+x*5)*elastic
          buffer.data[i]=1000*x+bell*dx*84*(.28-this.pulse)+trail*(tail*65+wave*36)+sway*14
          buffer.data[i+1]=1000*y+impulse*(1-.78*trail)+sin(angle-trail*5)*trail*17+bell*(y-.34)*this.pulse*67
        }else if(species==='seagrass'){
          const tip=Math.max(0,1-y/.886)
          buffer.data[i]=1000*x+tip*tip*(tail*115+sin(angle-y*6+x*8)*44*elastic)
          buffer.data[i+1]=1000*y+tip*(cos(angle+x*9)*13+flow.y*12)
        }else if(species==='anemone'){
          const rim=Math.min(1,Math.hypot(dx*2.8,(y-.47)*3.7))*Math.min(1,pull*3.6)
          const wave=sin(angle+x*12-y*7)
          buffer.data[i]=1000*x+pull*sway*41+rim*(tail*16+wave*18*elastic)
          buffer.data[i+1]=1000*y+rim*(cos(angle+x*9+y*11)*13*elastic+flow.y*11)+pull*impulse*.32
        }else{
          buffer.data[i]=1000*x+pull*pull*(sway*33+sin(t*1.81+x*8+this.phase)*17*elastic)
          buffer.data[i+1]=1000*y+pull*(sin(t+x*10+this.phase)*7+flow.y*6)
        }
      }
    }
    buffer.update()
    return jelly && this.pulse>.91
  }
  // Invert each animated mesh cell, then snap a near miss to the nearest pigment-bearing pixel.
  localPoint(x:number,y:number){
    const pt=this.root.toLocal({x,y}),positions=this.mesh.geometry.positions
    let u=pt.x/1000,v=pt.y/1000
    for(let i=0;i<5;i++){
      const cx=Math.min(cols-1,Math.max(0,u*(cols-1))),cy=Math.min(rows-1,Math.max(0,v*(rows-1)))
      const l=Math.min(cols-2,Math.floor(cx)),k=Math.min(rows-2,Math.floor(cy))
      const start=2*(k*cols+l)
      const mix=(idx:number)=>positions[idx]*(1-cx+l)+positions[idx+2]*(cx-l)
      const sample=(idx:number)=>mix(idx)*(1-cy+k)+mix(idx+2*cols)*(cy-k)
      u+=(pt.x-sample(start))/1000;v+=(pt.y-sample(start+1))/1000
    }
    const size=this.skin.base.width,ctx=this.skin.base.getContext('2d')!
    if(u<-.1||v<-.1||u>1.1||v>1.1)return null
    const radius=Math.round(.1*size),n=2*radius+1
    const data=ctx.getImageData(Math.round(u*size)-radius,Math.round(v*size)-radius,n,n).data
    let best=radius**2,nearest=null
    for(let dy=-radius;dy<=radius;dy+=2)for(let dx=-radius;dx<=radius;dx+=2){
      const dist=dx*dx+dy*dy
      if(dist<best&&data[((dy+radius)*n+dx+radius)*4+3]>43){
        best=dist;nearest={x:u+dx/size,y:v+dy/size}
      }
    }
    return nearest
  }
  destroy(){
    this.mesh.geometry.destroy()
    this.root.destroy({children:true})
    this.owned?.destroy(true)
  }
}
