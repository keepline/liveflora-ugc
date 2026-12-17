import { hash32 } from '@liveflora/core-rng'

const mix = (a:number,b:number,t:number) => a+(b-a)*t
const smooth = (t:number) => t*t*(3-2*t)
const point = (x:number,y:number,seed:number) =>
  hash32(Math.imul(x,0x1f1f1f1f) ^ Math.imul(y,0x6c8e9cf5) ^ seed)/4294967296

export function valueNoise(x:number,y:number,seed=0) {
  const i=Math.floor(x), j=Math.floor(y)
  const u=smooth(x-i), v=smooth(y-j)
  return mix(mix(point(i,j,seed),point(i+1,j,seed),u),mix(point(i,j+1,seed),point(i+1,j+1,seed),u),v)
}
export function fbm(x:number,y:number,seed=0,octaves=5) {
  let sum=0, a=.5
  for(let n=0;n<octaves;n++,a*=.5) {
    sum+=a*valueNoise(x,y,seed)
    x=x*2.03+13
    y=y*2.03+7
  }
  return sum
}
export function curlNoise(x:number,y:number,seed=0) {
  const e=.01
  return {x:(fbm(x,y+e,seed)-fbm(x,y-e,seed))/(2*e), y:(fbm(x-e,y,seed)-fbm(x+e,y,seed))/(2*e)}
}
export function worley(x:number,y:number,seed=0) {
  let d=Infinity
  for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++)
    for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++)
      d=Math.min(d,Math.hypot(i+point(i,j,seed)-x,j+point(i,j,seed^31)-y))
  return d
}

// Shader hashes are for texture detail only. Topology always uses the integer CPU stream.
export const noiseGLSL = `
float lfHash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
  v += dot(v,v.yzx + 33.33);
  return fract((v.x+v.y)*v.z);
}
float lfValue(vec2 p) {
  vec2 c=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(lfHash(c),lfHash(c+vec2(1.,0.)),f.x),
    mix(lfHash(c+vec2(0.,1.)),lfHash(c+1.),f.x),f.y);
}
float lfFbm(vec2 p) {
  float n=0., a=.5;
  for(int i=0;i<5;i++){n+=lfValue(p)*a; p=p*2.03+vec2(13.,7.); a*=.5;}
  return n;
}
vec2 lfCurl(vec2 p) {
  vec2 e=vec2(.01,0.);
  return 50.*vec2(lfFbm(p+e.yx)-lfFbm(p-e.yx),lfFbm(p-e)-lfFbm(p+e));
}
float lfWorley(vec2 p) {
  float d=3.;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) {
    vec2 c=floor(p)+vec2(float(i),float(j));
    d=min(d,length(c+vec2(lfHash(c),lfHash(c+31.))-p));
  }
  return d;
}`

export const noiseWGSL = `
fn lfHash(p:vec2f)->f32 {
  var v=fract(p.xyx*vec3f(.1031,.1030,.0973));
  v+=vec3f(dot(v,v.yzx+vec3f(33.33)));
  return fract((v.x+v.y)*v.z);
}
fn lfValue(p:vec2f)->f32 {
  let c=floor(p); let u=fract(p); let f=u*u*(vec2f(3.)-2.*u);
  return mix(mix(lfHash(c),lfHash(c+vec2f(1.,0.)),f.x),
    mix(lfHash(c+vec2f(0.,1.)),lfHash(c+vec2f(1.)),f.x),f.y);
}
fn lfFbm(pos:vec2f)->f32 {
  var p=pos; var n=0.; var a=.5;
  for(var i=0;i<5;i++){n+=lfValue(p)*a; p=p*2.03+vec2f(13.,7.); a*=.5;}
  return n;
}
fn lfCurl(p:vec2f)->vec2f {
  let e=vec2f(.01,0.);
  return 50.*vec2f(lfFbm(p+e.yx)-lfFbm(p-e.yx),lfFbm(p-e)-lfFbm(p+e));
}
fn lfWorley(p:vec2f)->f32 {
  var d=3.;
  for(var i=-1;i<=1;i++){for(var j=-1;j<=1;j++){
    let c=floor(p)+vec2f(f32(i),f32(j));
    d=min(d,length(c+vec2f(lfHash(c),lfHash(c+vec2f(31.)))-p));
  }}
  return d;
}`
