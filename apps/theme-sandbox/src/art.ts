import {createRng,deriveSeed} from '@liveflora/core-rng'
import type {Rng} from '@liveflora/core-rng'
import type {RecipeV1} from '@liveflora/core-recipe'

type Pen=CanvasRenderingContext2D
export type Stem={x:number;y:number;radius:number;bend:number;tilt:number;phase:number;seed:number}
export type Cluster={stems:Stem[];palette:string[];seed:number}
export const ROOT={x:500,y:880}
export function generateTopology(r:RecipeV1,rng:Rng):Cluster {
  const spread=.74+.42*(r.topology.spread ?? .6)
  const points=[[278,255,26],[740,205,28],[400,154,21],[790,529,22],[185,490,32],
    [635,319,127],[338,452,118],[517,229,151],[611,558,103],[413,617,67],[762,408,57]]
  const count=8+Math.round((r.topology.density ?? .5)*3)
  const stems=points.slice(0,count).map(([x,y,radius])=>({
    x:Math.round(500+(x-500)*spread+rng.int(-27,27)),y:y+rng.int(-24,24),
    radius:Math.round(radius*rng.range(.9,1.07)),bend:rng.int(-132,132),
    tilt:rng.range(-.65,.65),phase:rng.float()*6.28,seed:rng.int(1,0xffffffff),
  }))
  return {stems,palette:r.palette,seed:r.seed}
}

function surface(w=1000,h=w,scale=1) {
  const c=document.createElement('canvas')
  c.width=Math.round(w*scale)
  c.height=Math.round(h*scale)
  const ctx=c.getContext('2d')!
  ctx.scale(scale,scale)
  ctx.lineCap='round'
  return ctx
}
function dot(ctx:Pen,x:number,y:number,r:number,color:string,alpha=1) {
  ctx.globalAlpha=alpha
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.fill()
  ctx.globalAlpha=1
}
function line(ctx:Pen,x:number,y:number,cx:number,cy:number,u:number,v:number,w:number,color:string,alpha=1) {
  ctx.globalAlpha=alpha
  ctx.strokeStyle=color
  ctx.lineWidth=w
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.quadraticCurveTo(cx,cy,u,v)
  ctx.stroke()
  ctx.globalAlpha=1
}

export function paper(seed:number,w:number,h:number) {
  const ctx=surface(w,h,Math.min(1.5,1700/Math.max(w,h)))
  const r=createRng(deriveSeed(seed,'paper'))
  const gradient=ctx.createRadialGradient(w*.46,h*.43,0,w*.5,h*.5,Math.max(w,h)*.74)
  gradient.addColorStop(0,'#fffdf2')
  gradient.addColorStop(1,'#eae9d9')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,w,h)
  const image=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height)
  for(let i=0;i<image.data.length;i+=4) {
    const n=r.int(-8,7)
    for(let j=0;j<3;j++) image.data[i+j]+=n
  }
  ctx.putImageData(image,0,0)
  const size=Math.min(w,Math.max(1,h-46))
  ctx.translate(w/2,h/2-14)
  ctx.scale(size/1000,size/1000)
  for(let i=0;i<12500;i++) {
    const x=r.range(-1100,1100),y=r.range(-780,780)
    line(ctx,x,y,x+1,y+1,x+r.range(1,8),y+r.range(-2,2),r.range(.3,1.2),'#937d54',r.range(.02,.11))
  }
  for(let i=0;i<420;i++){
    const a=r.range(0,6.28),d=r.range(210,485)
    dot(ctx,Math.cos(a)*d,Math.sin(a)*d*.82-28,r.range(.35,2.7),r.pick(['#b56731','#6e8759','#cf7444']),r.range(.08,.48))
  }
  for(let i=0;i<22;i++){
    const x=r.gaussian(0,66),y=r.gaussian(378,5)
    line(ctx,x-125,y,x,y+3,x+107,y-1,r.range(.5,2.6),'#506042',.07)
  }
  return ctx.canvas
}

function leaf(ctx:Pen,r:Rng,x:number,y:number,angle:number,len:number,width:number,color:string) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  const bow=r.range(-.16,.16)*len
  const g=ctx.createLinearGradient(0,0,0,-len)
  g.addColorStop(0,'#385849')
  g.addColorStop(.52,color)
  g.addColorStop(1,'#91a178')
  for(let layer=0;layer<3;layer++){
    ctx.fillStyle=g
    ctx.globalAlpha=r.range(.32,.64)
    ctx.beginPath()
    ctx.moveTo(0,0)
    for(let j=0;j<=36;j++){
      const f=j<=18?j/18:(36-j)/18
      const bulge=Math.sin(Math.PI*f)**.84
      ctx.lineTo(bow*f*f+(j<=18?1:-1)*width*bulge*r.range(.72,1.18),-len*f)
    }
    ctx.fill()
  }
  line(ctx,0,0,0,-len*.5,bow,-len,1.2,'#e3dcbc',.68)
  for(let j=1;j<=10;j++){
    const f=j/13
    for(const sign of [-1,1]) line(ctx,bow*f*f,-len*f,bow*f*f+width*.4*sign,-len*(f+.04),
      bow*(f+.12)**2+sign*width*.82*Math.sin((f+.12)*Math.PI),-len*(f+.12),.62,'#e6deb1',.42)
  }
  ctx.restore()
}

function petal(ctx:Pen,r:Rng,angle:number,len:number,half:number,base:string,tip:string) {
  ctx.save()
  ctx.rotate(angle)
  const bend=r.range(-.22,.22)*len
  const samples=40
  const lip=Array.from({length:samples+1},(_,i)=>{
    const u=i/samples, t=(u-.5)*2
    const y=-len*(1-.27*t*t+.038*Math.sin(18*u)+r.range(-.035,.035))
    return [bend+t*half,y]
  })
  const g=ctx.createLinearGradient(0,0,bend,-len)
  g.addColorStop(0,'#7a2626')
  g.addColorStop(.34,base)
  g.addColorStop(.79,tip)
  g.addColorStop(1,'#f9bf95')
  for(let pass=0;pass<3;pass++){
    ctx.scale(.994,.994)
    ctx.fillStyle=g
    ctx.globalAlpha=pass===0?.62:.28
    ctx.beginPath()
    ctx.moveTo(0,2)
    ctx.bezierCurveTo(-half*.44,-len*.28,bend-half*1.18,-len*.41,lip[0][0],lip[0][1])
    for(const [x,y] of lip) ctx.lineTo(x+r.range(-2,2),y+r.range(-2,2))
    ctx.bezierCurveTo(bend+half*1.2,-len*.4,half*.26,-len*.22,0,2)
    ctx.fill()
    ctx.strokeStyle=base
    ctx.lineWidth=.85
    ctx.stroke()
  }
  for(let j=0;j<85;j++){
    const [x,y]=r.pick(lip)
    const start=r.range(.02,.55)
    line(ctx,x*start,y*start,x*.59+bend*.24,y*.64,x,y,r.range(.32,1.85),
      r.pick(['#ffedc6','#923c2e','#fff2d9']),r.range(.045,.26))
  }
  for(let i=0;i<115;i++){
    const [x,y]=r.pick(lip), t=r.range(.28,.99)
    dot(ctx,x*t,y*t,r.range(.2,1.4),r.pick([base,'#fff4d1']),r.range(.06,.34))
  }
  ctx.restore()
}

function blossom(ctx:Pen,r:Rng,s:Stem,p:string[],scale:number) {
  ctx.save()
  ctx.translate(s.x,s.y)
  ctx.rotate(s.tilt)
  const radius=s.radius*scale
  if(s.radius<40) {
    ctx.scale(1,1.42)
    dot(ctx,0,0,radius,p[3],.85)
    dot(ctx,-radius*.18,-radius*.26,radius*.75,p[0],.84)
    for(const sign of [-1,1]) leaf(ctx,r,0,radius*.95,sign*.38,radius*1.72,radius*.45,p[3])
    ctx.restore()
    return
  }
  ctx.scale(1,r.range(.7,.96))
  const n=r.int(6,8)
  for(let i=0;i<n;i++)
    petal(ctx,r,i*6.283/n,radius*r.range(.8,1.06),radius*r.range(.38,.57),p[0],i%3?p[0]:p[1])
  for(let i=0;i<5;i++)
    petal(ctx,r,i*1.257+.54,radius*r.range(.5,.79),radius*.42,'#aa322c',i%2?p[1]:p[0])
  const d=radius*.16
  dot(ctx,0,0,d*1.24,'#572e27',.75)
  for(let i=0;i<110;i++){
    const a=r.range(0,6.283),len=d*r.range(.85,2.1)
    const x=Math.cos(a)*len,y=Math.sin(a)*len
    line(ctx,0,0,x*.8+2,y*.7,x,y,r.range(.5,1.5),'#47392a',.8)
    dot(ctx,x,y,r.range(.95,2.75),r.pick([p[2],'#ffda7b','#523928','#483527']),.94)
  }
  dot(ctx,0,0,d*.76,'#344c3b')
  for(let i=0;i<40;i++) dot(ctx,r.gaussian(0,d*.34),r.gaussian(0,d*.34),r.range(.6,1.5),'#e4bd6e',.84)
  ctx.restore()
}

// Generate each branch once. Animation then changes only the sprite transform.
export function branch(s:Stem,cluster:Cluster,style:RecipeV1['style']) {
  const ctx=surface(1000,1000,1.25)
  const r=createRng(s.seed), p=Array.from({length:6},(_,i)=>cluster.palette[i%cluster.palette.length])
  const x=ROOT.x+r.int(-10,10),y=ROOT.y+r.int(-6,6),cx=(x+s.x)/2+s.bend,cy=(y+s.y)/2
  const width=s.radius>40?4.6:3.2
  for(let j=0;j<6;j++) line(ctx,x+r.range(-2,2),y,cx+r.range(-3,3),cy,s.x,s.y,r.range(1,width),r.pick([p[4],p[3],'#5f7750']),.52)
  for(let i=0;i<5;i++){
    const f=r.range(.105,.69)
    const u=(1-f)**2*x+2*f*(1-f)*cx+f*f*s.x,v=y+(s.y-y)*f
    const sign=i%2===0?-1:1
    const len=r.range(74,172)
    const angle=sign*r.range(.37,1.37)
    leaf(ctx,r,u,v,angle,len,r.range(9,34),r.pick([p[3],p[4]]))
    if(i%3===0) {
      const tipX=u+Math.sin(angle)*len*1.32, tipY=v-Math.cos(angle)*len*1.32
      line(ctx,u,v,u+(tipX-u)*.7,v+(tipY-v)*.7,tipX,tipY,1.6,p[4])
      for(let j=3;j<10;j++){
        const g=j/10
        leaf(ctx,r,u+(tipX-u)*g,v+(tipY-v)*g,angle+(j%2?1:-1)*.48,len*(.57-.35*g),10,p[3])
      }
    }
  }
  blossom(ctx,r,s,p,.78+.39*(style.size ?? .5))
  return ctx.canvas
}
