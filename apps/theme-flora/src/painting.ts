import { createRng, type Rng } from '@liveflora/core-rng'
import { fbm } from '@liveflora/core-engine'
import type { RecipeV1 } from '@liveflora/core-recipe'
import type {Topology} from './recipe'

export const TAU=Math.PI*2
export type Ctx=CanvasRenderingContext2D
export function paper(w:number,h=w) {
  const c=document.createElement('canvas')
  c.width=Math.round(w)
  c.height=Math.round(h)
  return c.getContext('2d',{willReadFrequently:true})!
}
export function dot(c:Ctx,x:number,y:number,r:number,fill:string,ry=r) {
  c.beginPath()
  c.ellipse(x,y,r,ry,0,0,TAU)
  c.fillStyle=fill
  c.fill()
}
export function line(c:Ctx,color:string,width:number,...coords:number[]){
  c.beginPath()
  c.moveTo(coords[0],coords[1])
  if(coords.length===4)c.lineTo(coords[2],coords[3])
  else if(coords.length===6)c.quadraticCurveTo(coords[2],coords[3],coords[4],coords[5])
  else c.bezierCurveTo(coords[2],coords[3],coords[4],coords[5],coords[6],coords[7])
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
export const clamp=(v:number)=>Math.min(1,Math.max(0,v))
export function mix(a:string,b:string,f:number) {
  const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16)
  return '#'+[16,8,0].map(i=>Math.round(((x>>i)&255)*(1-clamp(f))+((y>>i)&255)*clamp(f)).toString(16).padStart(2,'0')).join('')
}

// Pigment pools in the hollows of the paper. Reuse one tile across all leaf and petal washes.
let fibres:Float32Array|undefined
function grain(){
  if(fibres)return fibres
  const rng=createRng(97).fork('style')
  fibres=Float32Array.from({length:256*256},(_,i)=>{
    const x=i%256,y=i>>8
    return (fbm(x/26,y/26,19,5)-.47)*1.2+(fbm(x/4,y/7,73,3)-.42)*.65+rng.range(-.21,.21)
  })
  return fibres
}
export function granulate(c:Ctx,strength:number,dry=0) {
  const {width:w,height:h}=c.canvas
  const image=c.getImageData(0,0,w,h),p=image.data, noise=grain()
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
    if(!p[i+3])continue
    const u=x&255,v=y&255
    const n=noise[(x&256?255-u:u)+((y&256?255-v:v)<<8)]
    const d=n*strength
    p[i]+=d; p[i+1]+=d; p[i+2]+=d
    if(n>.25)p[i+3]*=1-dry*(n-.25)
  }
  c.putImageData(image,0,0)
}

type Head=Topology['heads'][number]
type Leaf=Topology['leaves'][number]
export type Layer={ctx:Ctx,ox:number,oy:number,span:number,cx:number,cy:number}
function layer(cx:number,cy:number,span:number,scale:number):Layer{
  const ctx=paper(span*scale),ox=cx-span/2,oy=cy-span/2
  const s=ctx.canvas.width/span
  ctx.scale(s,s)
  ctx.translate(-ox,-oy)
  ctx.lineCap='round'
  return {ctx,ox,oy,span,cx,cy}
}

function branch(c:Ctx,rng:Rng,x:number,y:number,tx:number,ty:number,bend:number,w:number,lotus=false) {
  const a=x+(tx-x)*.15+bend,b=tx-bend*.8,h=y-ty
  for(let k=0;k<9;k++){
    const d=k===0?0:rng.range(-.44,.44)*w
    line(c,k===0?(lotus?'#68805a':'#4B5040'):rng.pick(['#C7B87371','#142C2A72','#EEE6BE50','#4C392F87']),
      k===0?w:rng.range(.35,w*.28),x+d,y,a+d,y-h*.42,b+d,ty+h*.22,tx+d*.35,ty)
  }
  if(!lotus)for(let j=0;j<10;j++){
    const t=rng.float(),u=1-t
    const px=u**3*x+3*u*u*t*a+3*u*t*t*b+t**3*tx
    dot(c,px,y-t*h,rng.range(.5,2.6),'#514731ad',1)
  }
}

function leaf(c:Ctx,l:Leaf,rng:Rng,r:RecipeV1,index:number) {
  const {width,curve,dx,dy}=l,len=Math.hypot(dx,dy)
  const round=r.topology.leaf>.5
  c.save()
  c.translate(l.x,l.y); c.rotate(Math.atan2(dy,dx))
  const base=mix(r.palette[3],rng.pick(['#91A043','#254D3D','#6A833F','#456654']),rng.range(.42,.84))
  const dark=mix(base,'#092C30',rng.range(.43,.76)),pale=mix(base,'#E0DA86',rng.range(.24,.67))
  const grad=c.createLinearGradient(0,-width,len*.55,width)
  grad.addColorStop(0,mix(dark,'#41664F',.2));grad.addColorStop(.48,base)
  grad.addColorStop(.54,mix(base,dark,.56));grad.addColorStop(1,index%3===0?pale:dark)
  const mid=(t:number)=>4*t*(1-t)*curve
  const spread=(t:number)=>width*Math.sin(Math.PI*t)**.86*(1.21-.51*t)
  const shape=new Path2D()
  if(round){
    c.scale(1,dx>0?1:-1)
    const a=len*.53,b=width*1.25
    c.translate(len*.54,0)
    for(let j=0;j<110;j++) {
      const theta=2.93-j/109*5.86
      const d=1+Math.cos(theta*11)*.047+rng.range(-.022,.022)
      shape.lineTo(Math.cos(theta)*a*d,Math.sin(theta)*b*d)
    }
    shape.lineTo(0,0);shape.closePath()
    c.fillStyle=grad;c.fill(shape);c.clip(shape)
    for(let i=0;i<35;i++) {
      const t=i*TAU/35
      line(c,'#E8DC9B83',i%2?.55:1.4,0,0,Math.cos(t)*a*.63,Math.sin(t+.14)*b*.54,Math.cos(t)*a*1.15,Math.sin(t)*b*1.15)
    }
    dot(c,0,0,4,'#C6C971')
  }else{
    // Serrated silhouette and two families of secondary veins follow the curved midrib.
    shape.moveTo(0,0)
    for(const side of [1,-1])for(let j=1;j<=54;j++){
      const t=side===1?j/54:1-j/54
      const serration=j%2?rng.range(.95,.996):rng.range(1,1.045)
      shape.lineTo(len*t,mid(t)+side*spread(t)*serration*(side===1?1:.83))
    }
    shape.closePath()
    c.fillStyle=grad;c.fill(shape)
    c.strokeStyle=dark+'b4';c.lineWidth=.65+r.style.width*1.35;c.stroke(shape)
    c.clip(shape)
    for(const side of [-1,1]){
      for(let j=0;j<12;j++){
        const t=j/14+rng.range(0,.026),u=Math.min(1,t+.16)
        const x=len*t,y=mid(t),ex=len*u,ey=mid(u)+side*spread(u)
        const cy=mid(t+.07)+(ey-mid(u))*.58
        line(c,'#142E2D45',2.4,x,y,x+len*.04,cy,ex,ey)
        line(c,'#FFEFB594',rng.range(.5,1.2),x,y,x+len*.04,cy-1,ex,ey-1)
        for(let i=0;i<4;i++){
          const f=i/6+.19
          line(c,'#E3E9BB51',.55,x+(ex-x)*f,y+(ey-y)*f,x+(ex-x)*f+11,y+(ey-y)*f+side*16)
        }
      }
      for(let j=0;j<80;j++){
        const t=rng.float(),s=rng.float()
        const xx=t*len,yy=mid(t)+side*s*spread(t)
        line(c,rng.pick(['#F4E5A627','#102C2838','#EEEABF1E']),rng.range(.35,2.3),xx,yy,xx+12,yy+side*14,xx+28,yy+side*18)
      }
    }
    line(c,'#19362E94',4,0,2,len/2,curve*2+2,len,2)
    line(c,'#D2D58D',1.9,0,0,len/2,curve*2,len,0)
    for(let i=0;i<36;i++){
      const t=rng.float()
      dot(c,t*len,mid(t)+rng.range(-width,width),rng.range(.35,1.9),rng.pick(['#EEE5AF70','#192E2790']))
    }
  }
  c.restore()
}

export function foliage(t:Topology,r:RecipeV1,scale:number){
  const out=layer(400,400,800,scale),c=out.ctx
  const rng=createRng(r.seed).fork('style').fork('leaves')
  const root=350-t.bend, main=t.heads[0],bend=131+t.bend
  // Evaluate the same cubic as the main stem, so each petiole starts on it.
  function junction(y:number){
    const v=(774-y)/(774-main.y),u=1-v
    return {x:root*u**3+3*u*u*v*(root+.15*(main.x-root)+bend)+3*u*v*v*(main.x-.8*bend)+main.x*v**3,
      y:774-(774-main.y)*(1.26*u*u*v+2.34*u*v*v+v**3)}
  }
  branch(c,rng,root,774,main.x,main.y,bend,9+r.style.width*5,t.lotus)
  for(const [i,h] of t.heads.slice(1).entries()) {
    const joint=t.lotus?{x:root+20*(i+1),y:774}:junction(635-i*48)
    branch(c,rng,joint.x,joint.y,h.x,h.y,i?-31:32,4+r.style.width*6,t.lotus)
  }
  for(const [i,l] of t.leaves.entries()){
    const joint=t.lotus?{x:root+9*i,y:774}:junction(Math.min(759,l.y+48))
    const shape={...l,dx:l.dx*(1.06-i*.028),dy:l.dy+(l.flip?28:-22),curve:l.curve*.68}
    const tx=t.lotus?l.x+shape.dx*.54:l.x, ty=t.lotus?l.y+shape.dy*.54:l.y
    branch(c,rng,joint.x,joint.y,tx,ty,l.curve*.22,4,t.lotus)
    leaf(c,shape,rng,r,i)
  }
  granulate(c,68,(1-r.style.wet)*.85)
  return out
}

function petal(c:Ctx,rng:Rng,size:number,color:string,r:RecipeV1,lotus=false) {
  const {width,wet,ink}=r.style
  const h=size*rng.range(.86,1.12),w=h*(lotus?.27:.51)*(.83+width*.35)*rng.range(.85,1.14)
  const tip=rng.range(-.36,.36)*w
  const path=new Path2D()
  path.moveTo(0,0)
  path.bezierCurveTo(-w*.48,-h*.18,-w*1.37,-h*.61,-w*.69,-h*.86)
  if(lotus)path.quadraticCurveTo(-w*.37,-h*.96,tip,-h*1.17)
  else path.bezierCurveTo(-w*.42,-h*1.02,tip-w*.2,-h*.91,tip,-h)
  path.bezierCurveTo(w*.48,-h*.98,w*1.24,-h*.71,w*.76,-h*.36)
  path.quadraticCurveTo(w*.4,-h*.13,0,0)
  const light=mix(color,'#FFFCED',rng.range(.16,.75))
  const deep=mix(color,lotus?'#B42D49':'#213C72',rng.range(.08,.39))
  const g=c.createLinearGradient(-w*.24,0,w*.21,-h)
  g.addColorStop(0,lotus?'#EEE4B4':mix(deep,'#203451',.22))
  g.addColorStop(.12,lotus?'#FFFBDF':deep)
  g.addColorStop(.44,lotus?light:mix(color,light,.15))
  g.addColorStop(.84,lotus?color:light)
  g.addColorStop(1,lotus?deep:mix(light,color,.39))
  c.fillStyle=g;c.fill(path)
  c.save();c.clip(path)
  const side=rng.pick([-1,1])
  c.fillStyle='#FFFEEC2C'
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(w*.15,-h*.56,tip,-h)
  c.lineTo(w*side*1.5,-h);c.lineTo(w*side*1.5,0);c.fill()
  for(let j=0;j<(lotus?38:12);j++){
    const a=rng.range(-.97,.97),u=rng.range(.15,.66),v=rng.range(.75,1.03)
    const pale=j%3!==1
    c.globalAlpha=rng.range(.09,.39)*(pale?1.25-wet*.45:.84)
    line(c,pale?'#FFFFED':deep,rng.range(.25,1.05)*(.7+width),a*w*.27*u,-h*u*.62,a*w*.4,-h*.47,a*w*1.09,-h*.64,w*a*.91+tip,-h*v)
  }
  c.globalAlpha=.18+ink*.17
  c.lineWidth=1+wet*2;c.strokeStyle=deep;c.stroke(path)
  c.restore()
  c.lineWidth=.36+width*.88;c.strokeStyle=deep+'A0';c.stroke(path)
  line(c,'#FFFFF09A',.65,0,-1,w*.09,-h*.44,tip,-h*.91)
}

function hydrangea(c:Ctx,h:Head,r:RecipeV1,rng:Rng,tint:string) {
  const count=h.florets.length
  for(let j=count-1;j>=0;j--){
    const f=h.florets[j],phi=f.angle*Math.PI/1800
    const d=Math.sqrt((j+.25)/count)*f.spacing/100
    const dx=Math.cos(phi)*d,dy=Math.sin(phi)*d
    const len=h.r*1.43/Math.sqrt(count)*f.size/100
    const hue=mix(tint,r.palette[4],clamp(.24+dx*.41+rng.range(-.29,.22)))
    const temperature=mix(hue,'#58B7AE',clamp(-dx*.42-dy*.2+rng.range(-.1,.17)))
    const color=mix(temperature,dy>.22?'#163664':'#FAF9FF',dy>.22?rng.range(.06,.41):rng.range(.0,.31))
    c.save();c.translate(dx*h.r*.95,dy*h.r*h.aspect*.0092)
    c.rotate(phi);c.scale(1-.31*d*d,1)
    c.rotate(f.turn*TAU/360-phi)
    for(let k=0;k<f.petals;k++) {
      c.rotate(TAU/f.petals+rng.range(-.12,.12))
      petal(c,rng,len,mix(color,'#FFFEFB',rng.range(0,.16)),r)
    }
    const bud=len*.128
    dot(c,0,0,bud*1.18,'#395260')
    for(let i=0;i<6;i++){
      const a=TAU*i/6
      const x=bud*Math.cos(a)*.88,y=bud*Math.sin(a)*.88
      line(c,'#F3E2AD',.72,0,0,x,y)
      dot(c,x,y,bud*.32,i%2?'#FFF8CE':'#EBB35B')
    }
    dot(c,0,0,bud*.58,'#FAE7A3')
    dot(c,-bud*.2,-bud*.21,bud*.28,'#FFFFF4')
    c.restore()
  }
}

function lotusFlower(c:Ctx,h:Head,r:RecipeV1,rng:Rng,tint:string){
  const n=h.florets.length
  c.translate(0,h.r*.37)
  c.rotate(-.14)
  for(let j=0;j<n;j++){
    if(j===Math.floor(n*.66)) {
      for(let i=0;i<60;i++){
        const x=rng.range(-.32,.32)*h.r,y=rng.range(-.43,-.27)*h.r
        line(c,'#DD962C',1.8,0,0,x,y)
        dot(c,x,y,2.6,'#F2C049')
      }
    }
    const f=h.florets[j]
    c.save()
    const front=j>=Math.floor(n*.66)
    const a=((j%2?1:-1)*(j%7)/6)*(n<10?.72:1.22)+f.tilt*.004
    c.rotate(front?a*1.15:a)
    c.scale(1.16,front?.29:1)
    petal(c,rng,h.r*(.87+f.size*.0014),mix(tint,'#FFF9E9',rng.range(.06,.63)),r,true)
    c.restore()
  }
}
export function flower(h:Head,r:RecipeV1,scale:number,index:number) {
  const lotus=r.species==='lotus'
  const out=layer(h.x,h.y,Math.ceil(h.r*(lotus?3.3:3)),scale)
  const c=out.ctx,rng=createRng(r.seed).fork('style').fork('head'+index)
  const tint=mix(r.palette[0],r.palette[1],r.style.tint)
  c.save();c.translate(h.x,h.y)
  const base=mix(tint,'#FFFEF5',.48*(1-r.style.ink))
  if(lotus)lotusFlower(c,h,r,rng,base)
  else hydrangea(c,h,r,rng,base)
  c.restore()
  granulate(c,53,(1-r.style.wet)*.95)
  return out
}
