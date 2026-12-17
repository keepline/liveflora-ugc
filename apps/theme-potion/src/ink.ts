import {createRng} from '@liveflora/core-rng'
export type Ink=CanvasRenderingContext2D
export type Paint=string|CanvasGradient
export const tau=2*Math.PI
export function sheet(width=640,height=640,scale=1){
  const c=document.createElement('canvas')
  c.width=Math.round(width*scale)
  c.height=Math.round(height*scale)
  const ctx=c.getContext('2d')!
  ctx.scale(scale,scale)
  ctx.lineCap=ctx.lineJoin='round'
  return ctx
}
export function mix(from:string,to:string,t:number){
  const channel=(s:string,i:number)=>parseInt(s.slice(i,i+2),16)
  return '#'+[1,3,5].map(i=>Math.round(channel(from,i)*(1-t)+channel(to,i)*t).toString(16).padStart(2,'0')).join('')
}
function stops(g:CanvasGradient,colors:string[]){
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
  return g
}
export const wash=(c:Ink,x:number,y:number,u:number,v:number,...colors:string[])=>stops(c.createLinearGradient(x,y,u,v),colors)
export const halo=(c:Ink,x:number,y:number,r:number,...colors:string[])=>stops(c.createRadialGradient(x,y,0,x,y,r),colors)
export function mark(c:Ink,p:Path2D|string,fill?:Paint,edge?:Paint,w=1){
  if(typeof p==='string')p=new Path2D(p)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke(p)}
}
export function oval(c:Ink,x:number,y:number,w:number,h:number,fill:Paint,angle=0,edge?:Paint,thick=1){
  const p=new Path2D()
  p.ellipse(x,y,w,h,angle,0,tau)
  mark(c,p,fill,edge,thick)
}
export function light(c:Ink,x:number,y:number,r:number,color:string){
  oval(c,x,y,r,r,halo(c,x,y,r,color,color.slice(0,7)+'00'))
}
export function at(c:Ink,x:number,y:number,rot:number,sx=1,sy=sx){
  c.save()
  c.translate(x,y)
  c.rotate(rot)
  c.scale(sx,sy)
}
export function star(c:Ink,x:number,y:number,r:number,color:Paint){
  at(c,x,y,0,r)
  mark(c,'M0 -1 Q.08 -.12 .76 0 Q.08 .12 0 1 Q-.08 .12 -.76 0 Q-.08 -.12 0 -1',color)
  c.restore()
}
export function flower(c:Ink,x:number,y:number,r:number,color:string,rot=0){
  at(c,x,y,rot,r/10)
  for(let i=0;i<5;i++){
    oval(c,0,-5.5,3.6,5.6,wash(c,0,-11,0,-1,'#FFFEF0',color))
    c.rotate(tau/5)
  }
  oval(c,0,0,3.8,3.8,'#DF903E')
  oval(c,-.6,-.8,3,2.7,'#FFD865')
  c.restore()
}
// A translucent second half, dry ribs, and lifted highlights on the rim.
export function leaf(c:Ink,x:number,y:number,len:number,w:number,tilt:number,color:string,detail=true){
  at(c,x,y,tilt,w/40,len/120)
  const dark=mix(color,'#125656',.48)
  const path='M0 0 C-62 -28 -43 -86 12 -120 C17 -96 54 -84 37 -42 Q28 -14 0 0'
  mark(c,path,wash(c,-8,0,12,-120,dark,color,mix(color,'#FFF798',.68)),dark+'92',1.5)
  mark(c,'M0 0 Q-17 -49 12 -120 C17 -96 54 -84 37 -42 Q28 -14 0 0','#F4F99936')
  if(detail){
    mark(c,'M0 1 Q-16 -53 11 -117 M-3 -27 Q11 -30 29 -52 M-3 -47 Q12 -50 29 -73 M-1 -68 Q10 -69 21 -91 M-3 -32 Q-21 -46 -28 -65 M-3 -51 Q-16 -65 -16 -84',undefined,'#FDFFD391',1.6)
    mark(c,'M-31 -51 Q-34 -80 5 -112',undefined,'#FFFFE5A6',2.2)
    oval(c,18,-51,3,6,'#FCFBD270',.37)
    oval(c,24,-60,1.9,2.5,'#FCFBD27A')
  }
  c.restore()
}
export function grain(){
  const c=sheet(240,240), d=c.createImageData(240,240),rng=createRng(419).fork('style')
  for(let i=0;i<d.data.length;i+=4){
    const v=rng.float()<.49?255:28
    d.data[i]=v;d.data[i+1]=v;d.data[i+2]=v*.84;d.data[i+3]=rng.int(0,21)
  }
  c.putImageData(d,0,0)
  return c.canvas
}
