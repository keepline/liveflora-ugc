import { createRng, type Rng } from '@liveflora/core-rng'
import { fbm } from '@liveflora/core-engine'
import { dot, line, paper, granulate, TAU, type Ctx } from './painting'

function rock(c:Ctx,rng:Rng,x:number,y:number,w:number,h:number,fill:string) {
  c.beginPath()
  for(let i=0;i<24;i++){
    const theta=i*TAU/24
    c.lineTo(x+w*Math.cos(theta)*rng.range(.9,1.07),y+h*Math.sin(theta)*rng.range(.86,1.12))
  }
  c.closePath()
  c.fillStyle=fill;c.fill()
}
function pine(c:Ctx,rng:Rng,x:number,y:number,size:number,ink:string){
  const tilt=rng.range(-.23,.23)
  line(c,ink,size*.032,x,y,x+tilt*size,y-size)
  for(let k=0;k<8;k++){
    const t=k*.09+.31
    const w=size*(1.25-t)*rng.range(.16,.38)
    const tx=x+tilt*t*size,ty=y-size*t
    rock(c,rng,tx+(k%2?1:-1)*w*.44,ty,w,size*.085,ink)
  }
}
function hills(c:Ctx,rng:Rng,w:number,h:number,garden:boolean) {
  const range=Math.min(w,h)
  const inks=['#829F9C26','#70979235','#57818240','#396F7040','#2E595950']
  for(let k=0;k<5;k++){
    const opacity=c.createLinearGradient(0,0,0,h)
    opacity.addColorStop(.46,inks[k])
    opacity.addColorStop(garden?.73:1,'#93B0A000')
    c.fillStyle=opacity
    const ridge=new Path2D()
    ridge.moveTo(0,h)
    for(let x=0;x<=w+2;x+=2){
      const offset=(fbm(x/range*5,k*1.31,64+k,7)-.48)*range*.49
      const edge=Math.abs(2*x/w-1)
      const y=h*((garden?.37:.75)+k*.065)-range*edge**2*(garden?.16:.28)+offset
      ridge.lineTo(x,y)
      if(k>1 && edge>.49 && rng.float()<.16)pine(c,rng,x,y+7,rng.range(4,range*.036),'#3B696B2E')
    }
    ridge.lineTo(w,h)
    c.fillStyle=opacity;c.fill(ridge)
  }
  for(let i=0;i<85;i++){
    const x=rng.float()*w,y=h*rng.range(.68,1)
    line(c,'#56787221',rng.range(.3,1.1),x,y,x+rng.range(2,75),y-.3)
  }
}

function gate(c:Ctx,w:number,h:number,rng:Rng) {
  const horizon=h*.51, radius=Math.min(w*.17,h*.205),x=w*.5,y=horizon-radius*.81
  const floor=c.createLinearGradient(0,horizon,0,h)
  floor.addColorStop(0,'#BBC5A4');floor.addColorStop(1,'#748F76')
  c.fillStyle=floor;c.fillRect(0,horizon,w,h-horizon)
  c.save()
  c.beginPath();c.rect(0,y-radius*1.33,w,horizon-y+radius*1.33)
  c.moveTo(x+radius,y);c.arc(x,y,radius,0,TAU)
  c.clip('evenodd')
  c.fillStyle='#E0DFCC'
  c.fillRect(0,y-radius*1.33,w,horizon-y+radius*1.33)
  for(let i=0;i<450;i++){
    const tx=rng.float()*w,ty=rng.range(y-radius*1.32,horizon)
    line(c,'#727F6B19',rng.range(.5,2),tx,ty,tx+rng.range(8,67),ty+1)
  }
  c.restore()
  c.strokeStyle='#3A564E';c.lineWidth=radius*.118
  c.beginPath();c.arc(x,y,radius*1.05,0,TAU);c.stroke()
  c.strokeStyle='#8E9381';c.lineWidth=radius*.03;c.stroke()
  for(let i=0;i<85;i++){
    const xx=i*w/84,yy=y-radius*1.33-Math.pow(Math.abs(xx/x-1),6)*24
    line(c,'#354F4E',w/61,xx,yy,xx+5,yy-13)
    line(c,'#799187',1,xx-3,yy-1,xx+2,yy-14)
  }
  for(const side of [1,-1]) {
    c.save();c.translate(side===1?0:w,0);c.scale(side,1)
    for(let i=0;i<9;i++){
      const bx=rng.range(-w*.05,w*.21), lean=rng.range(-.22,.24)
      const length=rng.range(48,90),base=horizon+rng.range(0,62)
      for(let j=0;j<8;j++){
        const by=base-j*length, px=bx+lean*by
        if(by>horizon+12)continue
        line(c,'#395D4CA0',rng.range(4,9),px,by,px-lean*(length-2),by-length+2)
        for(let k=0;k<4;k++){
          const dx=rng.range(-74,86)
          const ty=by+rng.range(-68,28)
          line(c,'#4167538E',1.2,px,by,px+dx*.4,ty-21,px+dx,ty)
          c.save();c.translate(px+dx,ty);c.rotate(rng.range(-.8,.8))
          for(let n=0;n<3;n++){
            c.rotate(.5)
            dot(c,12,-1,rng.range(14,25),'#426957B0',rng.range(1.5,3.6))
          }
          c.restore()
        }
      }
    }
    for(let i=0;i<35;i++)rock(c,rng,rng.range(0,w*.39),horizon+6,rng.range(15,47),rng.range(6,24),rng.pick(['#6B7D68','#5B7464','#879279']))
    c.restore()
  }
  for(let i=0;i<3400;i++){
    const x=rng.float()*w,y1=rng.range(horizon,h)
    line(c,rng.pick(['#F9EDAA6E','#24463862','#B6A55B67']),rng.range(.6,1.6),x,y1,x+rng.range(-5,7),y1-rng.range(1,8))
  }
  for(let j=0;j<12;j++){
    const p=j/11,ty=horizon+(h-horizon)*p**1.34
    const tx=x+Math.sin(p*6.1)*w*.037
    const ww=(.04+p*.076)*w, hh=(.013+p*.022)*h
    rock(c,rng,tx,ty+4,ww,hh,'#677C70')
    rock(c,rng,tx,ty,ww,hh,rng.pick(['#C6C5AC','#B5B9A7','#D0CDB2']))
  }
}

export function landscape(w:number,h:number,garden:boolean) {
  const c=paper(w,h),rng=createRng(3282).fork('style')
  const ground=c.createLinearGradient(0,0,w*.6,h)
  ground.addColorStop(0,'#F4EFDF');ground.addColorStop(.41,'#FBF8EC');ground.addColorStop(1,'#E9E6D1')
  c.fillStyle=ground;c.fillRect(0,0,w,h)
  hills(c,rng,w,h,garden)
  if(garden) gate(c,w,h,rng)
  else {
    const radius=Math.min(w*.34,h*.389)
    c.strokeStyle='#B3894C75'
    for(let i=0;i<2;i++){
      c.beginPath();c.arc(w/2,h*.46,radius+i*3,.32+i*.77,TAU+.21-i*1.68)
      c.lineWidth=i?.45:.92;c.stroke()
    }
    for(let j=0;j<215;j++){
      const a=rng.range(0,TAU),d=radius*rng.range(.7,1.32)
      const x=w*.5+d*Math.cos(a),y=h*.46+d*Math.sin(a)
      rock(c,rng,x,y,rng.range(.32,2.4),rng.range(.4,1.8),rng.pick(['#C49B537A','#C19B5690','#B7964870']))
    }
    for(let i=0;i<5;i++){
      const x=w*.83+rng.range(-.055,.063)*w, y=h*.22+rng.range(-.04,.05)*h
      const size=rng.range(4,11)
      line(c,'#394F4C99',1.1,x-size,y-size*.45,x-size*.25,y-size*.46,x,y)
      line(c,'#394F4C99',1.1,x,y,x+size*.2,y-size*.7,x+size,y-size*.81)
    }
  }
  for(let i=0;i<w*h/130;i++){
    const x=rng.float()*w,y=rng.float()*h
    line(c,rng.pick(['#7F602618','#FFFFF877']),rng.range(.25,.8),x,y,x+rng.range(-6,6),y+rng.range(-3,3))
  }
  granulate(c,garden?34:20)
  return c.canvas
}

export function glowArt(w:number,h:number,garden:boolean,lamp:boolean) {
  const c=paper(w,h)
  const rng=createRng(41).fork('style')
  const x=w*(garden?.5:.78),y=h*(garden?.245:.21),size=Math.min(w,h)
  const halo=(x:number,y:number,r:number,fill:string)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,fill);g.addColorStop(1,'#FFFFFF00')
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  halo(x,y,size*.22,'#B2D3EC92');dot(c,x,y,size*.052,'#FFF7DA')
  for(let i=0;i<80;i++)dot(c,rng.float()*w,rng.float()*h*.43,rng.range(.45,1.35),'#FBF9D996')
  if(lamp) {
    const lx=w*(garden?.5-Math.min(w*.17,h*.205)/w*1.48:.18),ly=h*(garden?.32:.59)
    const u=size*.048
    halo(lx,ly,u*4.8,'#FFA542B2')
    line(c,'#CAC090A0',1.2,lx,0,lx,ly)
    dot(c,lx,ly,u*.81,'#E06832',u)
    for(let i=-3;i<=3;i++)dot(c,lx+i*u*.185,ly,u*.155,'#FFB948',u*(1-.05*i*i))
    dot(c,lx,ly,.44*u,'#FFD178',u*.92)
    for(const side of [-1,1])dot(c,lx,ly+side*u*.94,u*.45,'#704132',u*.135)
    line(c,'#C89642',1.4,lx,ly+u,lx,ly+u*1.34)
    dot(c,lx,ly+u*1.35,u*.09,'#D7A041')
    for(let i=-3;i<=3;i++)line(c,'#D48242',1.1,lx,ly+u*1.43,lx+i*1.4,ly+u*rng.range(1.94,2.18))
    halo(lx,ly,2*u,'#FFDF85DC')
  }
  return c.canvas
}

export function haze(w:number,h:number){
  const c=paper(w,h),rng=createRng(302).fork('style')
  for(let i=0;i<55;i++){
    c.save()
    c.translate(rng.range(-.04,1.04)*w,rng.range(.44,.99)*h)
    c.scale(rng.range(.19,.52)*w,rng.range(.018,.097)*h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'#FFFFFF80');g.addColorStop(1,'#FFFFFF00')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  return c.canvas
}
