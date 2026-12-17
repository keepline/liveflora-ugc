import {useEffect,useRef,useState} from 'react'
import {ArrowDownToLine,BookMarked,Check,ChevronDown,Download,Droplets,Flower2,GitFork,Hash,Leaf,Plus,Save,Shuffle,Sprout,Trash2,Upload,Wind} from 'lucide-react'
import {AdvancedPane,Attribution,Button,SceneLinkButton,Slider,Switch,toast} from '@liveflora/ui-kit'
import type {Group,RecipeV1} from '@liveflora/core-recipe'
import {colors,species,topology,fresh,type Kind} from './recipe'
import {flower} from './painting'
import {gardenFile,gardenScene,readGarden} from './scene'
import {addPlant,changeLight,collect,doRemix,edit,fillBed,light,menu,message,openGarden,openWork,removePlant,reroll,safely,set,state,useStudio} from './store'

export function Sample({recipe}:{recipe:RecipeV1}){
  const host=useRef<HTMLCanvasElement>(null)
  const {species:kind,seed}=recipe, tint=recipe.style.tint
  useEffect(()=>{
    const c=host.current!.getContext('2d')!
    const h=topology(recipe).heads[0]
    const {ctx}=flower(h,recipe,.39,0)
    c.clearRect(0,0,96,96)
    c.drawImage(ctx.canvas,-8,-7,112,112)
  },[kind,seed,tint,recipe.palette.join()])
  return <canvas ref={host} width={96} height={96} aria-hidden/>
}

const defaults={hydrangea:fresh(),lotus:fresh('lotus')}
function Seed({r}:{r:RecipeV1}){
  const [value,change]=useState(String(r.seed))
  useEffect(()=>change(String(r.seed).padStart(4,'0')),[r.seed])
  const apply=()=>{
    if(!/^\d{1,10}$/.test(value)||+value>0xffffffff) {
      change(String(r.seed))
      toast.error('请输入 0 至 4294967295 的整数')
    }else if(+value!==r.seed) safely(()=>edit({seed:+value,strokes:[]},{future:[]}))
  }
  return <>
    <div className="kinds">
      {(Object.keys(species) as Kind[]).map(id=><button key={id} aria-pressed={r.species===id}
        onClick={()=>{if(id!==r.species)reroll(undefined,id)}}>
        <Sample recipe={defaults[id]}/>{species[id]}{r.species===id&&<Check/>}
      </button>)}
    </div>
    <div className="seed"><label><Hash/>种子<input aria-label="种子" inputMode="numeric" value={value}
      onChange={e=>change(e.target.value)} onBlur={apply} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>
      <Button variant="ghost" onClick={()=>reroll()}><Shuffle/>换一组</Button>
    </div>
  </>
}

export function Palette(){
  const {r,color}=useStudio()
  return <div className="palette">{r.palette.map((hex,i)=>
    <button key={i} aria-pressed={i===color} aria-label={colors[i]} onClick={()=>set({color:i,tool:'ink'})}>
      <i style={{backgroundColor:hex,rotate:(i*67)+'deg'}}/><span>{colors[i]}</span>
    </button>)}</div>
}
const labels:Record<Group,Record<string,string>>={
  topology:{size:'花球大小',density:'小花密度',leaf:'叶片形态',bend:'枝干弯曲',form:'品类花型'},
  style:{width:'笔触粗细',wet:'干湿程度',bleed:'洇色半径',ink:'墨色浓度',tint:'花青至胭脂'},
  physics:{wind:'风力',elasticity:'枝叶弹性'},daynight:{time:'昼夜',lamp:'灯笼'},
  audio:{pitch:'落墨音高',gain:'音效增益',ambience:'风声虫鸣'},
}
function Parameter({group,id}:{group:Group,id:string}){
  const r=useStudio(s=>s.r)
  const [preview,setPreview]=useState<number>()
  const lighting=useStudio(light)
  const value=preview??Math.round((group==='daynight'?lighting[id as 'time'|'lamp']:r[group][id])*100)
  const heavy=group==='style'||id==='elasticity'
  function apply(v:number){
    setPreview(undefined)
    safely(()=>group==='daynight'?changeLight({[id]:v/100}):edit({[group]:{...state().r[group],[id]:v/100}}))
  }
  return <div className="parameter">
    <span>{labels[group][id]}</span>
    <Slider label={labels[group][id]} value={[value]} max={100} step={1}
      onValueChange={([v])=>heavy?setPreview(v):apply(v)}
      onValueCommit={([v])=>{if(heavy)apply(v)}} onPointerCancel={()=>setPreview(undefined)}/>
    <output>{value}</output>
  </div>
}
export function Lighting(){
  const {auto}=useStudio()
  const {lamp}=useStudio(light)
  return <>
    <Parameter group="daynight" id="time"/>
    <div className="flex items-center justify-between gap-3 setting">
      <label>自动循环<Switch aria-label="自动循环" checked={auto} onCheckedChange={auto=>set({auto})}/></label>
      <label>夜灯<Switch aria-label="夜灯" checked={lamp>.5}
        onCheckedChange={v=>safely(()=>changeLight({lamp:+v}))}/></label>
    </div>
  </>
}
function Advanced({r}:{r:RecipeV1}){
  const groups=Object.keys(labels) as Group[]
  const params=groups.flatMap(g=>Object.entries(labels[g]).map(([k,name])=>({g,k,name})))
  return <AdvancedPane values={Object.fromEntries(params.map(({g,k,name})=>[name,r[g][k]]))}
    onChange={values=>safely(()=>{
      const next=structuredClone(state().r)
      for(const {g,k,name} of params)next[g][k]=values[name]
      next.species=next.topology.form>.5?'lotus':'hydrangea'
      edit(next,{auto:false})
    })}/>
}
function EditorControls(){
  const {r}=useStudio()
  const [tab,choose]=useState(0)
  return <>
    <div className="settings">
      <section>
        <h3><Flower2/>花种</h3>
        <Seed r={r}/>
      </section>
      <section>
        <h3><Droplets/>一滴入花<small>选色后，轻点或拖动画布</small></h3>
        <Palette/>
      </section>
      <section>
        <div className="switcher">
          <button aria-pressed={!tab} onClick={()=>choose(0)}><Leaf/>笔墨</button>
          <button aria-pressed={!!tab} onClick={()=>choose(1)}><Wind/>风与昼夜</button>
        </div>
        {!tab?['width','wet','bleed','ink'].map(id=><Parameter group="style" key={id} id={id}/>):<>
          <Parameter group="physics" id="wind"/><Parameter group="physics" id="elasticity"/><Lighting/>
        </>}
        <Advanced r={r}/>
      </section>
    </div>
    <div className="buttons">
      <Button onClick={()=>menu('save')}><Save/>保存</Button>
      <Button variant="primary" onClick={()=>safely(()=>addPlant())}><Sprout/>种入庭院</Button>
    </div>
  </>
}

type GardenProps={pause:()=>void}
function currentGarden(pause:()=>void){
  if(state().auto)pause()
  return {plants:state().plants,...state().gardenLight}
}
function saveGarden(pause:()=>void){
  const data=gardenFile(currentGarden(pause))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}))
  a.download='花间集-庭院.ls1';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
async function loadGarden(file:File){
  try{
    if(file.size>256*1024)throw Error('花圃文件过大')
    openGarden(readGarden(await file.text()))
    toast.success('已打开庭院，点选花株即可采种')
  }catch(e){toast.error(message(e))}
}
function GardenControls({pause}:GardenProps){
  const {r,plants,selected,natural,placing}=useStudio()
  const active=plants[selected]?.recipe
  const file=useRef<HTMLInputElement>(null)
  return <div className="settings garden">
    <section>
      <h3><Sprout/>我的庭院<small>{plants.length} 株</small></h3>
      <div className="switcher">{[false,true].map(v=><button key={+v} aria-pressed={v===natural}
        onClick={()=>set({natural:v})}>{v?'自然变体':'同株复制'}</button>)}</div>
      <div className="sample"><Sample recipe={r}/><div><small>待种花株</small><b>{r.lineage.name}</b></div>
        <button onClick={()=>menu('library')}>换花<ChevronDown/></button></div>
      <div className="pair">
        <Button variant="primary" onClick={()=>set({placing:!placing})}><Plus/>{placing?'取消摆放':'选位置'}</Button>
        <Button onClick={fillBed}>铺满 20 株</Button>
      </div>
      <button className="link" onClick={()=>safely(()=>addPlant())}>自动摆放一株</button>
    </section>
    {active&&<section>
      <h3><Leaf/>采种<small>点选庭院中的花株</small></h3>
      <div className="sample"><Sample recipe={active}/><div><b>{active.lineage.name}</b>
        <small>第 {selected+1} 株 · {active.seed}</small></div>
        <button aria-label="移除选中花株" onClick={removePlant}><Trash2/></button></div>
      <Attribution lineage={active.lineage}/>
      <div className="pair">
        <Button onClick={()=>{if(collect(active))toast.success('已采种，收入作品集')}}><BookMarked/>采种</Button>
        <Button onClick={()=>safely(()=>doRemix(active))}><GitFork/>Remix</Button>
      </div>
      <button className="link" onClick={()=>openWork(active)}>打开选中作品</button>
    </section>}
    <section><Lighting/></section>
    <section>
      <h3><ArrowDownToLine/>场景配方</h3>
      <div className="pair">
        <Button onClick={()=>safely(()=>saveGarden(pause))}><Download/>导出花圃</Button>
        <Button onClick={()=>file.current?.click()}><Upload/>打开花圃</Button>
      </div>
      <SceneLinkButton scene={()=>gardenScene(currentGarden(pause))}/>
      <input hidden type="file" accept=".ls1,.txt,.json,text/plain,application/json" ref={file} onChange={e=>{
        const f=e.target.files?.[0];e.target.value=''
        if(f)void loadGarden(f)
      }}/>
    </section>
  </div>
}
export function Controls({pause}:GardenProps){
  const garden=useStudio(s=>s.garden)
  return <aside>{garden?<GardenControls pause={pause}/>:<EditorControls/>}</aside>
}
