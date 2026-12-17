import { createRng } from '@liveflora/core-rng'
import { valueNoise } from '@liveflora/core-engine'
import { dot,halo,surface } from './illustrate'

export function seabed(reef:boolean) {
  const w=1800,h=1080,c=surface(w,h),rng=createRng(411).fork('style')
  const {sin,cos,PI}=Math
  function rocks(x:number,y:number,r:number,ink:string){
    c.beginPath()
    for(let i=0;i<36;i++){
      const a=i*PI/18,rad=r*(.72+.5*valueNoise(i*.18,x))
      c.lineTo(x+cos(a)*rad,y+sin(a)*rad*.65)
    }
    c.fillStyle=ink;c.fill()
    c.save();c.clip()
    for(let i=0;i<60;i++)dot(c,x+rng.range(-r,r),y+rng.range(-r*.72,0),rng.range(1,r*.08),'#499CA4',rng.range(.01,.085))
    c.restore()
  }
  function sprig(x:number,y:number,angle:number,len:number,thick:number,color:string,n:number){
    const a=angle+rng.range(-.25,.25),u=x+sin(a)*len,v=y-cos(a)*len
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+sin(angle)*len*.7,y-cos(angle)*len*.7,u,v)
    c.strokeStyle=color;c.lineWidth=thick;c.stroke()
    if(n>0){
      sprig(u,v,a-.36,len*.81,thick*.69,color,n-1)
      sprig(u,v,a+.41,len*.76,thick*.67,color,n-1)
    }
  }
  c.lineCap='round'
  for(let z=0;z<3;z++){
    const ink=['#124266','#0A2C47','#04182D'][z]
    for(let i=0;i<98;i++){
      const x=rng.range(0,w),edge=Math.abs(x/w-.41)*2,
        y=h*(.92+z*.104-.22*edge**2+(reef?-.11:0))+90*valueNoise(x*.01,z)
      c.globalAlpha=.65
      rocks(x,y,75+edge*rng.range(15,155),ink)
      if(i%2===1){
        c.globalAlpha=.52
        sprig(x,y-55,rng.range(-.4,.4),rng.range(10,52)*(.3+edge),rng.range(4,14),ink,5)
      }
    }
  }
  if(reef){
    const sand=c.createLinearGradient(0,750,0,1080)
    sand.addColorStop(0,'#26607B');sand.addColorStop(.3,'#184D64');sand.addColorStop(1,'#0B213C')
    c.beginPath();c.moveTo(0,h)
    for(let i=0;i<=w;i+=8)c.lineTo(i,757+sin(i*.006)*24+valueNoise(i*.005,41)*38)
    c.lineTo(w,h);c.fillStyle=sand;c.globalAlpha=.97;c.fill()
    for(let i=0;i<7700;i++)dot(c,rng.float()*w,rng.range(806,h),rng.range(.4,2.8),'#AEE7DA',rng.range(.04,.4))
    for(let i=0;i<56;i++){
      const x=rng.float()*w,y=rng.range(815,1090);c.globalAlpha=.83
      rocks(x,y,rng.range(14,102),'#0B3249')
    }
  }
  for(let i=0;i<35;i++){
    const x=rng.pick([rng.range(-10,300),rng.range(1190,w)]),y=h+rng.range(-37,94)
    c.globalAlpha=.94
    sprig(x,y,rng.range(-.52,.52),rng.range(19,97),rng.range(6,20),rng.pick(['#020E21','#061E32','#093347']),6)
  }
  for(let i=0;i<22;i++){
    const x=rng.range(85,438),y=510-x*.22+rng.gaussian(0,31),s=rng.range(4,14)
    c.globalAlpha=.41;c.fillStyle='#020E20'
    c.beginPath();c.ellipse(x,y,s,s*.29,-.13,0,PI*2);c.fill()
    c.beginPath();c.moveTo(x-s*.7,y+s*.1);c.lineTo(x-s*1.6,y-s*.27);c.lineTo(x-s*1.44,y+s*.55);c.fill()
  }
  return c.canvas
}
export function plankton(){
  const c=surface(64)
  halo(c,32,32,32,'#79EEFF',.82);dot(c,32,32,5,'#CEFFFF',.94)
  return c.canvas
}
