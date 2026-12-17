import { curlNoise, valueNoise } from './noise'

export type Vec2 = {x:number,y:number}
export type Lighting = {
  t:number; sun:Vec2; temperature:number; ambient:[number,number,number]; shadowLength:number; glow:number
}
export class DayNightClock {
  private value = 0
  constructor(t=.5) { this.time=t }
  get time(){return this.value}
  set time(t:number){ this.value = Math.min(1, Math.max(0,t)) }
  advance(days:number){ this.time=((this.time+days)%1+1)%1; return this.sample() }
  sample(): Lighting {
    const t=this.time, angle=2*Math.PI*(t-.25), height=Math.sin(angle)
    const day=Math.max(0,Math.min(1,(height+.22)/.62))
    const warmth=Math.max(0,1-Math.abs(height)*2.5)
    return {t,sun:{x:Math.cos(angle),y:height},temperature:Math.round(8500-2600*day-2600*warmth),
      ambient:[.14+.86*day,.25+.75*day-.12*warmth,.43+.57*day-.23*warmth],
      shadowLength:1/(.16+Math.abs(height)),glow:1-day}
  }
}

export class FlowField {
  time=0
  direction=0
  strength=.5
  gust=.6
  turbulence=.2
  seed=0
  private pointer={x:0,y:0,power:0}
  constructor(options:Partial<Pick<FlowField,'direction'|'strength'|'gust'|'seed'|'turbulence'>>={}) {
    Object.assign(this,options)
  }
  disturb(x:number,y:number,power=1){this.pointer={x,y,power}}
  step(dt:number){ this.time+=dt; this.pointer.power*=Math.exp(-3*dt) }
  sample(x:number,y:number): Vec2 {
    const {time,seed,direction,pointer:p}=this
    const a=this.strength*(1+this.gust*(2*valueNoise(x*2+time,y*2,seed)-1))
    const c=curlNoise(x*1.6-time*.26,y*1.6,seed)
    const dx=x-p.x,dy=y-p.y, push=p.power*10*Math.exp(-12*(dx*dx+dy*dy))
    return {x:Math.cos(direction)*a+c.x*this.turbulence*this.strength+dx*push,
      y:Math.sin(direction)*a+c.y*this.turbulence*this.strength+dy*push}
  }
}

export class Spring {
  velocity=0
  constructor(public value=0,public stiffness=65,public damping=10){}
  step(target:number,dt:number) {
    for(let left=Math.min(.1,dt);left>0;left-=1/120) {
      const h=Math.min(1/120,left)
      this.velocity+=((target-this.value)*this.stiffness-this.velocity*this.damping)*h
      this.value+=this.velocity*h
    }
    return this.value
  }
}

export class VerletPoint {
  previous: Vec2
  constructor(public position:Vec2,public pinned=false){this.previous={...position}}
  step(force:Vec2,dt:number,drag=.985) {
    const p=this.position, last=this.previous
    this.previous={...p}
    if(this.pinned) return
    p.x+=(p.x-last.x)*drag+force.x*dt*dt
    p.y+=(p.y-last.y)*drag+force.y*dt*dt
  }
  constrain(other:VerletPoint,length:number) {
    const a=this.position,b=other.position,dx=b.x-a.x,dy=b.y-a.y
    const d=Math.hypot(dx,dy)
    if(!d || (this.pinned && other.pinned)) return
    const f=(d-length)/d*(this.pinned||other.pinned?1:.5)
    if(!this.pinned){a.x+=dx*f; a.y+=dy*f}
    if(!other.pinned){b.x-=dx*f; b.y-=dy*f}
  }
}

export const QUALITY = {
  low:{dpr:1,paint:256,diffusion:1},medium:{dpr:1.5,paint:512,diffusion:1},high:{dpr:2,paint:512,diffusion:2},
} as const
export type Quality = keyof typeof QUALITY

export class FpsMeter {
  fps=0
  private frames=0
  private elapsed=0
  tick(dt:number) {
    this.frames++
    this.elapsed+=dt
    if(this.elapsed>=.5) {
      this.fps=Math.round(this.frames/this.elapsed*10)/10
      this.frames=this.elapsed=0
    }
    return this.fps
  }
}
