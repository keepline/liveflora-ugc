import {useEffect,useRef,useState} from 'react'
import type {RefObject,PointerEvent as ReactPointer} from 'react'
import {useStore} from 'zustand'
import {Brush,Check,CloudSun,Copy,FolderOpen,GitFork,Moon,PenLine,Redo2,Share2,Sun,Undo2,Volume2,VolumeX,Wind} from 'lucide-react'
import {cross,remix,recipeId,attribution} from '@liveflora/core-recipe'
import type {RecipeV1,Theme} from '@liveflora/core-recipe'
import {decodeRecipe,encodeRecipe,readHash,writeHash} from '@liveflora/core-share'
import {AudioEngine,defaultAudioMap} from '@liveflora/core-audio'
import {Workspace,Button,CreationBar,Slider,AdvancedPane,SharePanel,Attribution,Toaster,toast,
  Dialog,DialogContent,Tabs,TabsList,TabsTrigger,TabsContent,Tooltip} from '@liveflora/ui-kit'
import type {Action} from '@liveflora/ui-kit'
import {mountScene} from './plugin'
import type {Scene} from './plugin'
import {audioMap,hybridRules} from './rules'
import {sampleRecipe} from './sample'
import {studioStore} from './store'
import '@liveflora/ui-kit/styles.css'
import './studio.css'

const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
type Store=ReturnType<typeof studioStore>
function Viewport({store,scene,paint,enabled}:{store:Store;scene:RefObject<Scene|null>;paint:(e:ReactPointer<HTMLCanvasElement>,x:number,y:number)=>void;enabled:boolean}) {
  const ref=useRef<HTMLCanvasElement>(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    let gone=false
    let unsub:(()=>void)|undefined
    const element=ref.current!
    mountScene(element,store.getState().recipe).then(mounted=>{
      if(gone){mounted.destroy();return}
      scene.current=mounted
      mounted.sync(store.getState().recipe)
      unsub=store.subscribe(({recipe})=>mounted.sync(recipe))
    }).catch(e=>setError('画布初始化失败 · '+e.message))
    return ()=>{gone=true;unsub?.();scene.current?.destroy();scene.current=null}
  },[store,scene])
  function point(e:ReactPointer<HTMLCanvasElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
    scene.current?.disturb(x,y)
    const start=e.pointerType==='mouse' ? 'pointerdown':'pointerup'
    if(e.type===start && e.button===0 && x>=0 && x<=1 && y>=0 && y<=1) paint(e,x,y)
  }
  return <div className="lf-viewport">
    <canvas aria-label="团簇画布" data-paint={enabled} ref={ref} onPointerMove={point} onPointerDown={point} onPointerUp={point}/>
    {error && <p role="alert">{error}</p>}
  </div>
}

function Logo(){
  return <svg className="studio-mark" viewBox="-24 -24 48 48" aria-hidden="true">
    {Array.from({length:8},(_,i)=><ellipse key={i} rx="5.4" ry="10" cy="-11" fill="currentColor" transform={'rotate('+i*45+')'}/>)}
    <circle r="5" fill="var(--lf-surface)"/>
  </svg>
}
const percent=(v:number)=>Math.round(v*100)
function Control({label,value,onChange,unit='%'}:{label:string;value:number;onChange:(n:number)=>void;unit?:string}){
  return <div className="studio-control">
    <div className="lf-row"><span>{label}</span><output>{percent(value)}{unit}</output></div>
    <Slider label={label} min={1} max={100} step={1} value={[percent(value)]} onValueChange={([n])=>onChange(n/100)}/>
  </div>
}
function fromHash(theme:Theme){
  const hash=readHash()
  const result=hash?decodeRecipe(hash):null
  if(result?.ok && result.recipe.species==='cluster') return result.recipe
  return sampleRecipe(theme)
}

export function Example({theme}:{theme:Theme}){
  const [store]=useState(()=>studioStore(fromHash(theme)))
  const {recipe:r,put,undo,redo,back,forward}=useStore(store)
  const [audio]=useState(()=>new AudioEngine())
  const scene=useRef<Scene|null>(null)
  const [mode,setMode]=useState<'share'|'import'|null>(null)
  const [editing,setEditing]=useState(false)
  const [painting,setPainting]=useState(true)
  const [sound,setSound]=useState(false)
  useEffect(()=>{document.documentElement.dataset.theme=r.theme},[r.theme])
  const [color,setColor]=useState(0)
  const [radius,setRadius]=useState(.38)
  const [pigment,setPigment]=useState(.72)
  const [planted,setPlanted]=useState<RecipeV1|null>(null)
  const [tab,setTab]=useState('paint')
  const time=percent(r.daynight.time ?? .5)
  const minutes=Math.round(time*14.4)%1440
  const selected=Math.min(color,r.palette.length-1)
  const name=r.lineage.name || r.species
  const id=recipeId(r)
  const restore=(next:RecipeV1)=>{
    if(next.species!=='cluster') throw Error('示例仅支持团簇配方')
    put(next)
    setColor(0)
    writeHash(next)
  }
  useEffect(()=>{
    const load=()=>{
      const code=readHash()
      if(!code)return
      const result=decodeRecipe(code)
      if(!result.ok) toast.error(result.error)
      else if(result.recipe.species!=='cluster') toast.error('示例仅支持团簇配方')
      else put(result.recipe,false)
    }
    load()
    addEventListener('hashchange',load)
    return ()=>{removeEventListener('hashchange',load);void audio.destroy()}
  },[store,audio,put])
  useEffect(()=>{audio.configure(r,{...defaultAudioMap,...audioMap})},[audio,r.seed,r.audio.pitch,r.audio.gain])
  const unlock=async(event:Event)=>{
    if(!sound && audio.state!=='locked')return
    try {
      if(await audio.unlock(event)){audio.setMuted(false);setSound(true)}
    }catch{toast.error('浏览器暂时无法开启声音')}
  }
  const paint=async(e:ReactPointer<HTMLCanvasElement>,x:number,y:number)=>{
    if(!painting)return
    try{
      const next={...r,strokes:[...r.strokes,{x,y,r:.012+radius*.115,color:selected,pigment,t:r.strokes.length}]}
      encodeRecipe(next)
      put(next)
      await unlock(e.nativeEvent)
      audio.emit('drip')
    }catch{toast.error('配方已满，请先撤销部分点染')}
  }
  function act(action:Action){
    try{
      if(action==='brush'){setPainting(!painting);setTab('paint')}
      if(action==='share')setMode('share')
      if(action==='reroll'){put(sampleRecipe(r.theme,newSeed()));setColor(0)}
      if(action==='plant'){
        localStorage.setItem('liveflora-'+r.theme,encodeRecipe(r))
        setPlanted(r);writeHash(r);audio.emit('bloom');toast.success('已种下，可作为杂交亲本')
      }
      if(action==='remix'){
        const next=remix(r,{style:{...r.style,size:1-(r.style.size ?? .6)},name:name.slice(0,38)+' · Remix'},'我')
        put(next);toast.success('已保留原作署名')
      }
      if(action==='cross'){
        const parent=planted && planted.theme===r.theme && recipeId(planted)!==id ? planted:sampleRecipe(r.theme,newSeed())
        const next=cross(r,parent,newSeed(),hybridRules)
        next.lineage={...next.lineage,author:'我',name:'双生花簇'}
        put(next);setTab('lineage')
        toast.success('已与「'+parent.lineage.name+'」杂交')
      }
    }catch(e){toast.error((e as Error).message)}
  }
  useEffect(()=>{
    try {
      const saved=decodeRecipe(localStorage.getItem('liveflora-'+r.theme) ?? '')
      if(saved.ok)setPlanted(saved.recipe)
    } catch { /* Session-only editing still works without storage. */ }
  },[r.theme])
  const stage=<div className="studio-stage" data-id={id} data-seed={r.seed} data-strokes={r.strokes.length}>
    <Viewport store={store} scene={scene} enabled={painting} paint={paint}/>
    <div className="studio-title" data-dark={time<25||time>75}>
      <button onClick={()=>setEditing(true)} aria-label="编辑作品信息">{name}<PenLine/></button>
      <button className="studio-seed" onClick={async()=>{
        try{await navigator.clipboard.writeText(String(r.seed));toast.success('已复制种子')}catch{toast.error('请手动记录种子')}
      }} aria-label="复制种子">SEED · {r.seed} <Copy/></button>
    </div>
    <div className="studio-undo">
      <Tooltip text="撤销"><Button variant="ghost" aria-label="撤销" disabled={!undo.length} onClick={back}><Undo2/></Button></Tooltip>
      <Tooltip text="重做"><Button variant="ghost" aria-label="重做" disabled={!redo.length} onClick={forward}><Redo2/></Button></Tooltip>
    </div>
    <div className="studio-dock"><CreationBar active={painting?'brush':undefined} onAction={act}/></div>
  </div>
  const controls=<aside className="studio-sidebar">
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="studio-tabs"><TabsTrigger value="paint"><Brush/>创作</TabsTrigger>
        <TabsTrigger value="lineage"><GitFork/>谱系</TabsTrigger></TabsList>
      <TabsContent value="paint">
        <section>
          <div className="lf-row"><h3>点染色</h3><code>{r.palette[selected]}</code></div>
          <div className="studio-swatches">{r.palette.map((hex,i)=>
            <button key={i} aria-label={'颜料 '+(i+1)} aria-pressed={selected===i} style={{backgroundColor:hex,color:hex}}
              onClick={()=>{setColor(i);setPainting(true)}}>{selected===i && <Check/>}</button>)}</div>
          <Control label="笔触大小" value={radius} onChange={setRadius}/>
          <Control label="颜料浓度" value={pigment} onChange={setPigment}/>
        </section>
        <section>
          <h3><CloudSun/>环境</h3>
          <div className="studio-control">
            <div className="lf-row"><span>昼夜</span><output>{String(Math.floor(minutes/60)).padStart(2,'0')}:{String(minutes%60).padStart(2,'0')}</output></div>
            <div className="studio-clock">
              <button aria-label="午夜" onClick={()=>put({...r,daynight:{...r.daynight,time:0}})}><Moon/></button>
              <Slider label="昼夜" min={0} max={100} step={1} value={[time]} onValueChange={([t])=>put({...r,daynight:{...r.daynight,time:t/100}})}/>
              <button aria-label="正午" onClick={()=>put({...r,daynight:{...r.daynight,time:.5}})}><Sun/></button>
            </div>
          </div>
          <div className="studio-wind"><Wind/><Control label="风力" value={r.physics.wind ?? .37} onChange={wind=>put({...r,physics:{...r.physics,wind}})}/></div>
        </section>
        <AdvancedPane values={{花冠:r.style.size ?? .6,疏密:r.topology.density ?? .7,舒展:r.topology.spread ?? .5,音高:r.audio.pitch ?? .5}}
          onChange={v=>put({...r,style:{...r.style,size:v.花冠},topology:{...r.topology,density:v.疏密,spread:v.舒展},audio:{...r.audio,pitch:v.音高}})}/>
      </TabsContent>
      <TabsContent value="lineage">
        <section><h3>作品署名</h3><Attribution lineage={r.lineage}/>
          <code>{id}</code>{r.lineage.remixOf && <p>来自 {r.lineage.remixOf}</p>}
          {r.lineage.parents.length>0 && <p data-testid="parents">亲本 {r.lineage.parents.join(' × ')}</p>}</section>
        <section><h3>已种下</h3>
          {planted?<><p>{planted.lineage.name} · {attribution(planted.lineage)}</p>
            <Button onClick={()=>restore(planted)}>载入亲本</Button></>:<p>种下作品后，再选另一株进行杂交。未种下时将随机选择亲本。</p>}</section>
      </TabsContent>
    </Tabs>
  </aside>
  return <div className="studio" data-theme={r.theme}>
    <header className="studio-header">
      <div className="studio-brand"><Logo/>LiveFlora<span>活植工坊</span></div>
      <div className="studio-actions">
        <Button variant="ghost" aria-label={sound?'静音':'开启声音'} onClick={async e=>{
          if(sound){audio.setMuted(true);setSound(false)}
          else {const ok=await audio.unlock(e.nativeEvent);if(ok){audio.setMuted(false);setSound(true);audio.emit('bubble')}}
        }}>{sound?<Volume2/>:<VolumeX/>}</Button>
        <Button onClick={()=>setMode('import')}><FolderOpen/>导入</Button>
        <Button className="studio-share" variant="primary" onClick={()=>setMode('share')}><Share2/>分享</Button>
      </div>
    </header>
    <main><Workspace scene={stage} controls={controls}/></main>
    <SharePanel mode={mode} recipe={r} onClose={()=>setMode(null)} onRestore={restore}
      capture={()=>{if(!scene.current)throw Error('请等待画布初始化');return scene.current.capture()}}/>
    <Dialog open={editing} onOpenChange={setEditing}><DialogContent title="作品信息">
      <form onSubmit={e=>{
        e.preventDefault()
        const form=new FormData(e.currentTarget)
        const title=String(form.get('title')).trim(),author=String(form.get('author')).trim()
        if(!title||!author)return toast.error('请填写名称与署名')
        try {put({...r,lineage:{...r.lineage,name:title,author}});setEditing(false)}
        catch{toast.error('名称或署名无效，或配方已满')}
      }}>
        <label>作品名<input name="title" required maxLength={48} defaultValue={name}/></label>
        <label>作者<input name="author" required maxLength={32} defaultValue={r.lineage.author}/></label>
        <Button type="submit" variant="primary">保存</Button>
      </form></DialogContent></Dialog>
    <Toaster position="top-center" duration={1800}/>
  </div>
}
