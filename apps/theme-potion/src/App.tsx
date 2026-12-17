import {useEffect,useRef,useState,useMemo,type CSSProperties,type RefObject} from 'react'
import {BookOpen,Dna,FlaskConical,GitFork,Hand,House,Leaf,Maximize,Minimize,Moon,Pause,PencilLine,Pipette,Play,Redo2,ScanLine,Share2,Shuffle,SlidersHorizontal,Sparkles,Sprout,Sun,Undo2,Volume2,VolumeX} from 'lucide-react'
import {AdvancedPane,Button,CreationBar,Slider,Toaster,Tooltip,Workspace,toast} from '@liveflora/ui-kit'
import {Album,Modals} from './Library'
import {Bottle} from './Bottle'
import {drops,rarity} from './species'
import {applyStroke,edit,plantHere,randomise,restoreHash,rework,safely,set,setTime,undo,useLab,type Page} from './store'
import {world,type World} from './world'
import {Sounds} from './sound'

const pages=[['创作台',FlaskConical],['世界图鉴',BookOpen],['林间温室',House]] as const
function go(page:Page){
  if(page==='林间温室'&&!useLab.getState().garden.length){
    toast('先在创作台「种入温室」，即可生成 20 株自然变体')
    return
  }
  set({page})
}
function Header({sound}:{sound:Sounds}){
  const page=useLab(x=>x.page)
  const [audible,update]=useState(false)
  return <header className="top">
    <button className="brand" onClick={()=>go('创作台')}>
      <span><Bottle index={0} color="#53B286"/><Leaf/></span>灵芽工坊
    </button>
    <nav aria-label="工作区">{pages.map(([name,Icon])=><button key={name} onClick={()=>go(name)}
      aria-current={name===page?'page':undefined}><Icon/>{name}</button>)}</nav>
    <div className="headActions">
      <Button variant="ghost" aria-label={audible?'关闭声音':'开启声音'} onClick={e=>void sound.toggle(e.nativeEvent).then(update).catch(()=>toast.error('声音未能开启'))}>
        {audible?<Volume2/>:<VolumeX/>}</Button>
      <Button className="adopt" onClick={()=>set({modal:'import'})}><ScanLine/>领养</Button>
      {page==='创作台'&&<Button variant="primary" onClick={()=>set({modal:'share'})}><Share2/>分享</Button>}
    </div>
  </header>
}
function Choices(){
  const {drop}=useLab()
  return <div className="choices">{drops.map(([name,color,effect],i)=>
    <Tooltip text={name+' · '+effect} key={name}><button aria-label={name} aria-pressed={drop===i}
      style={{'--potion':color} as CSSProperties} onClick={()=>set({drop:i})}>
      <Bottle color={color} index={i}/>{name}
    </button></Tooltip>)}</div>
}
function Tools(){
  const {draft:{recipe:r},drop}=useLab()
  const {material}=r.style
  const materials=['果冻','玻璃','绒毛']
  const change=(material:number)=>safely(()=>edit({style:{...r.style,material}}))
  return <div className="tools">
    <section>
      <div className="lf-row"><h2><FlaskConical/>魔药调配</h2>
        <button className="interact" aria-pressed={drop===null} onClick={()=>set({drop:drop===null?0:null})}>
          {drop===null?<Pipette/>:<Hand/>}{drop===null?'切换点染':'逗一逗'}</button></div>
      <Choices/>
      <div className="tip">{drop===null?<><Hand/>轻触画面，让小灵物弹起来</>:<><Pipette/>点染灵物或植株，{drops[drop][2]}</>}</div>
    </section>
    <section className="adjust">
      <h2><Sparkles/>灵物材质</h2>
      <div className="materials">{materials.map((name,i)=><button key={name} aria-pressed={Math.round(material*2)===i} onClick={()=>change(i/2)}>
        <i/>{name}</button>)}</div>
      <Slider className="material" max={1} step={.01} label="灵物材质" value={[material]} onValueChange={([v])=>change(v)}/>
      <div className="lf-row spring"><h3>弹性</h3><span>{Math.round(r.physics.bounce*100)}%</span></div>
      <Slider max={1} step={.01} value={[r.physics.bounce]} label="弹性" onValueChange={([bounce])=>safely(()=>edit({physics:{...r.physics,bounce}}))}/>
      <AdvancedPane values={{风力:r.physics.wind,夜游高度:r.daynight.lift,音高:r.audio.pitch,环境音:r.audio.ambience}}
        onChange={v=>safely(()=>edit({physics:{...r.physics,wind:v.风力},daynight:{...r.daynight,lift:v.夜游高度},
          audio:{...r.audio,pitch:v.音高,ambience:v.环境音}}))}/>
    </section>
    <section className="actions">
      <div><Button onClick={()=>safely(rework)}><GitFork/>Remix</Button>
        <Button onClick={()=>set({modal:'cross'})}><Dna/>杂交</Button></div>
      <Button onClick={()=>safely(plantHere)}><Sprout/>种入温室</Button>
      <Button variant="primary" onClick={()=>set({modal:'edit'})}><BookOpen/>录入图鉴</Button>
    </section>
  </div>
}
function Clock({api}:{api:RefObject<World|null>}){
  const {auto,draft:{recipe:r}}=useLab()
  const manual=(time:number)=>safely(()=>setTime(time))
  return <div className="timebar paper">
    <button aria-label="正午" onClick={()=>manual(.5)}><Sun/></button>
    <input aria-label="昼夜" type="range" min="0" max="1" step=".001" defaultValue={r.daynight.time} onInput={e=>manual(Number(e.currentTarget.value))}/>
    <button aria-label="午夜" onClick={()=>manual(1)}><Moon/></button>
    <span data-time="">12:00</span>
    <button aria-label={auto?'暂停循环':'自动循环'} onClick={()=>auto?manual(api.current?.current()??.5):set({auto:true})}>
      {auto?<Pause/>:<Play/>}</button>
  </div>
}
function Specimen({api,sound,garden}:{api:RefObject<World|null>;sound:Sounds;garden:boolean}){
  const {draft,drop,redo,auto,garden:entries,gardenTime,modal}=useLab(),r=draft.recipe
  const [focus,enlarge]=useState(false)
  const [error,fail]=useState('')
  const ref=useRef<HTMLCanvasElement>(null)
  const scene=useMemo(()=>garden?entries.map(e=>e.recipe):null,[entries,garden])
  const time=garden?gardenTime:r.daynight.time
  const model=useRef({recipe:r,scene,auto,time})
  model.current={recipe:r,scene,auto,time}
  useEffect(()=>{
    let alive=true
    const host=ref.current!.parentElement!
    const update=(t:number)=>{
      const range=host.querySelector<HTMLInputElement>('.timebar input')
      const label=host.querySelector<HTMLElement>('[data-time]')
      if(range&&label){
        const minutes=Math.round(t*1440/10)*10%1440
        range.value=String(t)
        label.textContent=[Math.floor(minutes/60),minutes%60].map(v=>String(v).padStart(2,'0')).join(':')
      }
    }
    void world(ref.current!,sound,update).then(value=>{
      if(!alive)return value.destroy()
      api.current=value
      value.sync(model.current)
    }).catch(e=>fail(String(e)))
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')enlarge(false)}
    window.addEventListener('keydown',key)
    return ()=>{alive=false;api.current?.destroy();api.current=null;window.removeEventListener('keydown',key)}
  },[api,sound])
  useEffect(()=>api.current?.sync(model.current),[api,r,scene,auto,time])
  useEffect(()=>{
    if(auto&&(modal==='share'||modal==='温室')&&api.current)safely(()=>setTime(api.current!.current()))
  },[api,auto,modal])
  return <div className={'stage'+(focus?' focus':'')+(garden?' garden':'')}>
    <canvas aria-label={garden?'温室场景':'共生灵物'} ref={ref} style={{cursor:garden?'default':drop===null?'grab':'crosshair'}}
      onPointerDown={e=>safely(()=>{
        if(e.button!==0)return
        const rect=e.currentTarget.getBoundingClientRect()
        const s=api.current?.touch(e.clientX-rect.left,e.clientY-rect.top,drop)
        if(s)applyStroke(s)
      })}/>
    {error&&<div role="alert">{error}</div>}
    {garden?<div className="identity"><h1>林间温室</h1><p>{entries.length} 个物种 · 20 株自然变体</p></div>:
      <div className="identity">
        <button aria-label="编辑名称" onClick={()=>set({modal:'edit'})}><h1>{r.lineage.name}</h1><PencilLine/></button>
        <p><span><Sparkles/>{rarity(r)}</span><em/>种子 {r.seed}</p>
      </div>}
    <div className="corner paper">
      {!garden&&<><button aria-label="撤销" disabled={!r.strokes.length} onClick={()=>safely(()=>undo())}><Undo2/></button>
        <button aria-label="重做" disabled={!redo.length} onClick={()=>safely(()=>undo(true))}><Redo2/></button><em/></>}
      <button aria-label={focus?'退出全屏':'全屏'} onClick={()=>enlarge(!focus)}>{focus?<Minimize/>:<Maximize/>}</button>
    </div>
    <div className="tray">
      <Clock api={api}/>
      {garden?<Button className="paper" onClick={()=>set({modal:'温室'})}><SlidersHorizontal/>管理与导出</Button>:
        <Button className="paper roll" onClick={()=>safely(randomise)}><Shuffle/>换一组</Button>}
    </div>
    {!garden&&<div className="mobilebar"><CreationBar active={drop!==null?'brush':undefined} onAction={a=>safely(()=>{
      if(a==='brush')set({drop:drop===null?0:null})
      if(a==='reroll')randomise()
      if(a==='remix')rework()
      if(a==='plant')plantHere()
      if(a==='share'||a==='cross')set({modal:a})
    })}/></div>}
  </div>
}
export function App(){
  const page=useLab(x=>x.page)
  const api=useRef<World|null>(null)
  const [sound]=useState(()=>new Sounds())
  useEffect(()=>{
    restoreHash()
    window.addEventListener('hashchange',restoreHash)
    return ()=>{window.removeEventListener('hashchange',restoreHash);sound.destroy()}
  },[sound])
  return <>
    <Header sound={sound}/>
    <main>{page==='创作台'?<Workspace scene={<Specimen api={api} sound={sound} garden={false}/>} controls={<Tools/>}/>:
      page==='世界图鉴'?<Album/>:<Specimen api={api} sound={sound} garden/>}</main>
    <Modals capture={()=>{
      if(!api.current)throw new Error('请等待画面加载')
      return api.current.snapshot()
    }}/>
    <Toaster position="top-center" duration={2000}/>
  </>
}
