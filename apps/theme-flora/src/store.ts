import {create} from 'zustand'
import {canonical, recipeId, remix, type RecipeV1,type Stroke} from '@liveflora/core-recipe'
import {decodeAny,decodeRecipe,encodeRecipe,readHash,writeHash} from '@liveflora/core-share'
import {toast} from '@liveflora/ui-kit'
import {checked,fresh,randomSeed, type Kind} from './recipe'
import {bed,capacity,gardenFile,gardenFromScene,plant,readGarden,type Garden,type Plant} from './scene'

type Menu='save'|'cross'|'share'|'import'|'library'|null
type State={
  r:RecipeV1, library:RecipeV1[], plants:Plant[], garden:boolean, menu:Menu, author:string,
  gardenLight:{time:number,lamp:number},
  tool:'wind'|'ink', color:number, natural:boolean, auto:boolean, sound:boolean,
  future:Stroke[], selected:number, placing:boolean, visitor:boolean
}
const prefix='flower-book.v1.'
function read(key:string){
  try{return localStorage.getItem(prefix+key)}catch{return null}
}
function persist(key:string,data:string) {
  try{localStorage.setItem(prefix+key,data);return true}
  catch{toast.error('本地存储空间不足，请导出备份');return false}
}
function cached<T>(key:string,parse:(s:string)=>T,fallback:T){
  const data=read(key)
  if(data)try{return parse(data)}catch{setTimeout(()=>toast.error('有一份本地记录无法读取'),500)}
  return fallback
}
function parse(text:string) {
  const result=decodeRecipe(text)
  if(!result.ok)throw Error(result.error)
  return checked(result.recipe)
}
const author=read('author')||'花间客'
const initial=cached('draft',parse,fresh('hydrangea',3721,author))
const saved=cached<Garden>('garden',readGarden,{plants:[],time:initial.daynight.time,lamp:initial.daynight.lamp})
export const useStudio=create<State>(()=>({
  r:initial,library:cached<RecipeV1[]>('library',s=>JSON.parse(s).map(parse),[]),
  plants:saved.plants,gardenLight:{time:saved.time,lamp:saved.lamp},author,menu:null,garden:false,
  tool:'ink',color:1,natural:true,auto:false,sound:true,future:[],selected:0,placing:false,visitor:false,
}))
export const set=useStudio.setState
export const state=useStudio.getState
export const message=(error:unknown)=>error instanceof Error?(error.name==='ZodError'?'配方或署名超过限制，请精简后再试':error.message):'无法读取作品'
export function safely(action:()=>void){
  try{action()}catch(e){toast.error(message(e),{id:'action'})}
}
export function menu(menu:Menu){set({menu})}
export function edit(patch:Partial<RecipeV1>,extra:Partial<State>={}) {
  const r=canonical({...state().r,...patch})
  encodeRecipe(r)
  set({r,...extra})
}
export function openWork(r:RecipeV1,visitor=false) {
  r=checked(r)
  set({r,visitor,menu:null,garden:false,placing:false,tool:'ink',future:[],auto:false})
  writeHash(r)
}
export const light=(s:State)=>s.garden?s.gardenLight:s.r.daynight
export function changeLight(patch:{time?:number,lamp?:number}) {
  const s=state(),extra=patch.time===undefined?{}:{auto:false}
  if(s.garden)set({gardenLight:{...s.gardenLight,...patch},...extra})
  else edit({daynight:{...s.r.daynight,...patch}},extra)
}
export function openGarden({plants,time,lamp}:Garden) {
  if(state().plants.length&&!confirm('打开这座庭院将替换当前摆放，继续吗？'))throw Error('已取消打开庭院')
  history.replaceState(history.state,'',location.pathname+location.search)
  set({plants,gardenLight:{time,lamp},garden:true,selected:0,auto:false,placing:false,menu:null})
}
function restoreHash(){
  if(!location.hash)return
  safely(()=>{
    const result=decodeAny(location.hash)
    if(!result.ok)throw Error(result.error)
    if(result.type==='scene')openGarden(gardenFromScene(result.scene))
    else openWork(result.recipe,true)
  })
}
window.addEventListener('hashchange',restoreHash)
if(location.hash)queueMicrotask(restoreHash)
useStudio.subscribe((s,last)=>{
  if(s.r!==last.r) {
    persist('draft',encodeRecipe(s.r))
    if(readHash())writeHash(s.r)
  }
  if(s.plants!==last.plants||s.gardenLight!==last.gardenLight)
    persist('garden',gardenFile({plants:s.plants,...s.gardenLight}))
})

export function collect(r:RecipeV1) {
  const id=recipeId(r)
  const library=[r,...state().library.filter(v=>recipeId(v)!==id)]
  if(!persist('library',JSON.stringify(library.map(encodeRecipe))))return false
  set({library})
  return true
}
export function sign(r:RecipeV1,author:string){
  r=checked(r)
  if(!collect(r))return
  persist('author',author)
  set({author})
  openWork(r)
  toast.success('已收录《'+r.lineage.name+'》')
}
export function doRemix(source=state().r){
  const copy=remix(source,{name:(source.lineage.name||'花笺').slice(0,40)+' · 新编'},state().author)
  const r=checked(copy)
  collect(source)
  openWork(r)
  toast.success('已进入 Remix，保留原作署名')
}
export function reroll(seed=randomSeed(),kind=state().r.species as Kind) {
  const {r,author}=state()
  if(seed===r.seed)seed=(seed+1)%10000
  const next=fresh(kind,seed,author)
  const tint=kind==='lotus'?.92:.04+(seed%9)/27
  edit({...next,style:{...next.style,tint},daynight:r.daynight,physics:r.physics,audio:r.audio},
    {future:[],visitor:false,tool:'ink',garden:false})
}
export function addDrop(x:number,y:number,drag:boolean) {
  const {r,color}=state()
  const stroke={x,y,r:(.046+r.style.bleed*.139)*(.69+r.style.width*.66)*(drag?.72:1),
    pigment:.28+r.style.ink*.72,color,t:r.strokes.length}
  edit({strokes:[...r.strokes,stroke]},{future:[]})
}
export function undo(){
  const {r,future}=state()
  if(r.strokes.length)edit({strokes:r.strokes.slice(0,-1)},{future:[r.strokes.at(-1)!,...future]})
}
export function redo(){
  const {r,future}=state()
  if(future.length)edit({strokes:[...r.strokes,future[0]]},{future:future.slice(1)})
}

function firstLight(){
  const {plants,r,garden,gardenLight}=state()
  return plants.length||garden?gardenLight:{time:r.daynight.time,lamp:r.daynight.lamp}
}
export function addPlant(x?:number,y?:number) {
  const {r,plants,natural}=state()
  if(plants.length>=capacity)throw Error('庭院已满，请先移走一株')
  const next=plant(r,plants.length,natural,x,y)
  collect(r)
  set({gardenLight:firstLight(),plants:[...plants,next],selected:plants.length,garden:true,placing:false})
  toast.success('已种入庭院',{id:'plant'})
}
export function fillBed() {
  const {r,natural,plants}=state()
  if(plants.length&&!window.confirm('铺满会替换当前庭院的摆放，作品集仍会保留。继续吗？'))return
  collect(r)
  set({gardenLight:firstLight(),plants:bed(r,natural),garden:true,selected:0,placing:false})
}
export function removePlant(){
  const {plants,selected}=state()
  set({plants:plants.filter((_,i)=>i!==selected),selected:Math.max(0,selected-1),placing:false})
}
export function switchView(garden:boolean){set({garden,placing:false,menu:null})}
