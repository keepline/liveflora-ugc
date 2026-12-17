import {createRng} from '@liveflora/core-rng'
import {at,flower,leaf,light,mark,oval,sheet,star,tau,wash} from './ink'

// Two baked washes are cross-faded by the clock. All scenery is resolution
// independent and decorative. Nothing here contributes to the specimen hash.
export function clearing(w:number,h:number,night:boolean,garden:boolean){
  const c=sheet(w,h),rng=createRng(701).fork('style')
  const pick=(day:string,dark:string)=>night?dark:day
  const horizon=garden?.32:.71
  c.fillStyle=wash(c,0,0,0,h,...(night?['#182943','#285371','#537887','#355568','#102F40']:
    ['#AED8CC','#E1EACB','#FFF4CE','#D7E3B1','#80B69A']))
  c.fillRect(0,0,w,h)
  const scale=Math.min(w,h)/760
  at(c,w/2,0,0,scale)
  const W=w/scale,H=h/scale
  light(c,-W*.04,H*.42,H*.67,pick('#FFFFE8','#7790C269'))
  // Fading groves of distant trees
  for(let i=0;i<44;i++){
    const side=i%2?-1:1,x=rng.range(.15,.62)*W*side,base=H*rng.range(.57,.82)
    const width=rng.range(9,50),bend=side*rng.range(-120,120)
    mark(c,`M${x-width} ${base} Q${x+30} ${base*.45} ${x+bend-width} -12 h${1.7*width} Q${x+width} ${base*.48} ${x+width} ${base}Z`,
      wash(c,0,0,0,base,pick('#548F823B','#10263D65'),pick('#60957705','#23385611')))
  }
  for(let i=0;i<1150;i++){
    const x=rng.range(-.56,.56)*W,y=rng.range(-.18,1.1)*H
    if(Math.abs(x)<W*.29 && y>H*.09 && y<H*horizon)continue
    const r=rng.range(4,58)
    oval(c,x,y,r,r*.78,rng.pick(night?['#79B5BA11','#83D6B10D','#293F731A']:['#FEFFD826','#77B69012','#FDF9CF2D','#629C810D']),rng.range(-1,1))
  }
  for(let i=0;i<12;i++){
    const x=rng.range(-.49,.36)*W
    mark(c,`M${x} -10 l${rng.range(15,100)} 0 l${-H*.57} ${H} h-230Z`,wash(c,0,0,0,H,pick('#FFFFE229','#A9CEE40B'),'#FFFEDD00'))
  }
  for(let s of [-1,1]){
    at(c,s*W*.5,0,0,-s,1)
    for(let i=0;i<3;i++){
      at(c,i*53-82,0,-.06+i*.09,1,H/760)
      mark(c,'M-20 -80 C100 290 80 415 -15 646 L190 620 Q91 506 128 234 Q159 128 327 0 L287 -20 Q161 63 128 131 Q147 38 169 -40Z',
        wash(c,0,0,185,600,pick('#417E77A2','#122846'),pick('#72A68A33','#10264166')))
      c.restore()
    }
    for(let j=0;j<6;j++){
      const x=rng.range(0,W*.3),y=rng.range(-95,8),length=rng.range(70,190)
      mark(c,`M${x} ${y} q-26 ${length*.54} 3 ${length}`,undefined,pick('#4E937874','#628B8980'),1.5)
      for(let i=0;i<7;i++){
        const t=i/6
        leaf(c,x-48*t*(1-t)+3*t,y+length*t,rng.range(19,53),rng.range(8,19),2.25*(i%2?1:-1),pick('#60A682','#28546D'),false)
      }
    }
    for(let i=0;i<50;i++){
      const x=rng.range(-22,W*.34),y=rng.range(-110,16)-x*.13
      leaf(c,x,y,rng.range(45,153),rng.range(16,42),rng.range(1.1,3.4),rng.pick(night?['#16354F','#234D61']:['#398477','#68AB79','#82B97C']),false)
    }
    c.restore()
  }
  for(let i=0;i<185;i++){
    const x=rng.range(-.54,.54)*W,y=rng.range(0,H*.78)
    if(i%4===0)light(c,x,y,rng.range(12,52),pick('#FFFECA94','#AAF7FF33'))
    oval(c,x,y,rng.range(1,4),rng.range(1,4),pick('#FFFFEAA1','#FFEF9CC8'))
    if(i%9===0)star(c,x,y,rng.range(5,13),'#FFFEDB')
  }
  for(let i=0;i<3;i++){
    const y=H*(horizon+.09*i)
    mark(c,`M${-W} ${y} Q${-W*.33} ${y-120} 0 ${y} T${W} ${y} V${H*1.2} H${-W} Z`,
      wash(c,0,y-70,0,H,pick('#ACCB91AA','#23586499'),pick('#68A68A','#133345')))
    for(let j=0;j<220;j++){
      const x=rng.range(-W*.53,W*.53)
      oval(c,x,y+Math.sin(x/W*5)*46+rng.range(-23,75),rng.range(8,59),rng.range(3,21),pick('#FFFFB622','#A3FFCD0C'))
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<125;i++){
      const d=rng.float(),x=s*(.52-d*.44)*W,y=(.78+d*.31+rng.range(-.14,.13))*H
      const len=rng.range(32,143)
      leaf(c,x,y,len,len*rng.range(.15,.32),rng.range(-1.6,.8)*s,rng.pick(night?['#123855','#215666','#235465']:['#3A877A','#64A881','#448E6D','#91BC65']),i%3===0)
      if(i%6===0)flower(c,x,y-72,rng.range(4,13),pick('#FFCD7A','#A4E4D6'))
    }
  }
  c.restore()
  return c.canvas
}
