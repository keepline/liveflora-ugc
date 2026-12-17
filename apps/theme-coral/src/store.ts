import { create } from 'zustand'
import { toast } from '@liveflora/ui-kit'
import { recipeId, quantize } from '@liveflora/core-recipe'
import { checked, checkedSite, createGrass, createWork, forkWork, randomSeed, splice } from './genes'
import type { Kind,Work } from './genes'
import { populate, parseReef, readTransfer, reefCode } from './reef'
import type { Reef } from './reef'

export type View='editor'|'reef'
type Data={
  view:View, work:Work, reef:Reef, library:Work[], author:string, imported:boolean,
  color:number, redo:Work['strokes'], selected:number, auto:boolean
}
const key='tidal.studio.v1'
const defaults:Data={view:'editor',work:createWork('jelly',24816),reef:{sites:[],time:quantize(.88)},
  library:[],author:'潜水员',imported:false,color:0,redo:[],selected:0,auto:false}
function local():Data{
  try{
    const raw=localStorage.getItem(key)
    if(!raw)return defaults
    const saved=JSON.parse(raw)
    const work=checked(saved.work)
    return {...defaults,work,imported:!!saved.imported,author:typeof saved.author==='string'?saved.author:'潜水员',
      library:saved.library.map(checked),reef:saved.reef?parseReef(saved.reef):defaults.reef}
  }catch{queueMicrotask(()=>toast.error('本地记录无法读取，已打开初始作品'));return defaults}
}
export const useStudio=create<Data>(()=>local())
const get=useStudio.getState,set=useStudio.setState
let warned=false,storedReef:string|null=null
useStudio.subscribe((s,prev)=>{
  if(s.work===prev.work&&s.reef===prev.reef&&s.library===prev.library&&s.author===prev.author)return
  try{
    if(s.reef!==prev.reef || !storedReef)storedReef=s.reef.sites.length?reefCode(s.reef):null
    localStorage.setItem(key,JSON.stringify({work:s.work,library:s.library,author:s.author,imported:s.imported,reef:storedReef}))
  }catch{if(!warned){toast.error('本地存储不可用，请导出口令保留作品');warned=true}}
})
export function attempt(action:()=>void){
  try{action();return true}catch(e){
    toast.error(e instanceof Error && !e.message.startsWith('[')?e.message:'配方超出限制，请检查名称或署名链')
    return false
  }
}
function archive(r:Work){
  const id=recipeId(r)
  return [r,...get().library.filter(item=>recipeId(item)!==id)]
}
function leaveLink(){if(location.hash)history.replaceState(null,'',location.pathname+location.search)}
function show(work:Work,imported=false,collect=false){
  const r=checked(work)
  leaveLink()
  set({work:r,imported,library:collect?archive(r):get().library,redo:[],color:0,view:'editor',auto:false})
}
function change(patch:Partial<Work>,extra:Partial<Data>={}){
  const {work,imported,author}=get()
  const base=imported?forkWork(work,author):work
  const r=checked({...base,...patch})
  leaveLink()
  set({work:r,imported:false,...extra})
}
function updateReef(reef:Reef,selected=get().selected){
  if(reef.sites.length)reefCode(reef)
  set({reef,selected:Math.max(0,Math.min(selected,reef.sites.length-1))})
}
export const actions={
  view(view:View){set({view,auto:false})},
  reroll(kind:Kind=get().work.species as Kind){
    const {work,author}=get()
    if(work.strokes.length)set({library:archive(work)})
    const next=createWork(kind,randomSeed(),author)
    show({...next,daynight:work.daynight})
  },
  edit(patch:Partial<Work>){change(patch)},
  rename(name:string,author:string){
    if(!name.trim()||!author.trim())throw new Error('请填写作品名和署名')
    const base=get().imported?forkWork(get().work,author):get().work
    change({lineage:{...base.lineage,name:name.trim(),author:author.trim()}},{author:author.trim()})
  },
  paint(pt:{x:number,y:number}){
    const {color,work}=get()
    const stroke={...pt,r:.096,pigment:.98,color,t:work.strokes.length}
    change({strokes:[...work.strokes,stroke]},{redo:[]})
  },
  undo(){
    const {work,redo}=get(),s=work.strokes.at(-1)
    if(s)change({strokes:work.strokes.slice(0,-1)},{redo:[s,...redo]})
  },
  redo(){
    const {work,redo}=get()
    if(redo.length)change({strokes:[...work.strokes,redo[0]]},{redo:redo.slice(1)})
  },
  time(time:number){
    const s=get()
    if(s.view==='editor')change({daynight:{...s.work.daynight,time}},{auto:false})
    else {updateReef({...s.reef,time});set({auto:false})}
  },
  save(){set({library:archive(get().work)});toast.success('已收入本地图鉴')},
  open(work:Work){show(work,work.lineage.author!==get().author)},
  remix(){show(forkWork(get().work,get().author),false,true);toast.success('已保留原作署名，Remix 已收入图鉴')},
  cross(donor:Work){show(splice(get().work,donor,randomSeed(),get().author),false,true);toast.success('新物种已收入图鉴')},
  plant(){
    const {work,reef}=get()
    updateReef(populate(reef.sites.length?reef:{...reef,time:work.daynight.time},work),reef.sites.length)
    set({view:'reef',library:archive(work),auto:false})
    toast.success('已种入礁盘，可拖动调整位置')
  },
  addGrass(){
    const {reef,author}=get()
    updateReef(populate(reef,createGrass(randomSeed(),author)),reef.sites.length)
  },
  grass(patch:{density?:number,curl?:number,color?:string}){
    const {reef,selected}=get(),site=reef.sites[selected]
    if(site?.work.species!=='seagrass')return
    const {color,...topology}=patch,r=site.work
    const work=checkedSite({...r,topology:{...r.topology,...topology},palette:color?[color]:r.palette})
    updateReef({...reef,sites:reef.sites.map((s,i)=>i===selected?{...s,work}:s)})
  },
  fill(){
    const {reef,selected,work}=get()
    if(reef.sites.length>=20)return
    updateReef(populate(reef,reef.sites[selected]?.work??work,20))
  },
  remove(){
    const {reef,selected}=get()
    updateReef({...reef,sites:reef.sites.filter((_,i)=>i!==selected)},selected-1)
  },
  site(index:number,patch:Partial<{x:number,y:number,size:number}>){
    const {reef}=get()
    updateReef({...reef,sites:reef.sites.map((s,i)=>i===index?{...s,...patch}:s)},index)
  },
  restore(r:Work){show(r,true,true)},
  importText(text:string,fromLink=false){
    const result=readTransfer(text)
    if('sites' in result){
      if(fromLink&&get().reef.sites.length&&!confirm('打开分享链接将替换当前礁盘，继续吗？'))return
      leaveLink()
      set({reef:result,selected:0,view:'reef',auto:false})
    }else if(fromLink)set({work:result,view:'editor',imported:true,library:archive(result),auto:false,redo:[],color:0})
    else show(result,true,true)
  },
  hash(){if(location.hash)actions.importText(location.hash,true)},
}
