import type {RecipeV1} from '@liveflora/core-recipe'
import {createRng} from '@liveflora/core-rng'
import {at,flower,halo,leaf,light,mark,mix,oval,sheet,star,tau,wash,type Ink} from './ink'
import type {Form} from './species'

function cap(c:Ink,x:number,y:number,size:number,color:string,tilt:number){
  at(c,x,y,tilt,size)
  mark(c,'M-12 0 Q-8 24 -18 48 Q-26 64 0 63 Q24 61 14 43 Q5 27 10 0Z',
    wash(c,0,8,0,60,'#BD8660','#FFE8B7','#FFFAE5'),'#996C4B97',1.6)
  oval(c,0,4,49,13,wash(c,-43,0,43,0,'#FFEABB','#D77956','#FFDEAB'),0,'#A9645A',1.6)
  mark(c,'M-50 3 C-40 -55 -2 -54 16 -44 Q44 -33 51 3 Q26 -5 2 0 Q-36 7 -50 3Z',
    halo(c,-17,-38,65,'#FFE9A7',color,mix(color,'#973344',.35)),'#A7654B',1.8)
  for(const [x,y,r] of [[-24,-25,7],[1,-37,5],[23,-21,8],[4,-13,4],[-37,-9,3],[36,-10,3]])
    oval(c,x,y,r,r*.68,'#FFFBDBE6',x/40)
  c.restore()
}
export function mound(q:number){
  const c=sheet(640,640,q),rng=createRng(737).fork('style')
  oval(c,320,569,286,48,wash(c,0,526,0,614,'#42655412','#36665167','#35674A00'))
  oval(c,320,548,219,48,wash(c,0,503,0,593,'#88B358','#599550','#336F60'))
  for(let i=0;i<200;i++){
    const a=rng.float()*tau,d=Math.sqrt(rng.float())
    const x=320+204*d*Math.cos(a),y=541+42*d*Math.sin(a)
    const r=rng.range(3,29)
    oval(c,x,y,r,r*.62,rng.pick(y>556?['#407458','#61984E','#427E61']:['#86AD52','#9CC753','#B7D975','#82BA69']))
    if(i%2)oval(c,x-3,y-r*.38,r*.54,r*.2,'#EDF88663')
  }
  for(const side of [-1,1]){
    for(let i=0;i<18;i++){
      const x=320+side*rng.range(55,218)
      leaf(c,x,rng.range(518,560),rng.range(38,98),rng.range(10,31),side*rng.range(.1,1.4),rng.pick(['#418677','#7DB750','#599E64']))
    }
  }
  cap(c,155,489,.89,'#F17854',-.27)
  cap(c,102,526,.51,'#FAA65E',-.39)
  cap(c,489,504,.66,'#E6725C',.33)
  cap(c,530,527,.46,'#ED8B48',.56)
  for(let i=0;i<34;i++){
    const x=rng.range(99,544)
    const y=rng.range(523,577)
    if(i%3)flower(c,x,y,rng.range(4,13),rng.pick(['#FFE187','#FFB174','#FFFCE9']),i)
    else leaf(c,x,y,43,12,rng.range(-1.4,1.4),'#97CA52')
  }
  return c.canvas
}
export function bud(c:Ink,x:number,y:number,kind:number,color:string){
  if(kind===1){cap(c,x,y,1,color,.07);return}
  const dark=mix(color,'#9B404B',.4)
  if(kind===2){
    for(let i=0;i<3;i++){
      const a=i*2.09
      oval(c,x+20*Math.sin(a),y+18*Math.cos(a),25,28,halo(c,x+20*Math.sin(a)-10,y+18*Math.cos(a)-12,42,'#FFF0AC',color,dark),0,dark,1.3)
      oval(c,x+20*Math.sin(a)-10,y+18*Math.cos(a)-14,5,8,'#FFFCE4D9',.6)
    }
  }else{
    at(c,x,y,0)
    for(const a of [-.72,0,.72]){
      at(c,0,25,a)
      mark(c,'M0 0 Q-39 -23 0 -79 Q39 -28 0 0',wash(c,0,0,0,-75,dark,color,'#FFF7CB'),dark+'94',1.6)
      mark(c,'M-3 -13 Q-15 -30 -2 -64',undefined,'#FFF7D99A',2.6)
      c.restore()
    }
    c.restore()
  }
  leaf(c,x,y+30,47,12,1.14,'#60A048')
  leaf(c,x,y+30,51,15,-1.06,'#61A85E')
}
function petal(c:Ink,x:number,y:number,angle:number,l:number,w:number,color:string){
  at(c,x,y,angle,w/60,l/130)
  const dark=mix(color,'#A93757',.41)
  const d='M0 0 C-65 -15 -80 -80 -13 -128 Q-5 -137 2 -130 C18 -114 53 -123 56 -70 Q59 -30 0 0'
  mark(c,d,wash(c,0,2,8,-135,dark,color,mix(color,'#FFFACC',.84)),dark+'AB',1.55)
  mark(c,'M-39 -44 Q-54 -81 -10 -120 M-33 -69 Q-26 -96 -14 -100',undefined,'#FFFBD997',3)
  mark(c,'M0 -1 Q-24 -46 -3 -93 M4 -12 Q28 -48 32 -73 M-8 -10 Q-40 -24 -41 -55',undefined,dark+'42',1.8)
  for(let i=0;i<6;i++)oval(c,23*Math.sin(i*7),-60-i*7,1.5+i%3,2+i%3,'#FFFECC73')
  c.restore()
}
export function plant(r:RecipeV1,f:Form['plant'],front:boolean,q:number){
  const c=sheet(640,640,q),[,pink,green]=r.palette
  if(!front){
    const stem=`M321 552 Q${265+f.tilt} 464 320 353`
    mark(c,stem,undefined,'#356951',33)
    mark(c,stem,undefined,wash(c,291,0,332,0,green,'#9CC752'),28)
    mark(c,`M314 545 Q${259+f.tilt} 465 315 353`,undefined,'#F3FFD959',5)
    f.buds.forEach((y,i)=>{
      const s=i?1:-1, x=320+193*s
      const path=`M311 517 C${320+197*s} 451 ${x-80*s} ${y+52} ${x} ${y}`
      mark(c,path,undefined,'#3D795A',10)
      mark(c,path,undefined,'#A0BD4B',5)
      leaf(c,x-s*43,y+104,100,27,s*.97,green)
      at(c,x,y,-s*.27,.88)
      bud(c,0,0,f.kind,pink)
      c.restore()
      at(c,x+34*s,y+126,0,s,1)
      mark(c,'M-80 22 C22 -25 28 58 56 19 C77 -15 21 -20 34 8 Q40 16 44 8',undefined,'#538A63',3.8)
      leaf(c,-11,10,54,16,1.85,green)
      c.restore()
    })
    f.leaves.forEach(({side,length,width,angle},i)=>{
      leaf(c,304+side*9,532-i*12,length+(i%3)*17,width,side*angle*Math.PI/180,
        mix(green,'#ACD63A',.08*(i%5)))
    })
    for(let i=0;i<f.petals;i++){
      const t=i/(f.petals-1)
      petal(c,320,374,(t-.5)*3.28,159+28*Math.abs(t-.5),64,pink)
    }
    oval(c,320,360,155,37,halo(c,320,361,153,'#CE644D','#FFBA49','#FFDC7D'))
    for(let i=0;i<18;i++){
      const x=320+Math.sin(i*4)*144,y=354+Math.cos(i*4)*16
      oval(c,x,y,6,12,'#FFDC59',Math.sin(i*4)*.73,'#EAA13B')
    }
  }else{
    for(const s of [-1,1]){
      leaf(c,306,466,155,48,s*1.35,mix(green,'#9DC641',.21))
      petal(c,320,393,s*1.28,173,55,pink)
      petal(c,320,414,s*1.05,134,45,pink)
    }
    at(c,320,359,0,1,-1)
    petal(c,0,0,0,79,74,pink)
    c.restore()
    for(const side of [-1,1]){
      leaf(c,309,545,105,37,side*1.23,green)
      leaf(c,309,550,72,21,side*.5,'#89B94A')
      flower(c,315+side*68,519,16,'#FFD378',.3)
    }
  }
  return c.canvas
}
export function lumens(f:Form['plant'],q:number){
  const c=sheet(640,640,q)
  f.buds.forEach((y,i)=>{
    const x=320+(i?193:-193)
    light(c,x,y,103,'#FFCF40B3')
    flower(c,x,y,27,'#FFB04A')
    star(c,x-31,y-44,12,'#FFFEE3')
  })
  light(c,320,350,195,'#FFDD7999')
  return c.canvas
}
