import {useEffect,useRef,useState} from 'react'
import {BookOpen,Brush,CloudSun,Dna,Droplet,GitFork,House,Import,Moon,Pause,PenLine,Play,Redo2,Share2,Shuffle,Sprout,Sun,Sunset,Undo2,Volume2,VolumeX,Wind} from 'lucide-react'
import {Button,SharePanel,Toaster,Workspace} from '@liveflora/ui-kit'
import {Controls,Palette} from './Controls'
import { Dialogs } from './Dialogs'
import {activate,mount} from './stage'
import {species,type Kind} from './recipe'
import {addPlant,changeLight,doRemix,light,menu,openGarden,openWork,redo,reroll,safely,set,state,switchView,undo,useStudio} from './store'
import {gardenFromScene} from './scene'
import type {RecipeV1} from '@liveflora/core-recipe'

let stage:Awaited<ReturnType<typeof mount>>|undefined
function Logo(){
  return <div className="logo">
    <svg width="42" height="42" viewBox="-24 -24 48 48" fill="none" stroke="currentColor" strokeWidth="1.5">
      {Array.from({length:5},(_,i)=><g key={i} transform={'rotate('+72*i+')'}>
        <path d="M0 0C-1 -4 -14 -12 -3 -19Q0 -20 0 -22Q0 -20 3 -19C14 -12 1 -4 0 0Z"/>
        <path d="M0 0Q-2 -6 0 -13Q2 -6 0 0Z" fill="currentColor" stroke="none"/>
      </g>)}
      <circle r="3.8" fill="currentColor" stroke="#F9F6EA"/>
    </svg>花间集
  </div>
}
function Header(){
  const {garden,sound,plants,selected}=useStudio()
  function share(){
    if(garden&&plants[selected])openWork(plants[selected].recipe)
    else {
      if(garden)switchView(false)
      if(state().auto)stage?.stopAuto()
    }
    menu('share')
  }
  return <header>
    <Logo/>
    <nav>
      <button aria-current={!garden} onClick={()=>switchView(false)}><Brush/>创作台</button>
      <button aria-current={garden} onClick={()=>switchView(true)}><House/>我的庭院</button>
      <button onClick={()=>menu('library')}><BookOpen/>作品集</button>
    </nav>
    <div className="actions">
      <Button variant="ghost" aria-label={sound?'关闭声音':'开启声音'} onClick={e=>{set({sound:!sound});if(!sound)activate(e.nativeEvent)}}>
        {sound?<Volume2/>:<VolumeX/>}
      </Button>
      <span/>
      <Button variant="ghost" aria-label="导入" onClick={()=>menu('import')}><Import/><b>导入</b></Button>
      <Button variant="primary" aria-label="分享" onClick={share}><Share2/><b>分享</b></Button>
    </div>
  </header>
}
const times=[.28,.5,.725,0]
function SkyTools(){
  const {auto}=useStudio()
  const t=useStudio(light).time
  const active=t<.18||t>.815?3:t<.38?0:t<.64?1:2
  const Icon=[CloudSun,Sun,Sunset,Moon][active]
  return <div className="times rail">
    <Icon/>{['晨','昼','暮','夜'].map((v,i)=><button key={v} aria-pressed={!auto&&active===i}
      onClick={()=>safely(()=>changeLight({time:times[i]}))}>{v}</button>)}
    <button aria-label={auto?'暂停昼夜':'播放昼夜'} onClick={()=>auto?stage?.stopAuto():set({auto:true})}>{auto?<Pause/>:<Play/>}</button>
  </div>
}
function Title({r}:{r:RecipeV1}){
  return <div className="title">
    <button aria-label="修改花名" onClick={()=>menu('save')}><PenLine/>{Array.from(r.lineage.name||'无题').slice(0,7).join('')}</button>
    <div><span>{species[r.species as Kind]}</span><i/>第 {String(r.seed).padStart(4,'0')} 号</div>
    <em>花间</em>
  </div>
}
function Dock(){
  const {r,tool,future,garden,placing}=useStudio()
  if(garden)return <div className="garden-tip rail">{placing?'点一下地面，种下这株花':'点选花株采种，拖动吹起微风'}</div>
  return <div className="dock">
    <div className="mobile-palette rail"><Palette/></div>
    <div className="tools rail">
      <button aria-pressed={tool==='ink'} onClick={()=>set({tool:'ink'})}><Droplet/>点染</button>
      <button aria-pressed={tool==='wind'} onClick={()=>set({tool:'wind'})}><Wind/>拨风</button>
      <i/>
      <button title="撤销" aria-label="撤销" disabled={!r.strokes.length} onClick={()=>safely(undo)}><Undo2/></button>
      <button title="重做" aria-label="重做" disabled={!future.length} onClick={()=>safely(redo)}><Redo2/></button>
    </div>
    <div className="quick">
      <Button onClick={()=>reroll()}><Shuffle/>换一组</Button>
      <Button variant="primary" onClick={()=>safely(()=>addPlant())}><Sprout/>种入庭院</Button>
    </div>
  </div>
}
function Scene(){
  const ref=useRef<HTMLCanvasElement>(null)
  const {r,garden,tool,placing,auto}=useStudio()
  const {time}=useStudio(light)
  const [error,fail]=useState('')
  useEffect(()=>{
    let alive=true
    const canvas=ref.current!
    void mount(canvas).then(s=>{
      if(alive)stage=s
      else s.destroy()
    }).catch(e=>{fail(e.message);console.error(e)})
    return ()=>{alive=false;stage?.destroy();stage=undefined}
  },[])
  return <main className={(!auto&&(time<.245||time>.766)?'night ':'')+(garden?'yard':'')}>
    <div className="viewport"><canvas aria-label={garden?'庭院':'点染画布'} tabIndex={0} ref={ref}
      style={{cursor:garden?placing?'crosshair':'pointer':tool==='ink'?'crosshair':'grab'}}/></div>
    {error&&<p role="alert">画布初始化失败，{error}</p>}
    <SkyTools/>
    {!garden&&<Title r={r}/>}
    <div className="remix rail">
      {!garden&&<button onClick={()=>safely(()=>doRemix())}><GitFork/>Remix</button>}
      <button onClick={()=>menu('cross')}><Dna/>杂交</button>
    </div>
    <Dock/>
  </main>
}

export function App(){
  const {r,menu:mode,garden}=useStudio()
  useEffect(()=>{
    window.addEventListener('pointerdown',activate)
    return ()=>window.removeEventListener('pointerdown',activate)
  },[])
  return <>
    <Header/>
    <div className="studio">
      <Workspace key={garden&&matchMedia('(max-width:760px)').matches?'garden':'studio'} scene={<Scene/>} controls={<Controls pause={()=>stage?.stopAuto()}/>}/>
    </div>
    <SharePanel mode={mode==='share'||mode==='import'?mode:null} recipe={r} onClose={()=>menu(null)}
      onRestore={r=>openWork(r,true)} onRestoreScene={scene=>openGarden(gardenFromScene(scene))} capture={()=>{
        if(!stage||state().garden)throw Error('正在准备花笺，请稍后重试')
        return stage.capture()
      }}/>
    <Dialogs/>
    <Toaster position="top-center" duration={1800}/>
  </>
}
