import { Application, RendererType } from 'pixi.js'
import type { Container } from 'pixi.js'
import type { Rng } from '@liveflora/core-rng'
import type { Theme, RecipeV1, Stroke, HybridRules } from '@liveflora/core-recipe'
import type { AudioEventMap } from '@liveflora/core-audio'
import { FpsMeter,QUALITY } from './motion'
import type { FlowField,Quality } from './motion'
export * from './motion'
export * from './noise'
export * from './paint'
export * from './shaders'

export interface ThemePlugin<T> {
  id:Theme
  species:readonly string[]
  generateTopology(recipe:RecipeV1,rng:Rng):T
  buildDisplayObject(topology:T,style:RecipeV1['style']):Container
  paintBrush(stroke:Stroke):void
  applyDayNight(t:number):void
  physicsStep(dt:number,field:FlowField):void
  audioMap:AudioEventMap
  hybridRules:HybridRules
  destroy?():void
}
export class PluginRegistry {
  private plugins=new Map<Theme,ThemePlugin<unknown>>()
  register<T>(plugin:ThemePlugin<T>){
    if(this.plugins.has(plugin.id)) throw new Error('插件重复注册 '+plugin.id)
    this.plugins.set(plugin.id,plugin)
    return ()=>{this.plugins.delete(plugin.id)}
  }
  get(id:Theme){
    const plugin=this.plugins.get(id)
    if(!plugin) throw new Error('尚未注册 '+id+' 插件')
    return plugin
  }
}

export interface EngineOptions {
  backend?:'webgl'|'webgpu'
  quality?:Quality
  resizeTo?:HTMLElement
  onResize?:(width:number,height:number)=>void
}
export async function createEngine(canvas:HTMLCanvasElement,options:EngineOptions={}) {
  const app=new Application()
  const quality=options.quality ?? 'medium'
  const host=options.resizeTo ?? canvas.parentElement ?? canvas
  const resolution=()=>Math.min(devicePixelRatio || 1,QUALITY[quality].dpr)
  await app.init({canvas,preference:options.backend ?? 'webgl',preferWebGLVersion:2,
    resolution:resolution(),autoDensity:true,backgroundAlpha:0,antialias:true,autoStart:false,
    width:Math.max(1,host.clientWidth),height:Math.max(1,host.clientHeight)})
  const backend=app.renderer.type===RendererType.WEBGPU?'webgpu':'webgl'
  const fps=new FpsMeter()
  const resize=()=>{
    const w=Math.max(1,host.clientWidth), h=Math.max(1,host.clientHeight)
    app.renderer.resize(w,h,resolution())
    options.onResize?.(w,h)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(host)
  window.addEventListener('resize',resize)
  app.ticker.add(ticker=>{
    if(app.renderer.resolution!==resolution()) resize()
    fps.tick(ticker.elapsedMS/1000)
  })
  const visibility=()=>document.hidden?app.stop():app.start()
  document.addEventListener('visibilitychange',visibility)
  resize()
  visibility()
  return {app,backend,quality,fps,resize,
    snapshot(){
      app.render()
      const c=document.createElement('canvas')
      c.width=canvas.width
      c.height=canvas.height
      c.getContext('2d')!.drawImage(canvas,0,0)
      return c
    },
    destroy(){
      observer.disconnect()
      window.removeEventListener('resize',resize)
      document.removeEventListener('visibilitychange',visibility)
      app.destroy({removeView:false},{children:true})
    }}
}
export type Engine=Awaited<ReturnType<typeof createEngine>>
