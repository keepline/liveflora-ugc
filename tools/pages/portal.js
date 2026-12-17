import { fresh, topology } from '../../apps/theme-flora/src/recipe'
import { landscape } from '../../apps/theme-flora/src/landscape'
import { foliage, flower } from '../../apps/theme-flora/src/painting'
import { anatomy, createWork } from '../../apps/theme-coral/src/genes'
import { dot, halo, illustrate } from '../../apps/theme-coral/src/illustrate'
import { seabed } from '../../apps/theme-coral/src/seabed'
import { invent, generate } from '../../apps/theme-potion/src/species'
import { clearing } from '../../apps/theme-potion/src/forest'
import { plant, mound } from '../../apps/theme-potion/src/botany'
import { center, face, jelly } from '../../apps/theme-potion/src/spirit'

document.querySelector('#guide').onclick=()=>document.querySelector('dialog').showModal()

// Render the same specimens as the workshops, once, without a running Pixi application.
function flora(c){
  const r=fresh(),t=topology(r)
  c.drawImage(landscape(900,760,false),0,0)
  c.translate(50,-12)
  for(const {ctx,ox,oy,span} of [foliage(t,r,1),...t.heads.map((h,i)=>flower(h,r,1,i))])
    c.drawImage(ctx.canvas,ox,oy,span,span)
}
function coral(c){
  const r=createWork('jelly',24816)
  const water=c.createLinearGradient(0,0,170,760)
  water.addColorStop(0,'#13748A');water.addColorStop(.48,'#113558');water.addColorStop(1,'#061327')
  c.fillStyle=water;c.fillRect(0,0,900,760)
  halo(c,285,0,590,'#4AEFE7',.54)
  c.globalAlpha=.74;c.drawImage(seabed(false),0,0,900,760)
  for(let i=1;i<=175;i++){
    const x=(i*563.91)%900,y=(i*i*23.1)%760
    if(i%3===0)halo(c,x,y,6+i%22,'#6EF7FF',.3)
    dot(c,x,y,1+i%4,'#B4FEFF',.36)
  }
  c.globalAlpha=1;c.translate(450,390);c.rotate(.16)
  c.shadowColor='#42F5F5';c.shadowBlur=36
  c.drawImage(illustrate(r,anatomy(r),1000),-475,-435,950,950)
}
function potion(c){
  const r=invent(241923),f=generate(r),q=1.35
  c.drawImage(clearing(900,760,false,false),0,0)
  c.translate(450-320*q,380-320*q);c.scale(q,q)
  c.drawImage(mound(q),0,0,640,640)
  c.drawImage(plant(r,f.plant,false,q),0,0,640,640)
  c.drawImage(jelly(r,f.spirit,q),140,center-180,360,360)
  c.drawImage(face(f.spirit,true,q),220,center-60,200,120)
  c.drawImage(plant(r,f.plant,true,q),0,0,640,640)
}
for(const [theme,draw] of Object.entries({flora,coral,potion})){
  const canvas=document.querySelector('.'+theme+' canvas')
  draw(canvas.getContext('2d'))
  canvas.dataset.ready='true'
}
