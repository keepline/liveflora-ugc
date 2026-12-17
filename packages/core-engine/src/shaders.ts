import { noiseGLSL, noiseWGSL } from './noise.ts'

export const PASSES = ['diffusion','bleed','paper','edge','grade'] as const
export type Pass = typeof PASSES[number]

export const filterVertex = `
in vec2 aPosition;
out vec2 vTextureCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(){
  vec2 xy = uOutputFrame.xy + aPosition*uOutputFrame.zw;
  vec2 clip = xy * 2.0 / uOutputTexture.xy - 1.0;
  gl_Position=vec4(clip.x,clip.y*uOutputTexture.z,0.0,1.0);
  vTextureCoord=aPosition*uOutputFrame.zw*uInputSize.zw;
}`

// Sample in input pixels, respecting Pixi's pooled render-target clamp rectangle.
// Both backends use the same premultiplied color expressions.
const expressions: Record<Pass,string> = {
  diffusion:'mix(c,nearby,0.63)',
  bleed:'mix(c,nearby,0.25+0.48*grain) * V4(V3(1.0-0.25*rim-0.065*grain),1.0)',
  paper:'V4(c.rgb * (0.925+0.075*grain),c.a)',
  edge:'V4(c.rgb*(1.0-0.58*rim),c.a)',
  grade:'V4(c.rgb*light.rgb + light.a*(V3(0.18,0.76,0.69)*max(0.0,c.g-c.r)+V3(0.96,0.39,0.33)*max(0.0,c.r-c.g-0.035*c.a)+V3(0.56,0.49,0.16)*max(0.0,c.g-c.b-0.11*c.a)),c.a)',
}
const expr = (pass:Pass,gpu:boolean) => expressions[pass]
  .replaceAll('V3',gpu?'vec3f':'vec3').replaceAll('V4',gpu?'vec4f':'vec4')

export function filterGLSL(pass:Pass) {
  return `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uInputClamp;
uniform vec4 uLight;
${noiseGLSL}
vec4 pixel(vec2 uv){return texture(uTexture,clamp(uv,uInputClamp.xy,uInputClamp.zw));}
void main(){
  vec2 uv=vTextureCoord, d=uInputSize.zw;
  vec4 light=uLight, c=pixel(uv);
  vec4 nearby=0.25*(pixel(uv+vec2(d.x,0.))+pixel(uv-vec2(d.x,0.))+
                    pixel(uv+vec2(0.,d.y))+pixel(uv-vec2(0.,d.y)));
  float grain=lfHash(floor(uv*uInputSize.xy));
  float rim=clamp(4.*abs(c.a-nearby.a)+length(c.rgb-nearby.rgb),0.,1.);
  finalColor=${expr(pass,false)};
}`
}

export function filterWGSL(pass:Pass) {
  return `
struct FilterFrame {
  inputSize:vec4<f32>, inputPixel:vec4<f32>, limits:vec4<f32>,
  frame:vec4<f32>, globalFrame:vec4<f32>, targetSize:vec4<f32>,
}
struct Light { uLight:vec4<f32>, }
@group(0) @binding(0) var<uniform> g: FilterFrame;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;
@group(1) @binding(0) var<uniform> paintUniforms: Light;
struct Vertex { @builtin(position) pos:vec4f, @location(0) uv:vec2f, }
@vertex fn mainVertex(@location(0) aPosition:vec2<f32>) -> Vertex {
  let xy=g.frame.xy+aPosition*g.frame.zw;
  let ndc=xy*2./g.targetSize.xy-vec2f(1.);
  return Vertex(vec4f(ndc.x,ndc.y*g.targetSize.z,0.,1.),aPosition*g.frame.zw*g.inputSize.zw);
}
${noiseWGSL}
fn pixel(uv:vec2f)->vec4f {
  return textureSample(uTexture,uSampler,clamp(uv,g.limits.xy,g.limits.zw));
}
@fragment fn mainFragment(@location(0) uv:vec2f) -> @location(0) vec4f {
  let d=g.inputSize.zw;
  let light=paintUniforms.uLight;
  let c=pixel(uv);
  let nearby=0.25*(pixel(uv+vec2f(d.x,0.))+pixel(uv-vec2f(d.x,0.))+
                    pixel(uv+vec2f(0.,d.y))+pixel(uv-vec2f(0.,d.y)));
  let grain=lfHash(floor(uv*g.inputSize.xy));
  let rim=clamp(4.*abs(c.a-nearby.a)+length(c.rgb-nearby.rgb),0.,1.);
  return ${expr(pass,true)};
}`
}
