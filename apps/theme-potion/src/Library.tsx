import {useEffect,useRef,useState} from 'react'
import {BookOpen,Copy,Dna,Download,ScanLine,X} from 'lucide-react'
import {recipeId,type RecipeV1} from '@liveflora/core-recipe'
import {scanImage} from '@liveflora/core-share'
import {Attribution,Button,Dialog,DialogContent,SceneLinkButton,SharePanel,toast} from '@liveflora/ui-kit'
import {adopt,crossWith,openEntry,record,removePlant,restoreText,safely,set,useLab} from './store'
import {collection,collectionScene,generate,rarity,type Entry} from './species'
import {plant,mound} from './botany'
import {center,face,jelly,pigment} from './spirit'

function Portrait({recipe:r}:{recipe:RecipeV1}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const c=ref.current!.getContext('2d')!,f=generate(r),q=.45
    c.setTransform(q,0,0,q,0,0)
    c.clearRect(0,0,640,640)
    c.drawImage(mound(q),0,0,640,640)
    c.drawImage(plant(r,f.plant,false,q),0,0,640,640)
    c.drawImage(jelly(r,f.spirit,q),140,center-180,360,360)
    c.drawImage(plant(r,f.plant,true,q),0,0,640,640)
    for(const s of r.strokes)c.drawImage(pigment(r,s,q),(s.x-s.r)*640,(s.y-s.r)*640,1280*s.r,1280*s.r)
    c.drawImage(face(f.spirit,true,q),220,center-60,200,120)
  },[r])
  return <canvas width="288" height="288" ref={ref} aria-hidden="true"/>
}
export function Album(){
  const {book}=useLab()
  return <section className="album">
    <div className="lf-row">
      <div><h1>世界图鉴</h1><p>本地发现 · {book.length} 种</p></div>
      <Button disabled={!book.length} onClick={()=>set({modal:'图鉴'})}><Download/>导出图鉴口令</Button>
    </div>
    {!book.length?<div className="empty">
      <BookOpen/><h2>还没有发现物种</h2><p>在创作台命名并录入第一只小灵物，或通过口令领养。</p>
      <Button variant="primary" onClick={()=>set({page:'创作台'})}>去创作</Button>
    </div>:<div className="cards">{book.map(e=>{
      const r=e.recipe
      return <button key={recipeId(r)} onClick={()=>safely(()=>openEntry(e))}>
        <div className="portrait" style={{background:'radial-gradient(ellipse at center, #fffde6,'+r.palette[0]+'66)'}}><Portrait recipe={r}/></div>
        <div className="info"><p>{e.origin} · {rarity(r)}</p>
          <h2>{r.lineage.name}</h2><span>{e.note||'还没有写下观察记录'}</span>
          <Attribution lineage={r.lineage}/>
          {!!r.lineage.parents.length&&<small>双亲 · {r.lineage.parents.join(' × ')}</small>}</div>
      </button>
    })}</div>}
  </section>
}
function RecordForm(){
  const {draft}=useLab()
  const {recipe:r}=draft
  return <form onSubmit={e=>{
    e.preventDefault()
    const fields=new FormData(e.currentTarget)
    safely(()=>record(String(fields.get('title')),String(fields.get('note')),String(fields.get('author'))))
  }}>
    <label>物种名称<input required name="title" maxLength={48} defaultValue={r.lineage.name}/></label>
    <label>一句描述<input name="note" maxLength={100} defaultValue={draft.note} placeholder="它总是躲在花瓣里打盹…"/></label>
    <label>署名<input required name="author" maxLength={32} defaultValue={r.lineage.author}/></label>
    <div><Attribution lineage={r.lineage}/>{r.lineage.parents.length>0&&<p>双亲 · {r.lineage.parents.join(' × ')}</p>}</div>
    <Button type="submit" variant="primary"><BookOpen/>确认录入</Button>
  </form>
}
function ImportForm(){
  const [error,show]=useState('')
  const [text,update]=useState('')
  const file=useRef<HTMLInputElement>(null)
  return <>
    <textarea aria-label="导入口令" placeholder="粘贴 LF1 口令、分享链接、图鉴或温室口令" value={text} onChange={e=>update(e.target.value)}/>
    <p className="muted">集合会并入本地图鉴。导入温室时会替换当前摆放。</p>
    <input type="file" ref={file} hidden accept="image/png,image/jpeg,image/webp" onChange={async e=>{
      const blob=e.currentTarget.files?.[0]
      if(!blob)return
      e.currentTarget.value=''
      const res=await scanImage(blob)
      if(!res.ok)return show(res.error)
      try{adopt(res.recipe)}catch(e){show((e as Error).message)}
    }}/>
    {error&&<p role="alert">{error}</p>}
    <div className="lf-row"><Button onClick={()=>file.current?.click()}><ScanLine/>识别图片</Button>
      <Button variant="primary" onClick={()=>{try{restoreText(text)}catch(e){show((e as Error).message)}}}>确认导入</Button></div>
  </>
}
function CrossForm(){
  const {draft,book}=useLab()
  const options=book.filter(e=>recipeId(e.recipe)!==recipeId(draft.recipe))
  return <>
    <p className="muted">为「{draft.recipe.lineage.name}」选择另一位亲本。植物和灵物分别遗传，有 5% 的机会发生异变。</p>
    {options.length?<div className="parents">{options.map(e=><button key={recipeId(e.recipe)} onClick={()=>safely(()=>crossWith(e))}>
      <Portrait recipe={e.recipe}/><span>{e.recipe.lineage.name}<small>{e.origin} · {rarity(e.recipe)}</small></span><Dna/></button>)}</div>:
      <p>图鉴中还没有其他物种。先录入当前物种，再换一组或 Remix 即可杂交。</p>}
  </>
}
function Bundle({kind,items}:{kind:'温室'|'图鉴';items:Entry[]}){
  const time=useLab(x=>x.gardenTime)
  let code='',error=''
  try{code=collection(kind,items,time)}catch{error='集合含无效描述或配方，请检查后重试'}
  return <>
    <p className="muted">{items.length} 个物种 · {kind==='温室'?'按顺序摆放，空位用自然变体补齐':'包含描述与署名链'}。可在「领养」中导入。</p>
    {error&&<p role="alert">{error}</p>}
    <textarea aria-label={kind+'口令'} value={code} readOnly onFocus={e=>e.target.select()}/>
    <div className="lf-row"><SceneLinkButton scene={()=>collectionScene(kind,items,time)}/>
    <Button disabled={!code} variant="primary" onClick={async()=>{
      try{await navigator.clipboard.writeText(code);toast.success('口令已复制')}catch{toast.error('请手动选中口令复制')}
    }}><Copy/>复制{kind}口令</Button></div>
    {kind==='温室'&&<div className="parents">{items.map((e,i)=><div key={i}><Portrait recipe={e.recipe}/><span>{e.recipe.lineage.name}</span>
      <Button aria-label="移出温室" onClick={()=>safely(()=>{removePlant(i);if(items.length===1)set({modal:null})})}><X/></Button>
    </div>)}</div>}
  </>
}
export function Modals({capture}:{capture:()=>HTMLCanvasElement}){
  const {modal,draft,book,garden}=useLab()
  const close=()=>set({modal:null})
  if(!modal)return null
  if(modal==='share')return <SharePanel mode="share" recipe={draft.recipe} onClose={close} capture={capture} onRestore={adopt}/>
  const titles={edit:'录入世界图鉴',import:'领养与导入',cross:'物种杂交',图鉴:'导出图鉴口令',温室:'温室管理与导出'}
  return <Dialog open onOpenChange={v=>{if(!v)close()}}><DialogContent title={titles[modal]}>
    {modal==='edit'?<RecordForm/>:modal==='import'?<ImportForm/>:modal==='cross'?<CrossForm/>:
      <Bundle kind={modal} items={modal==='图鉴'?book:garden}/>}
  </DialogContent></Dialog>
}
