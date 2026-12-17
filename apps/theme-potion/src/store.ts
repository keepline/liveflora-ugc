import {create} from 'zustand'
import {canonical,recipeId,remix,type RecipeV1,type Stroke} from '@liveflora/core-recipe'
import {decodeAny,writeHash} from '@liveflora/core-share'
import {toast} from '@liveflora/ui-kit'
import {breed,collectionFromScene,invent,randomSeed,readCollection,validate,type Entry} from './species'

export type Page='创作台'|'世界图鉴'|'林间温室'
export type Modal='edit'|'import'|'cross'|'share'|'图鉴'|'温室'|null
const make=():Entry=>({recipe:invent(241923),note:'',origin:'自创'})
const bucket='liveflora.budling.v1'
type Library={draft:Entry;book:Entry[];garden:Entry[];author:string;gardenTime:number}
const empty:Library={draft:make(),book:[],garden:[],author:'小药师',gardenTime:.5}
function load():Library{
  try{
    const raw=localStorage.getItem(bucket)
    if(!raw)return empty
    const lib=JSON.parse(raw)
    if(typeof lib.author!=='string'||!Array.isArray(lib.book)||!Array.isArray(lib.garden)||lib.garden.length>20||lib.book.length>200)throw Error()
    for(const e of [lib.draft,...lib.book,...lib.garden]){
      if(typeof e.note!=='string'||!['领养','自创','Remix','杂交'].includes(e.origin))throw Error()
      validate(canonical(e.recipe))
    }
    if(!Number.isFinite(lib.gardenTime)||lib.gardenTime<0||lib.gardenTime>1)lib.gardenTime=.5
    return lib
  }catch{
    setTimeout(()=>toast.error('无法读取本地记录，已打开默认物种'),700)
    return empty
  }
}
type State=Library & {
  page:Page;modal:Modal;auto:boolean;drop:number|null;redo:Stroke[]
}
export const useLab=create<State>(()=>({...load(),page:'创作台',modal:null,auto:false,drop:0,redo:[]}))
const get=useLab.getState
export const set=useLab.setState
function persist(patch:Partial<State>){
  const {draft,book,garden,author,gardenTime}={...get(),...patch}
  validate(draft.recipe)
  if(book.length>200)throw new Error('本地图鉴已达 200 个物种')
  try{localStorage.setItem(bucket,JSON.stringify({draft,book,garden,author,gardenTime}))}
  catch{throw new Error('本地存储不可用或空间不足，请先导出口令')}
  set(patch)
  if(location.hash)history.replaceState(history.state,'',location.pathname+location.search)
}
export function safely(action:()=>void){
  try{action()}catch(e){toast.error((e as Error).message)}
}
function insert(old:Entry[],...add:Entry[]){
  const unique=new Map<string,Entry>()
  for(const e of [...add,...old]){
    const id=recipeId(e.recipe)
    if(!unique.has(id))unique.set(id,e)
  }
  return [...unique.values()]
}
export function openEntry(draft:Entry,extra:Partial<State>={}){
  persist({draft,page:'创作台',modal:null,redo:[],auto:false,...extra})
}
export function randomise(){
  const recipe=invent(randomSeed())
  recipe.lineage.author=get().author
  openEntry({recipe,origin:'自创',note:''})
}
export function edit(changes:Partial<RecipeV1>,patch:Partial<State>={}){
  const {draft}=get()
  const recipe=canonical({...draft.recipe,...changes})
  persist({draft:{...draft,recipe},...patch})
}
export function applyStroke(stroke:Stroke){
  edit({strokes:[...get().draft.recipe.strokes,stroke]},{redo:[]})
}
export function setTime(time:number){
  const {draft,page}=get()
  if(page==='林间温室')persist({gardenTime:time,auto:false})
  else edit({daynight:{...draft.recipe.daynight,time}},{auto:false})
}
export function undo(reverse=false){
  const {draft:{recipe:{strokes}},redo}=get()
  if(reverse&&redo.length)edit({strokes:[...strokes,redo.at(-1)!]},{redo:redo.slice(0,-1)})
  else if(!reverse&&strokes.length)edit({strokes:strokes.slice(0,-1)},{redo:[...redo,strokes.at(-1)!]})
}
export function record(name:string,note:string,author:string){
  const {draft,book,garden}=get(),r=draft.recipe
  if(!name.trim()||!author.trim())throw new Error('请填写名称和署名')
  const recipe=canonical({...r,lineage:{...r.lineage,name:name.trim(),author:author.trim(),note:note.trim()||undefined}})
  const entry={...draft,recipe,note:note.trim()}
  const same=(e:Entry)=>recipeId(e.recipe)===recipeId(r)
  persist({draft:entry,author:author.trim(),book:insert(book.filter(e=>!same(e)),entry),
    garden:garden.map(e=>same(e)?entry:e),modal:null})
  toast.success('已录入世界图鉴')
}
export function plantHere(){
  const {draft,book,garden}=get()
  const next=insert(garden,draft)
  if(next.length>20)throw new Error('温室已满，请先移出一个物种')
  persist({book:insert(book,draft),garden:next,page:'林间温室',modal:null,
    gardenTime:garden.length?get().gardenTime:draft.recipe.daynight.time})
  toast.success('已种入温室，空位由自然变体填充')
}
export function removePlant(index:number){
  const garden=get().garden.filter((_,i)=>i!==index)
  persist({garden,page:garden.length?'林间温室':'创作台'})
}
export function rework(){
  const {draft,author,book}=get(),r=draft.recipe
  const material=(Math.round(r.style.material*2)+1)%3/2
  const name=Array.from(r.lineage.name||'灵芽').slice(0,22).join('')+'·新生'
  const recipe=remix(r,{style:{...r.style,material},name},author)
  openEntry({recipe,note:draft.note,origin:'Remix'},{book:insert(book,draft)})
  toast.success('已保留原作署名，可继续调配')
}
export function crossWith(b:Entry){
  const {draft,author,book}=get()
  const recipe=breed(draft.recipe,b.recipe,randomSeed(),author)
  openEntry({recipe,note:'',origin:'杂交'},{book:insert(book,draft,b)})
  toast.success('新物种诞生了')
}
export function adopt(recipe:RecipeV1){
  const {book}=get()
  const entry=book.find(e=>recipeId(e.recipe)===recipeId(recipe))??{recipe:validate(recipe),note:recipe.lineage.note??'',origin:'领养' as const}
  openEntry(entry,{book:insert(book,entry)})
  writeHash(recipe)
}
export function restoreText(text:string,fromLink=false){
  const legacy=text.trimStart().startsWith('{')
  const decoded=legacy?null:decodeAny(text)
  if(decoded&&!decoded.ok)throw new Error(decoded.error)
  if(decoded?.type==='recipe'){
    adopt(decoded.recipe)
    if(!fromLink)toast.success('已领养到图鉴')
    return
  }
  const {entries,kind,time}=decoded?collectionFromScene(decoded.scene):readCollection(text)
  const {book,garden}=get()
  if(fromLink&&kind==='温室'&&garden.length&&!confirm('打开分享链接将替换温室摆放，继续吗？'))return
  // Keep the owner's notes and attribution when a link contains an already saved work.
  const local=new Map(book.map(e=>[recipeId(e.recipe),e]))
  const merged=insert(book,...entries.map(e=>local.get(recipeId(e.recipe))??e))
  persist({book:merged,...(kind==='温室'?{garden:entries,gardenTime:time,page:'林间温室' as const}:{page:'世界图鉴' as const}),auto:false,modal:null})
  toast.success('已导入'+entries.length+' 个物种')
}
export function restoreHash(){
  if(location.hash)safely(()=>restoreText(location.hash,true))
}
