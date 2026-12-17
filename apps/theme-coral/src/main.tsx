import { createRoot } from 'react-dom/client'
import { useEffect,useRef,useState } from 'react'
import type { ReactNode } from 'react'
import { AdvancedPane, Attribution, Button, Dialog, DialogContent, SceneLinkButton, SharePanel, Slider, Toaster, Workspace, toast } from '@liveflora/ui-kit'
import { BookOpen, Bookmark, Check, ChevronRight, Copy, Dna, Download, Droplets, GitFork, Maximize2, Minimize2, MoonStar, Pause, PencilLine, Play, Plus, Redo2, ScanLine, Share2, Shuffle, Sun, Sunset, Trash2, Undo2, Upload, Volume2, VolumeX, Waves, Sparkles, Layers3, Hand, Star } from 'lucide-react'
import { recipeId } from '@liveflora/core-recipe'
import { scanImage } from '@liveflora/core-share'
import { anatomy,createWork,grassColors,kinds,leafCount,rarity } from './genes'
import type { Kind,Work } from './genes'
import { dye, illustrate } from './illustrate'
import { actions,attempt,useStudio } from './store'
import { lagoon } from './lagoon'
import type { Lagoon } from './lagoon'
import { limit,reefCode,reefScene } from './reef'
import '@liveflora/ui-kit/styles.css'
import './studio.css'

document.documentElement.dataset.theme='coral'
type Modal='name'|'library'|'cross'|'share'|'import'|'scene'|null
type Open=(v:Modal)=>void
const get=useStudio.getState,set=useStudio.setState
const previews={jelly:createWork('jelly',24816),branch:createWork('branch',24816),anemone:createWork('anemone',24816)}
let sea:Lagoon|undefined

function Brand(){
  return <div className="brand">
    <svg viewBox="0 0 44 46" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 22C1 12 12 3 22 3s21 9 17 19c-7-5-10 4-17 0s-11 4-17 0Z" fill="#66F7DD22"/>
      <path d="M10 23c5 6-6 8-2 14m8-13c6 8-6 10-1 18m8-18c4 6-4 9 1 14m5-14c8 6-5 10 2 17m4-20c8 5-1 9 3 14M11 15c1-4 5-6 8-6"/>
      <circle cx="28" cy="13" r="1" fill="currentColor"/>
    </svg><div>潮光工坊<small>TIDELUME</small></div>
  </div>
}
function Thumb({work}:{work:Work}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const canvas=ref.current!,ctx=canvas.getContext('2d')!
    const shape=illustrate(work,anatomy(work),200)
    const art=work.strokes.length?dye(shape,work,work.strokes):shape
    ctx.clearRect(0,0,160,160);ctx.shadowColor=work.palette[0];ctx.shadowBlur=10
    const scale=work.species==='jelly'?1.22:1.05
    ctx.globalAlpha=1-work.style.transparency*.4
    ctx.drawImage(art,80-80*scale,80-80*scale,160*scale,160*scale)
  },[work])
  return <canvas ref={ref} width={160} height={160} className="thumb" aria-hidden/>
}
function Icon({title,click,disabled,children}:{title:string,click:()=>void,disabled?:boolean,children:ReactNode}){
  return <button type="button" className="icon" title={title} aria-label={title} disabled={disabled} onClick={click}>{children}</button>
}
function Range({name,value,change}:{name:string,value:number,change:(x:number)=>void}){
  return <label className="range"><span>{name}<output>{Math.round(100*value)}%</output></span>
    <Slider label={name} min={0} max={100} step={1} value={[Math.round(100*value)]} onValueChange={([v])=>attempt(()=>change(v/100))}/>
  </label>
}
function Tide(){
  const {view,auto,work,reef}=useStudio()
  const time=view==='reef'?reef.time:work.daynight.time
  const move=(t:number)=>attempt(()=>actions.time(t))
  return <section className="tide">
    <h3>潮汐昼夜<button aria-pressed={auto} onClick={()=>auto?move(sea?.time()??time):set({auto:true})}>
      {auto?<Pause/>:<Play/>}{auto?'暂停循环':'自动循环'}</button></h3>
    <div className={'hours '+(auto?'playing':'')}>
      <Slider label="潮汐时间" min={0} max={100} value={[Math.round(time*100)]} onValueChange={([v])=>move(v/100)}/>
      <div>
        <Icon title="午夜" click={()=>move(0)}><MoonStar/></Icon><Icon title="晨曦" click={()=>move(.25)}><Sunset/></Icon>
        <Icon title="白天" click={()=>move(.5)}><Sun/></Icon><Icon title="黄昏" click={()=>move(.75)}><Sunset/></Icon>
        <Icon title="夜晚" click={()=>move(1)}><MoonStar/></Icon>
      </div>
    </div>
  </section>
}
function Palette(){
  const {work,color}=useStudio()
  return <div className="palette">{work.palette.map((ink,i)=>
    <button key={i} aria-label={'荧光色 '+(i+1)} aria-pressed={i===color} style={{color:ink}}
      onClick={()=>set({color:i})}><span/></button>)}</div>
}
function Controls(){
  const {work:r,redo,library}=useStudio()
  const saved=library.some(w=>recipeId(w)===recipeId(r))
  const editStyle=(style:Work['style'])=>actions.edit({style:{...r.style,...style}})
  return <aside>
    <div className="fields">
      <section>
        <h3>生物类型</h3>
        <div className="species">{(Object.keys(kinds) as Kind[]).map(kind=>
          <button key={kind} aria-pressed={r.species===kind} onClick={()=>{if(r.species!==kind)attempt(()=>actions.reroll(kind))}}>
            <Thumb work={previews[kind]}/>{kinds[kind]}{r.species===kind&&<Check/>}
          </button>)}</div>
      </section>
      <section className="inks"><h3>荧光点染<span>
        <Icon title="撤销点染" disabled={!r.strokes.length} click={()=>attempt(actions.undo)}><Undo2/></Icon>
        <Icon title="重做点染" disabled={!redo.length} click={()=>attempt(actions.redo)}><Redo2/></Icon>
      </span></h3><Palette/></section>
      <section className="settings">
        <h3>水彩与流动</h3>
        <Range name="透明度" value={r.style.transparency} change={transparency=>editStyle({transparency})}/>
        <Range name="荧光范围" value={r.style.bloom} change={bloom=>editStyle({bloom})}/>
        <Range name="水流弹性" value={r.physics.spring} change={spring=>actions.edit({physics:{spring}})}/>
        <AdvancedPane values={{水彩颗粒:r.style.grain,荧光强度:r.style.intensity,形态:r.topology.form,疏密:r.topology.density,
          延伸:r.topology.reach,纹理:r.topology.pattern,卷曲:r.topology.curl}} onChange={v=>attempt(()=>actions.edit({
          style:{...r.style,grain:v.水彩颗粒,intensity:v.荧光强度},
          topology:{form:v.形态,density:v.疏密,reach:v.延伸,pattern:v.纹理,curl:v.卷曲}
        }))}/>
      </section>
      <Tide/>
    </div>
    <div className="footer">
      <Button title="保存至图鉴" aria-label="保存至图鉴" aria-pressed={saved} onClick={actions.save}><Bookmark fill={saved?'currentColor':'none'}/></Button>
      <Button variant="primary" onClick={()=>attempt(actions.plant)}><Waves/>种入礁盘</Button>
    </div>
  </aside>
}
function GrassControls({work,size,index}:{work:Work,size:number,index:number}){
  const count=leafCount(work)
  return <section>
    <h3>编辑海草<span><Icon title="移除海草" click={()=>attempt(actions.remove)}><Trash2/></Icon></span></h3>
    <Range name="海草高度" value={size} change={size=>actions.site(index,{size})}/>
    <label className="range"><span>叶片数<output>{count} 片</output></span>
      <Slider label="叶片数" min={4} max={16} step={1} value={[count]}
        onValueChange={([v])=>attempt(()=>actions.grass({density:(v-4)/12}))}/></label>
    <Range name="叶片弯曲" value={work.topology.curl} change={curl=>actions.grass({curl})}/>
    <div className="palette grass-colors">{grassColors.map((color,i)=>
      <button key={color} style={{color}} aria-label={'海草颜色 '+(i+1)} aria-pressed={work.palette[0]===color}
        onClick={()=>attempt(()=>actions.grass({color}))}><span/></button>)}</div>
  </section>
}
function ReefControls({open}:{open:Open}){
  const {reef,selected}=useStudio(),site=reef.sites[selected]
  const count=reef.sites.length,grass=site?.work.species==='seagrass'
  return <aside>
    <div className="fields">
      <section><h3>共创礁盘<small>{count} / {limit}</small></h3>
        <p>点选生物或海草，拖动调整位置。可将礁盘口令分享给朋友。</p>
        <div className="row">
          <Button onClick={()=>actions.view('editor')}><Plus/>继续创作</Button>
          <Button disabled={count>=20||grass} onClick={()=>attempt(actions.fill)}>繁衍至 20 株</Button>
        </div>
        <Button className="wide" disabled={count>=limit} onClick={()=>attempt(actions.addGrass)}><Plus/>添加海草</Button>
      </section>
      {grass?<GrassControls work={site.work} size={site.size} index={selected}/>:site&&<section>
        <h3>当前生物<span>
          <Icon title="移除生物" click={()=>attempt(actions.remove)}><Trash2/></Icon></span></h3>
        <div className="selection"><Thumb work={site.work}/><div><b>{site.work.lineage.name}</b><Attribution lineage={site.work.lineage}/></div></div>
        <Range name="个体大小" value={site.size} change={size=>actions.site(selected,{size})}/>
        <Button className="wide" onClick={()=>{actions.open(site.work);open('share')}}><Share2/>分享选中生物</Button>
      </section>}
      <Tide/>
      {count>0&&<section><h3>生物与海草</h3>
        <div className="sites">{reef.sites.map((s,i)=>
          <button key={s.salt} title={s.work.lineage.name+' · '+s.work.lineage.author} aria-pressed={selected===i}
            onClick={()=>set({selected:i})}><i style={{background:s.work.palette[0]}}/>{i+1}</button>)}</div>
      </section>}
    </div>
    <div className="footer"><Button variant="primary" disabled={!count} onClick={()=>open('scene')}><Download/>导出礁盘口令</Button></div>
  </aside>
}

function Stage({open}:{open:Open}){
  const {view,work:r,reef,selected}=useStudio()
  const canvas=useRef<HTMLCanvasElement>(null)
  const [expanded,expand]=useState(false)
  useEffect(()=>{
    let active=true
    lagoon(canvas.current!).then(l=>{if(active)sea=l;else l.destroy()}).catch(e=>{toast.error('画布初始化失败，请检查图形加速');console.error(e)})
    const full=()=>expand(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',full)
    return ()=>{active=false;sea?.destroy();sea=undefined;document.removeEventListener('fullscreenchange',full)}
  },[])
  const editor=view==='editor',site=reef.sites[selected]
  return <main className={view}>
    <canvas aria-label="深海创作画布" ref={canvas}/>
    <div className="identity">
      <h1>{editor?r.lineage.name:'共创礁盘'}
        {editor&&<Icon title="修改名称和署名" click={()=>open('name')}><PencilLine/></Icon>}</h1>
      {editor?<><div className="meta"><span>SEED {String(r.seed).padStart(6,'0')}</span><i/>{r.lineage.author}
        {rarity(r)&&<em><Star/>{rarity(r)} · 稀有</em>}</div>
        {!!r.lineage.credits?.length&&<Attribution lineage={r.lineage}/>}</>:
        <div className="meta">{reef.sites.length} 个生物<i/>{new Set(reef.sites.map(s=>s.work.lineage.author)).size} 位作者</div>}
    </div>
    <div className="full"><Icon title={expanded?'退出全屏':'全屏欣赏'} click={()=>{
      if(expanded)void document.exitFullscreen()
      else void canvas.current?.parentElement?.requestFullscreen()
    }}>{expanded?<Minimize2/>:<Maximize2/>}</Icon></div>
    {expanded?null:editor?<div className="dock">
      <p><Droplets/>点击生物点染荧光<span>·</span>划动水流</p>
      <div className="mobilePalette"><Palette/></div>
      <div className="tools">
        <button onClick={()=>actions.reroll()}><Shuffle/>换一组</button>
        <button onClick={()=>attempt(actions.remix)}><GitFork/>Remix</button>
        <button onClick={()=>open('cross')}><Dna/>基因拼接</button>
        <button className="mobileOnly" onClick={()=>attempt(actions.plant)}><Waves/>种入</button>
      </div>
    </div>:<>
      {site&&<span className="marker" style={{left:site.x*100+'%',top:site.y*100+'%'}}/>}
      <div className="dock"><p><Hand/>{site?'点选并拖动生物或海草':'种入生物，或在面板添加海草'}</p>
        <div className="tools"><button onClick={()=>actions.view('editor')}><Plus/>继续创作</button>
          <button disabled={!site} onClick={()=>open('scene')}><Share2/>分享礁盘</button></div></div>
    </>}
  </main>
}
function Transfer({scene,close}:{scene:boolean,close:()=>void}){
  const [text,update]=useState(''),[error,fail]=useState('')
  const file=useRef<HTMLInputElement>(null)
  const code=scene?reefCode(get().reef):''
  const restore=(action:()=>void)=>{
    try{action();close();toast.success('已还原配方')}catch(e){fail((e as Error).message)}
  }
  return <>
    <p>{scene?'完整口令包含生物、署名和位置，朋友可在「导入」中打开。':'粘贴作品口令、链接或礁盘口令。导入礁盘会替换当前礁盘。'}</p>
    <textarea aria-label={scene?'礁盘口令':'导入口令'} value={scene?code:text} readOnly={scene}
      onChange={e=>update(e.currentTarget.value)} onFocus={e=>{if(scene)e.currentTarget.select()}} rows={5} placeholder="LF1、LS1 或分享链接"/>
    {scene?<div className="row"><SceneLinkButton scene={()=>reefScene(get().reef)}/><Button variant="primary" onClick={async()=>{
      try{await navigator.clipboard.writeText(code);toast.success('礁盘口令已复制')}catch{fail('请选中上方口令手动复制')}
    }}><Copy/>复制礁盘口令</Button></div>:<div className="row">
      <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{
        const f=e.target.files?.[0];e.target.value=''
        if(!f)return
        const result=await scanImage(f)
        if(result.ok)restore(()=>actions.restore(result.recipe))
        else fail(result.error)
      }}/>
      <Button onClick={()=>file.current?.click()}><ScanLine/>识别分享卡</Button>
      <Button variant="primary" onClick={()=>restore(()=>actions.importText(text))}>还原作品</Button>
    </div>}
    {error&&<p role="alert">{error}</p>}
  </>
}
function Collection({cross,close}:{cross:boolean,close:()=>void}){
  const {work:r,library}=useStudio()
  const candidates=library.filter(w=>!cross||w.species===r.species&&recipeId(w)!==recipeId(r))
  const guest=createWork(r.species as Kind,(r.seed^0x4a53)>>>0,'潮光种子库')
  if(cross&&!candidates.some(w=>recipeId(w)===recipeId(guest)))candidates.push(guest)
  const rare=library.filter(rarity).length
  return <>
    <p>{cross?'选择同类亲本与「'+r.lineage.name+'」杂交，有 5% 概率出现稀有荧光。':
      '已收集 '+library.length+' 件 · 稀有 '+rare+' 件。保存、种入、Remix 和杂交的作品会留在本机。'}</p>
    {!cross&&<Button className="wide" onClick={actions.save}><Bookmark/>收藏当前作品</Button>}
    {candidates.map(w=><button className="selection entry" key={recipeId(w)} onClick={()=>{
      if(attempt(()=>cross?actions.cross(w):actions.open(w)))close()
    }}>
      <Thumb work={w}/><div><b>{w.lineage.name}{rarity(w)&&' ✧ 稀有 · '+rarity(w)}</b>
        <Attribution lineage={w.lineage}/></div><span>{cross?'杂交':'打开'}<ChevronRight/></span>
    </button>)}
  </>
}
function App(){
  const {view,work:r,reef}=useStudio()
  const [modal,open]=useState<Modal>(null),[audio,enable]=useState(false)
  const close=()=>open(null)
  useEffect(()=>{
    const restore=()=>attempt(actions.hash)
    restore()
    window.addEventListener('hashchange',restore)
    return ()=>window.removeEventListener('hashchange',restore)
  },[])
  useEffect(()=>{
    if((modal==='share'||modal==='scene')&&get().auto&&sea)attempt(()=>actions.time(sea!.time()))
  },[modal])
  const editor=view==='editor'
  const titles={name:'作品与署名',library:'我的图鉴',cross:'基因拼接',import:'导入配方',scene:'分享共创礁盘'}
  return <>
    <header>
      <Brand/>
      <nav aria-label="工作区">
        <button aria-pressed={editor} onClick={()=>actions.view('editor')}><Sparkles/>创作台</button>
        <button aria-pressed={!editor} onClick={()=>actions.view('reef')}><Layers3/>共创礁盘{!!reef.sites.length&&<small>{reef.sites.length}</small>}</button>
        <button onClick={()=>open('library')}><BookOpen/>我的图鉴</button>
      </nav>
      <div className="actions">
        <button className="icon" aria-label={audio?'关闭声音':'开启声音'} aria-pressed={audio} title={audio?'关闭声音':'开启声音'} onClick={async e=>{
          try{if(sea)enable(await sea.sound.toggle(e.nativeEvent))}catch{toast.error('浏览器未能开启音效')}
        }}>{audio?<Volume2/>:<VolumeX/>}</button>
        <i/>
        <Button aria-label="导入" variant="ghost" onClick={()=>open('import')}><Upload/><span>导入</span></Button>
        <Button aria-label="分享" disabled={!editor&&!reef.sites.length} onClick={()=>open(editor?'share':'scene')}><Share2/><span>分享</span></Button>
      </div>
    </header>
    <div className="workspace">
      <Workspace scene={<Stage open={open}/>} controls={editor?<Controls/>:<ReefControls open={open}/>}/>
    </div>
    <SharePanel mode={modal==='share'?'share':null} recipe={r} capture={()=>sea!.snapshot()} onClose={close} onRestore={actions.restore}/>
    {modal&&modal!=='share'&&<Dialog open onOpenChange={v=>{if(!v)close()}}>
      <DialogContent title={titles[modal]}>
        {(modal==='library'||modal==='cross')&&<Collection cross={modal==='cross'} close={close}/>}
        {(modal==='import'||modal==='scene')&&<Transfer scene={modal==='scene'} close={close}/>}
        {modal==='name'&&<form onSubmit={e=>{
          e.preventDefault()
          const data=new FormData(e.currentTarget)
          if(attempt(()=>actions.rename(String(data.get('name')),String(data.get('author')))))close()
        }}><label>作品名称<input name="name" required defaultValue={r.lineage.name} maxLength={28}/></label>
          <label>你的署名<input name="author" required defaultValue={get().author} maxLength={20}/></label>
          <Button variant="primary" type="submit">保存署名</Button></form>}
      </DialogContent>
    </Dialog>}
    <Toaster theme="dark" position="top-center" duration={2000}/>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
