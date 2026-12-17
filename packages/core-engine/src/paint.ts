import { Filter, GlProgram, GpuProgram, Graphics, RenderTexture, Sprite, UniformGroup } from 'pixi.js'
import {createRng} from '@liveflora/core-rng'
import type { Renderer } from 'pixi.js'
import type { Stroke } from '@liveflora/core-recipe'
import { filterVertex,filterGLSL,filterWGSL } from './shaders'
import type { Pass } from './shaders'
import { QUALITY } from './motion'
import type { Lighting,Quality } from './motion'

export function createFilter(pass:Pass) {
  const source=filterWGSL(pass)
  const paintUniforms=new UniformGroup({uLight:{value:new Float32Array([1,1,1,0]),type:'vec4<f32>'}})
  const filter=new Filter({
    glProgram:GlProgram.from({name:'liveflora-'+pass,preferredFragmentPrecision:'highp',vertex:filterVertex,fragment:filterGLSL(pass)}),
    gpuProgram:GpuProgram.from({vertex:{source,entryPoint:'mainVertex'},fragment:{source,entryPoint:'mainFragment'}}),
    resources:{paintUniforms},
  })
  return Object.assign(filter,{setLighting(light:Lighting){
    paintUniforms.uniforms.uLight.set([...light.ambient,light.glow])
    paintUniforms.update()
  }})
}

export class PigmentLayer {
  readonly sprite:Sprite
  readonly texture:RenderTexture
  private stamp=new Graphics()
  private raw:Sprite
  private baked:RenderTexture
  private passes:Filter[]
  private renderer:Renderer
  constructor(renderer:Renderer,quality:Quality='medium') {
    this.renderer=renderer
    const {paint:size,diffusion}=QUALITY[quality]
    this.texture=RenderTexture.create({width:size,height:size,resolution:1})
    this.raw=new Sprite(this.texture)
    this.baked=RenderTexture.create({width:size,height:size,resolution:1})
    this.sprite=new Sprite(this.baked)
    this.passes=[...Array.from({length:diffusion},()=>createFilter('diffusion')),
      createFilter('bleed'),createFilter('paper'),createFilter('edge')]
    this.raw.filters=this.passes
    this.clear()
  }
  private bake(){
    this.renderer.render({container:this.raw,target:this.baked,clear:true,clearColor:[0,0,0,0]})
  }
  clear(){
    this.stamp.clear()
    this.renderer.render({container:this.stamp,target:this.texture,clear:true,clearColor:[0,0,0,0]})
    this.bake()
  }
  deposit(s:Stroke,palette:readonly string[]){
    const size=this.texture.width
    this.stamp.clear()
    const rng=createRng(s.t ^ Math.round(s.x*1023) ^ (Math.round(s.y*1023)<<10))
    const aspect=this.sprite.width/Math.max(1,this.sprite.height)
    const rx=Math.max(.5,s.r*size/Math.max(1,aspect))
    const ry=Math.max(.5,s.r*size*Math.min(1,aspect))
    for(let i=0;i<24;i++){
      const ring:number[]=[]
      const radius=rng.range(.33,1)
      for(let j=0;j<44;j++){
        const a=Math.PI*j/22, d=radius*rng.range(.85,1.14)
        ring.push(s.x*size+Math.cos(a)*rx*d,s.y*size+Math.sin(a)*ry*d)
      }
      this.stamp.poly(ring).fill({color:palette[s.color],alpha:s.pigment*.068})
    }
    for(let i=0;i<64;i++){
      const a=rng.range(0,Math.PI*2),d=rng.range(.28,1.29)
      this.stamp.circle(s.x*size+Math.cos(a)*rx*d,s.y*size+Math.sin(a)*ry*d,rng.range(.3,1.3))
        .fill({color:palette[s.color],alpha:s.pigment*rng.range(.12,.6)})
    }
    this.renderer.render({container:this.stamp,target:this.texture,clear:false})
    this.bake()
  }
  destroy(){
    this.raw.destroy()
    this.baked.destroy(true)
    this.sprite.destroy()
    this.texture.destroy(true)
    this.stamp.destroy()
    this.passes.forEach(p=>p.destroy())
  }
}
