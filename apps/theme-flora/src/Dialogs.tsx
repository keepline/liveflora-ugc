import { useState } from 'react'
import { Button,Attribution,Dialog,DialogContent,toast } from '@liveflora/ui-kit'
import { recipeId,remix,type RecipeV1 } from '@liveflora/core-recipe'
import { Dna,GitFork,Save } from 'lucide-react'
import { breed,fresh,randomSeed,species,type Kind } from './recipe'
import { doRemix,menu,message,openWork,safely,set,sign,useStudio } from './store'
import { Sample } from './Controls'

function Library() {
  const {library,garden}=useStudio()
  return <>
    {!library.length&&<div className="empty"><Sample recipe={fresh()}/>保存作品或种入庭院后，花种会收录在这里。</div>}
    {library.map(r=><div className="work" key={recipeId(r)}>
      <button className="sample" onClick={()=>{
        if(garden)set({r,menu:null,selected:0,placing:true,future:[],visitor:false})
        else openWork(r)
      }}><Sample recipe={r}/><div><b>{r.lineage.name}</b><small>{species[r.species as Kind]} · {r.seed} · {r.lineage.author}</small></div>
      <span>{garden?'选种':'打开'}</span></button>
      <Attribution lineage={r.lineage}/>
      <div className="pair">
        <Button onClick={()=>safely(()=>doRemix(r))}><GitFork/>Remix</Button>
        <Button onClick={()=>{openWork(r);menu('cross')}}><Dna/>杂交</Button>
      </div>
    </div>)}
  </>
}
function NameForm({hybrid}:{hybrid:boolean}){
  const {r,library,author,visitor,plants}=useStudio()
  const choices=[...new Map([r,...library,...plants.map(p=>p.recipe),fresh('lotus',8065,'花圃'),fresh('hydrangea',1427,'花圃')]
    .map(p=>[recipeId(p),p])).values()]
  const [a,pickA]=useState(0),[b,pickB]=useState(1)
  const [name,rename]=useState(hybrid?'花间新种':r.lineage.name||'')
  const [owner,change]=useState(author)
  const [error,fail]=useState('')
  const parent=(value:number,pick:(v:number)=>void,label:string)=><label>{label}
    <div className="parent"><Sample recipe={choices[value]}/>
      <select aria-label={label} value={value} onChange={e=>pick(+e.target.value)}>
        {choices.map((p,i)=><option value={i} key={i}>{p.lineage.name} · {p.seed} · {p.lineage.author}</option>)}
      </select>
    </div>
  </label>
  function submit(){
    try{
      const n=name.trim(),by=owner.trim()
      if(!n||!by) throw Error('请填写花名与署名')
      let result:RecipeV1
      if(hybrid) {
        const child=breed(choices[a],choices[b],randomSeed(),n,by)
        result=child.recipe
        if(child.rare)toast('异变 · 获得稀有矿物色')
      } else result=visitor?remix(r,{name:n},by):{...r,lineage:{...r.lineage,name:n,author:by}}
      sign(result,by)
    }catch(e){fail(message(e))}
  }
  return <form onSubmit={e=>{e.preventDefault();submit()}}>
    {hybrid&&<>{parent(a,pickA,'亲本一')}{parent(b,pickB,'亲本二')}</>}
    <label>花名<input required value={name} maxLength={48} onChange={e=>rename(e.target.value)}/></label>
    <label>署名<input required value={owner} maxLength={32} onChange={e=>change(e.target.value)}/></label>
    {!hybrid&&<Attribution lineage={r.lineage}/>}
    {error&&<p role="alert">{error}</p>}
    <Button variant="primary" type="submit">{hybrid?<><Dna/>杂交并保存</>:<><Save/>保存到作品集</>}</Button>
  </form>
}
export function Dialogs() {
  const mode=useStudio(s=>s.menu)
  if(!mode||mode==='share'||mode==='import')return null
  const title={library:'我的作品集',save:'为花题名',cross:'花种杂交'}[mode]
  return <Dialog open onOpenChange={v=>{if(!v)menu(null)}}><DialogContent title={title}>
    {mode==='library'?<Library/>:<NameForm key={mode} hybrid={mode==='cross'}/>}
  </DialogContent></Dialog>
}
