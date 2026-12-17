import type {RecipeV1,Stroke} from '@liveflora/core-recipe'
import {createRng} from '@liveflora/core-rng'
import {at,flower,halo,leaf,light,mark,mix,oval,sheet,star,tau,wash,type Ink} from './ink'
import {outline,type Form} from './species'

export const center=260
type Body=Form['spirit']
function shape(f:Body){
  const pts=outline(f), p=new Path2D()
  p.moveTo(pts[0][0],pts[0][1])
  for(let i=1;i<pts.length;i+=3){
    const [[a,b],[c,d],[e,g]]=pts.slice(i,i+3)
    p.bezierCurveTo(a,b,c,d,e,g)
  }
  p.closePath()
  return p
}
export function jelly(r:RecipeV1,f:Body,q:number){
  const c=sheet(360,360,q)
  const {rx:x,ry:y,ear,earLength}=f
  const [col,pink,green]=r.palette,edge=mix(col,'#2F4842',.58)
  const m=r.style.material,glass=1-Math.abs(2*m-1),fur=Math.max(0,2*m-1)
  const rng=createRng(r.seed).fork('style')
  c.translate(180,180)
  const grad=halo(c,-.26*x,-.49*y,1.6*y,'#FFFFEF',mix(col,'#FFFFED',.52),col,mix(col,green,.56))
  for(const side of [-1,1]){
    at(c,side*x*.54,-y*.64,side*(ear===0?.62:ear===1?.24:1.02),1,1)
    const length=earLength+19
    oval(c,0,-length*.48,ear===1?20:26,length*.63,wash(c,0,0,0,-length,col,'#FFFFDA'),0,edge,2.3)
    oval(c,0,-length*.63,ear===1?10:15,length*.35,mix(pink,'#FFF9BD',.47)+'BF')
    c.restore()
  }
  const body=shape(f)
  c.save()
  c.globalAlpha=.94-glass*.32+fur*.06
  mark(c,body,grad)
  c.restore()
  mark(c,body,undefined,edge,2.6)
  c.save()
  c.clip(body)
  light(c,25,57,81,'#FFFFB779')
  light(c,-48,-29,62,'#FFFFFF71')
  for(const {x,y,r:radius} of f.spots){
    if(f.pattern===0)star(c,x,y,radius+2,'#FFFFDE')
    else oval(c,x,y,radius*.84,radius,'#FFFFDCAD',f.pattern===1?.6:0)
  }
  c.globalAlpha=glass
  mark(c,'M-127 35 Q-30 -13 129 30 Q14 4 -124 88Z','#D3F8FFA3')
  mark(c,'M-110 50 Q-21 123 112 23 Q59 82 12 78 Q-77 91 -110 50','#FFF8C9EB')
  c.scale(.94,.94)
  mark(c,body,undefined,'#FFFFFFDE',4)
  c.restore()
  c.save()
  c.globalAlpha=fur
  const coords=outline(f)
  for(let i=0;fur>0&&i<1450;i++){
    const j=i%4*3,u=rng.float(),v=1-u
    const param=(k:number)=>coords[j][k]*v**3+3*coords[j+1][k]*v*v*u+3*coords[j+2][k]*v*u*u+coords[j+3][k]*u**3
    const a=param(0),b=param(1),l=rng.range(1.01,1.064)
    const dx=a*(l-.95),dy=b*(l-.95)
    mark(c,`M${a*.95} ${b*.95} q${dx*.7} ${dy*.7} ${dx+rng.range(-4,4)} ${dy+rng.range(-2,4)}`,
      undefined,rng.pick([col+'AB',edge+'38',mix(col,'#FFFEE1',.6)+'B0']),rng.range(.65,2.3))
  }
  c.restore()
  c.save()
  c.globalAlpha=1-fur*.88
  oval(c,-x*.53,-y*.62,17,8,'#FFFFFFE8',-.63)
  oval(c,-x*.72,-y*.41,5,6,'#FFFFFFD9')
  mark(c,`M${x*.91} 1 q4 29 -13 49`,undefined,'#FFFEDD9E',5)
  c.restore()
  for(const s of [-1,1]){
    oval(c,s*x*.45,y*.8,f.foot*1.35,f.foot*.82,grad,-s*.15,edge,2)
    oval(c,s*x*.78,y*.39,13,22,grad,s*.64,edge,1.7)
  }
  at(c,0,-y+5,f.tuft*.019)
  mark(c,'M0 0 Q-10 -24 4 -41',undefined,'#508659',5)
  leaf(c,-2,-23,53,21,-1.16,green)
  leaf(c,-1,-26,62,20,.94,green)
  flower(c,2,-7,17,'#FFCE50',.36)
  c.restore()
  if(Math.round(r.style.rare*3)===2){
    for(const side of [-1,1])star(c,side*76,-38,15,'#FFFAA2')
    light(c,0,-43,45,'#FFFFA9A4')
  }
  return c.canvas
}
export function face(f:Body,awake:boolean,q:number){
  const c=sheet(200,120,q)
  c.translate(100,60)
  const cocoa='#4E3831'
  for(const {x,y,r} of f.eyes){
    const blush=x*1.48
    at(c,blush,y+22,0,1,.62)
    light(c,0,0,27,'#FF7778ED')
    for(let i=-1;i<2;i++)oval(c,i*5,0,1.3,4,'#EF8176AD',.35)
    c.restore()
    if(awake){
      oval(c,x,y,r,r*1.23,wash(c,0,y-9,0,y+13,'#35273A',cocoa,'#AD633C'),0,cocoa,1.7)
      oval(c,x-3,y-5,3.6,4,'#FFFFFF')
      oval(c,x+3,y+4,1.9,2,'#FFE495')
    }else{
      mark(c,`M${x-r-2} ${y} q${r+2} 14 ${2*r+4} 0`,undefined,cocoa,4.3)
      mark(c,`M${x-6} ${y-8} q6 -4 12 0`,undefined,'#8654407A',2.5)
    }
  }
  mark(c,'M-11 1 q6 9 11 0 q6 9 11 0',undefined,cocoa,3.3)
  return c.canvas
}
export function pigment(r:RecipeV1,s:Stroke,q:number){
  const c=sheet(150,150,q),color=r.palette[s.color]
  c.translate(75,75)
  const rng=createRng(s.t).fork('style')
  c.globalAlpha=s.pigment
  for(let i=0;i<12;i++){
    const a=rng.float()*tau
    light(c,Math.sin(a)*15,Math.cos(a)*15,rng.range(33,54),color+'32')
  }
  c.globalAlpha=1
  if(s.color===3)flower(c,0,0,20,color)
  if(s.color===4){
    light(c,0,0,42,'#FFF783')
    star(c,0,0,25,'#FFFDE2')
    star(c,18,-14,9,'#FFFFF5')
  }
  if(s.color===5){
    leaf(c,0,10,37,14,.7,color)
    leaf(c,0,10,30,11,-.92,color)
  }
  if(s.color>=6){
    for(const [x,y,v] of [[-10,6,13],[9,-10,8],[14,10,5]]){
      oval(c,x,y,v,v,halo(c,x-v*.4,y-v*.5,v*1.45,'#FFFFFF',color+'AD',color),0,'#FFFFFFB0',1.5)
    }
  }
  return c.canvas
}
