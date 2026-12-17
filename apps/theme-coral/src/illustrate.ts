import { createRng } from '@liveflora/core-rng'
import type { Rng } from '@liveflora/core-rng'
import type { Work, Anatomy, Coral, Jelly } from './genes'
import type { Stroke } from '@liveflora/core-recipe'

type Pen=CanvasRenderingContext2D
type Point=[number,number]
const {sin,cos,PI,sqrt,abs,pow}=Math
const tau=PI*2
export function surface(width:number,height=width,readback=false) {
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  return canvas.getContext('2d',{willReadFrequently:readback})!
}
function path(c:Pen,points:Point[]){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
}
function trace(c:Pen,points:Point[],ink:string|CanvasGradient,alpha:number,width:number){
  path(c,points)
  c.strokeStyle=ink;c.globalAlpha=alpha;c.lineWidth=width;c.stroke()
}
export function dot(c:Pen,x:number,y:number,r:number,color:string,alpha:number){
  c.fillStyle=color;c.globalAlpha=alpha
  c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function gradient(g:CanvasGradient,colors:string[]){
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
  return g
}
export function halo(c:Pen,x:number,y:number,r:number,col:string,a:number){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(.25,col+'88');g.addColorStop(.59,col+'29');g.addColorStop(1,col+'00')
  c.fillStyle=g;c.globalAlpha=a;c.fillRect(x-r,y-r,r*2,r*2)
}
const points=(count:number,fn:(t:number)=>Point)=>Array.from({length:count+1},(_,i)=>fn(i/count))
const white='#EAFFFD'

function jellyfish(c:Pen,j:Jelly,p:string[],rng:Rng){
  const [a,b,d,e,,gold]=p
  const w=j.width,h=j.height,base=345
  c.save();c.translate(500,base)
  // Filaments extend from the rear lip. Independent waves prevent parallel ropes.
  j.threads.forEach(({at,length,phase,drift},i)=>{
    const ink=[a,b,d,e][i%4]
    const strand=points(128,t=>[
      w*at*(1-.13*t)+t*drift+sin(phase+10*t)*17*t+sin(t*6+at*2)*t*58+sin(t*13+phase)*t*t*29,
      -18+length*t+13*(1-at*at)
    ])
    const g=gradient(c.createLinearGradient(0,0,0,length),[b,ink+'F9',ink+'AE',ink+'58',ink+'06'])
    trace(c,strand,g,.14,6)
    trace(c,strand,g,.98,rng.range(.85,2.7))
    for(let k=0;k<15;k++){
      const id=rng.int(3,122),[x,y]=strand[id]
      dot(c,x,y,rng.range(.65,2.5),i%2?white:ink,.95-id/145)
      if(k%6===2)halo(c,x,y,11,ink,.43)
    }
  })
  // The folded oral arms are two ruffled edges stitched with translucent radial fibres.
  for(let i=0;i<j.arms;i++){
    const side=i/(j.arms-1)*2-1,phase=i*1.98,theta=rng.range(0,4)
    const len=rng.int(325,437)-abs(side)*36
    const ink=[d,a,e,b,d,e][i], border=[e,b,gold,a,e,b][i]
    const rail=(t:number,k:number):Point=>{
      const width=(18+19*pow(sin(PI*t),.72))*(1-.88*t*t)
      const curl=theta+t*(19+j.curl*17)+2*sin(6*t+phase)
      const ruffle=sin(t*134+phase+k)*.19+cos(t*97+phase)*.12
      const x=side*(58+t*89)+sin(phase+8*t)*(9+35*t)+22*sin(t*12+theta)+t*19
      return [x+k*width*(cos(curl)+ruffle),len*t-32+k*width*(sin(curl)*.55+ruffle)]
    }
    const left=points(260,t=>rail(t,-1)), right=points(260,t=>rail(t,1))
    for(let k=1;k<=260;k++){
      path(c,[left[k-1],left[k],right[k],right[k-1]])
      c.fillStyle=ink;c.globalAlpha=(.34+.21*sin(k*.112))*(1-.63*k/260);c.fill()
      trace(c,[left[k],right[k]],border,rng.range(.04,.26),.85)
    }
    for(const edge of [left,right]){
      trace(c,edge,ink,.2,9);trace(c,edge,border,.54,2.7);trace(c,edge,white,.57,.91)
      edge.forEach(([x,y],k)=>{
        if(k%4===1) dot(c,x,y,rng.range(.6,2.35),white,rng.range(.32,.97))
        if(k%31===2) halo(c,x,y,19,border,.27)
      })
    }
    for(let k=-3;k<=3;k++) trace(c,points(160,t=>rail(t,k/4)),ink,.46,1.3)
  }
  // Dome meridians converge above the luminous internal organs.
  const crest=(u:number)=>-h*Math.pow(Math.max(0,1-u*u),.59)-6*sin(u*4)
  const hem=(u:number)=>30*(1-u*u)+7*sin(u*4)+9*cos(Math.asin(u)*j.folds*2)
  const outline=points(220,t=>[w*(2*t-1),crest(2*t-1)])
  const lip=points(400,t=>[w*(2*t-1),hem(2*t-1)])
  const dome=[...outline,...lip.slice().reverse()]
  c.save();path(c,dome);c.clip()
  const wash=gradient(c.createLinearGradient(0,-h,0,48),[a+'D8',b+'7C',d+'60',b+'8F',d+'BE',e+'AC'])
  c.globalAlpha=1;c.fillStyle=wash;c.fill()
  halo(c,-w*.39,-h*.74,w*.75,a,.56)
  halo(c,w*.45,-h*.39,w*.73,d,.45)
  halo(c,0,0,w*.85,e,.52)
  for(let i=0;i<400;i++){
    const x=rng.range(-w,w),y=rng.range(-h,30)
    dot(c,x,y,rng.range(4,35),rng.pick([a,d,e,b,white]),rng.range(.007,.047))
  }
  const meridian=(u:number,t:number):Point=>{
    const v=t*PI/2
    return [w*(u*sin(v)-.095*cos(v)+.009*sin(v*8+u*5)*sin(v)),
      -h*pow(cos(v),1.15)+hem(u)*t*t+sin(3*v+u)*3]
  }
  for(let k=0;k<=j.folds;k++){
    const u=sin((k/j.folds-.5)*PI)
    const line=points(100,t=>meridian(u,t))
    trace(c,line,a,.1,22);trace(c,line,white,.24,4);trace(c,line,k%2?white:b,.79,1.42)
    for(let q=0;q<14;q++){
      const start=rng.range(.2,.9),sign=rng.pick([-1,1])
      trace(c,points(21,t=>meridian(Math.max(-1,Math.min(1,u+sign*t*t*.053)),start+t*.085)),white,.38,.72)
    }
  }
  for(let i=0;i<1400;i++){
    const u=rng.range(-.99,.99),t=rng.range(.04,.99)
    const [x,y]=meridian(u,t)
    const high=cos(Math.asin(u)*2*j.folds+4*t)>0
    dot(c,x,y,rng.range(.4,high?2.6:1.2),rng.pick([a,b,white,white]),rng.range(.12,.85))
  }
  for(let i=0;i<43;i++){
    const u=rng.range(-.97,.97),t=rng.range(.14,.86)
    const [x,y]=meridian(u,t),r=rng.range(2,7)
    halo(c,x,y,4*r,i%3?a:e,.7)
    dot(c,x,y,r,i%3?white:a,.72)
    if(j.pattern===2) dot(c,x,y,r*.62,b,.8)
  }
  for(let i=0;i<4+j.pattern;i++){
    const phase=tau*i/(4+j.pattern)+.3
    const ring=points(80,t=>{
      const radius=41*(1+cos(t*tau)) + 10
      const x=cos(phase)*radius+sin(phase)*28*sin(t*tau)
      return [x,-55+(sin(phase)*radius-cos(phase)*28*sin(t*tau))*.51]
    })
    trace(c,ring,e,.2,18);trace(c,ring,e,.7,6);trace(c,ring,white,.83,1.9)
  }
  c.restore()
  trace(c,outline,a,.25,12);trace(c,outline,a,.87,4);trace(c,outline,white,.95,1.94)
  for(let i=0;i<j.folds;i++){
    const edge=(t:number)=>sin(((i+t)/j.folds-.5)*PI)
    const ruffle=points(60,t=>[w*edge(t),hem(edge(t))+sin(t*PI)*(17+5*cos(t*34+i))])
    path(c,[...ruffle,...points(32,t=>[w*edge(1-t),hem(edge(1-t))-4])])
    c.fillStyle=i%2?b:d;c.globalAlpha=.34;c.fill()
    trace(c,ruffle,e,.73,4.4);trace(c,ruffle,white,.93,1.2)
    const [x,y]=ruffle[29]
    halo(c,x,y,35,i%2?e:a,.89);dot(c,x,y,4,white,.91)
  }
  trace(c,lip,d,.52,17);trace(c,lip,a,.76,6);trace(c,lip,white,.94,2.35)
  for(let k=0;k<800;k++){
    const u=rng.range(-1,1)
    dot(c,u*w,hem(u)+rng.gaussian(-6,10),rng.range(.55,2.4),rng.pick([a,white,e,white]),rng.float())
  }
  c.restore()
}

function coral(c:Pen,body:Coral,p:string[],rng:Rng){
  const minX=Math.min(...body.limbs.map(l=>l.u)),maxX=Math.max(...body.limbs.map(l=>l.u))
  const minY=Math.min(...body.limbs.map(l=>l.v))
  c.save();c.translate(500,866);c.scale(824/(maxX-minX),708/(863-minY));c.translate(-(minX+maxX)/2,-863)
  for(const l of body.limbs){
    const {x,y,u,v,w,bend,end}=l
    const side=rng.pick([-1,1])
    const arc=points(12,t=>[x+(u-x)*t+bend*sin(PI*t),y+(v-y)*t+side*sin(t*tau)*1.9])
    const tip=rng.pick([p[0],p[0],p[1],p[5]])
    const hue=w>18?p[2]:w>9?p[1]:p[0]
    trace(c,arc,p[2],.34,w*1.33)
    trace(c,arc,hue,.79,w)
    trace(c,arc.map(([x,y])=>[x-w*.24,y]),p[4],.53,w*.4)
    trace(c,arc.map(([x,y])=>[x-w*.33,y]),white,.61,w*.11)
    for(let k=2;k<12;k++){
      const [a,b]=arc[k]
      dot(c,a+rng.range(-w/2,w/2),b,rng.range(.5,2.2),k%3?p[5]:white,rng.range(.33,.84))
      if(k%4===body.pattern){
        const x2=a+side*rng.range(4,12)
        trace(c,[[a,b],[x2,b-8]],hue,.78,2.9);dot(c,x2,b-8,2.1,tip,.94)
      }
    }
    if(end){
      if(body.form===1){
        dot(c,u,v,11.5,hue,.83)
        const crest=points(54,t=>{
          const a=t*tau*1.7,rad=9.5-7*t+1.5*sin(5*a)
          return [u+rad*cos(a),v+rad*sin(a)]
        })
        trace(c,crest,p[2],.7,4.6)
        trace(c,crest,tip,.91,2.6)
        trace(c,crest,white,.42,.9)
      }else{
        for(const i of [-1,0,1]){
          const a=u+i*(body.form===2?10:5),b=v-(i===0?16:10)
          trace(c,[[u,v],[a,b]],hue,.79,3.5)
          dot(c,a,b,3,tip,.8);dot(c,a-1,b-1,1.65,white,.98)
        }
      }
      halo(c,u,v,21,tip,.48);dot(c,u,v,3.1,white,.85)
    }
  }
  c.restore()
}

// Artwork is generated once per distinct genotype and shared by all of its meshes.
export function illustrate(r:Work,body:Anatomy,resolution:number) {
  const c=surface(resolution,resolution,resolution>512),rng=createRng(r.seed).fork('style').fork('wash')
  c.scale(resolution/1000,resolution/1000);c.lineCap='round';c.lineJoin='round'
  if(body.kind==='jelly')jellyfish(c,body,r.palette,rng)
  else coral(c,body,r.palette,rng)
  c.globalAlpha=1
  return c.canvas
}

export function dye(base:HTMLCanvasElement,r:Work,strokes:Work['strokes'],progress=1) {
  const c=surface(base.width)
  c.drawImage(base,0,0);c.scale(base.width,base.width)
  c.globalCompositeOperation='source-atop'
  strokes.forEach((s:Stroke,i)=>{
    const radius=s.r*(i===strokes.length-1?.25+.75*progress:1)
    const ink=r.palette[s.color]
    halo(c,s.x,s.y,radius*2.12,ink,s.pigment*.85)
    halo(c,s.x,s.y,radius*1.16,ink,.86)
    halo(c,s.x,s.y,radius*.46,white,.86)
    dot(c,s.x,s.y,radius*.046,white,.96)
    const flecks=createRng(r.seed).fork('style').fork('drop'+s.t)
    for(let i=0;i<72;i++){
      const x=s.x+flecks.gaussian(0,radius*.48),y=s.y+flecks.gaussian(0,radius*.48)
      dot(c,x,y,flecks.range(.0007,.0034),white,flecks.range(.23,.92))
    }
  })
  c.globalCompositeOperation='source-over'
  for(const s of strokes)halo(c,s.x,s.y,s.r*1.8,r.palette[s.color],.26)
  return c.canvas
}

export function bloomMap(base:HTMLCanvasElement,bloom:number) {
  const c=surface(256)
  c.filter='blur('+(2+bloom*8)+'px)'
  c.drawImage(base,0,0,256,256)
  c.filter='blur('+(7+bloom*16)+'px)'
  c.drawImage(base,0,0,256,256)
  c.filter='none'
  c.globalCompositeOperation='destination-in'
  for(const axis of [[256,0],[0,256]]){
    const fade=c.createLinearGradient(0,0,axis[0],axis[1])
    fade.addColorStop(0,'transparent');fade.addColorStop(.11,'#fff')
    fade.addColorStop(.89,'#fff');fade.addColorStop(1,'transparent')
    c.fillStyle=fade;c.fillRect(0,0,256,256)
  }
  return c.canvas
}
