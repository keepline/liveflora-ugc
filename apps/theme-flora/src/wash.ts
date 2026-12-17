import type { Stroke,RecipeV1 } from '@liveflora/core-recipe'
import { fbm } from '@liveflora/core-engine'
import { clamp,type Layer } from './painting'

// Work only on the affected rectangle. The wash uses the existing alpha silhouette,
// and follows paper fibres and the local density of vein ink inside that silhouette.
export function wash(layer:Layer,s:Stroke,r:RecipeV1) {
  const {ctx,ox,oy,span}=layer
  const size=ctx.canvas.width, scale=size/span
  const x=(s.x*800-ox)*scale,y=(s.y*800-oy)*scale
  const radius=Math.max(1,s.r*800*scale), pad=radius*1.39
  const left=Math.max(0,Math.floor(x-pad)),top=Math.max(0,Math.floor(y-pad))
  const w=Math.min(size,Math.ceil(x+pad))-left,h=Math.min(size,Math.ceil(y+pad))-top
  if(w<=0||h<=0)return
  const image=ctx.getImageData(left,top,w,h), data=image.data
  const base=new Uint8ClampedArray(data)
  const rgb=r.palette[s.color].slice(1).match(/../g)!.map(v=>parseInt(v,16))
  const distance=new Float32Array(w*h)
  const seed=s.t+r.seed, wet=r.style.wet
  // Coarse capillary field with per-pixel pigment and edge variation.
  const step=Math.max(1,Math.round(scale*2.5)), cols=Math.ceil(w/step)+1
  const cells=Float32Array.from({length:cols*(Math.ceil(h/step)+1)},(_,i)=>
    fbm((i%cols)*step/(16*scale),Math.floor(i/cols)*step/(14*scale),seed,4))
  for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i++) {
    const u=k/step,v=j/step,n=Math.floor(v)*cols+Math.floor(u)
    const a=u%1,b=v%1
    const grain=(cells[n]*(1-a)+cells[n+1]*a)*(1-b)+(cells[n+cols]*(1-a)+cells[n+cols+1]*a)*b
    const density=base[i*4+1]/255
    distance[i]=Math.hypot(left+k-x,top+j-y)/radius*(1+(.5-grain)*.51+(density-.5)*(.25-wet*.14))
  }
  return (progress:number)=>{
    const front=.05+.95*(1-(1-progress)**2.4)
    for(let i=0;i<w*h;i++){
      const j=i*4
      if(!base[j+3])continue
      const d=distance[i]/front
      const edge=clamp(1-Math.abs(d-.84)*10)
      const f=clamp((1-d)*3.75)*(1-d*.68)
      const light=clamp((base[j]+base[j+1]+base[j+2]-550)/180)
      const strength=clamp((f+.26*edge)*s.pigment*.96)*(1-light*.52)
      if(strength<=0)continue
      for(let k=0;k<3;k++){
        // Optical density addition for transparent colour, with a light scattering term.
        const transmitted=base[j+k]*(rgb[k]+20)/275
        const reflected=rgb[k]*(.62+.38*base[j+k]/255)
        data[j+k]=base[j+k]*(1-strength)+(.31*transmitted+.69*reflected)*strength*(1-.18*edge)
      }
    }
    ctx.putImageData(image,left,top)
  }
}
