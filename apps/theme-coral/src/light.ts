import { Filter, GlProgram, GpuProgram, UniformGroup } from 'pixi.js'
import { filterVertex, filterWGSL, noiseGLSL } from '@liveflora/core-engine'

// A shared expression body keeps caustic motion and luminance identical on both backends.
// Parameters: seconds, daylight, sunset warmth, optical centre of the visible water.
const ocean=`
  float time=light.x;
  float day=light.y;
  float dusk=light.z;
  float y=pos.y;
  float x=pos.x-light.w;
  float distance2=x*x*2.6+y*y;
  float column=exp(-distance2*2.8);
  vec2 ray=vec2((x+0.19+dusk*0.28)/(0.59+y*0.76),0.04*time);
  float shaft=lfValue(ray*vec2(12.0,1.0))*0.72+lfValue(ray*vec2(46.0,1.8))*0.28;
  float haze=lfValue(pos*vec2(4.0,5.0)+vec2(time*0.03,0.0));
  float beams=pow(shaft,3.2)*(1.0-y)*(0.42+column);
  vec2 surface=vec2(pos.x*8.0,(y+0.045)/(y+0.42)*12.0);
  vec2 water=surface+0.33*vec2(sin(surface.y*2.7+time*0.48),sin(surface.x*3.1-time*0.39));
  float ridge=abs(lfValue(water*2.2+vec2(time*0.23,0.0))-lfValue(water*2.6+vec2(0.0,time*0.19)));
  float caustic=pow(max(0.0,1.0-4.6*ridge),4.0)*exp(-y*8.6);
  vec3 deep=mix(vec3(0.012,0.034,0.095),vec3(0.017,0.145,0.228),day);
  vec3 hue=mix(vec3(0.024,0.205,0.316),vec3(0.095,0.46,0.51),day);
  vec3 lightColor=mix(vec3(0.22,0.82,0.98),vec3(0.99,0.52,0.29),dusk);
  vec3 sea=deep+hue*(column*0.78+(1.0-y)*0.28+haze*0.18);
  vec3 color=mix(sea,vec3(0.16,0.07,0.19)+vec3(0.63,0.23,0.12)*column,dusk*0.82);
  vec3 lit=color+lightColor*(beams*(0.33+day*0.29+dusk*0.37)+caustic*(0.07+day*0.25));
  float grain=(lfHash(floor(uv*pixelSize))-0.5)*0.017;
  RESULT vec4(lit+vec3(grain),1.0);
`
const wash=`
  vec2 xy=uv*pixelSize;
  float paper=lfHash(floor(xy))-0.5;
  float flow=lfValue(xy*0.038+vec2(light.x*0.38,-light.x*0.62));
  float streak=lfValue(xy*0.081+vec2(flow,light.x*-0.39));
  vec4 color=pixel(uv+vec2(flow-0.5,streak-0.5)*1.55/pixelSize);
  float luminosity=0.95+light.y*(0.16*paper+0.35*(flow+streak-1.0));
  RESULT vec4(color.rgb*luminosity,color.a);
`
export function lighting(type:'ocean'|'wash'){
  const source=type==='ocean'?ocean:wash
  const fragment=`
    in vec2 vTextureCoord;
    out vec4 finalColor;
    uniform sampler2D uTexture;
    uniform vec4 uLight;
    uniform vec4 uInputClamp;
    uniform vec4 uInputSize;
    uniform vec4 uOutputFrame;
    ${noiseGLSL}
    vec4 pixel(vec2 uv){return texture(uTexture,clamp(uv,uInputClamp.xy,uInputClamp.zw));}
    void main(){
      vec2 uv=vTextureCoord;
      vec2 pixelSize=uInputSize.xy;
      vec2 pos=uv*pixelSize/uOutputFrame.zw;
      vec4 light=uLight;
      ${source.replace('RESULT','finalColor=')}
    }`
  // Reuse the frozen core-v1 filter frame bindings, sampling helper and vertex stage.
  const wgsl=filterWGSL('paper').split('@fragment')[0]+`
    @fragment fn mainFragment(@location(0) uv:vec2f) -> @location(0) vec4f {
      let light=paintUniforms.uLight;
      let pixelSize=g.inputSize.xy;
      let pos=uv*pixelSize/g.frame.zw;
      ${source.replace(/(float|vec[234]) (\w+)=/g,'let $2=').replace(/vec([234])\(/g,'vec$1f(').replace('RESULT','return')}
    }`
  const paintUniforms=new UniformGroup({uLight:{type:'vec4<f32>',value:new Float32Array(4)}})
  const filter=new Filter({
    glProgram:GlProgram.from({name:'coral-'+type,preferredFragmentPrecision:'highp',vertex:filterVertex,fragment}),
    gpuProgram:GpuProgram.from({vertex:{source:wgsl,entryPoint:'mainVertex'},fragment:{source:wgsl,entryPoint:'mainFragment'}}),
    resources:{paintUniforms},
  })
  return {filter,set(t:number,day:number,dusk:number,center:number){
    paintUniforms.uniforms.uLight.set([t,day,dusk,center]);paintUniforms.update()
  }}
}
