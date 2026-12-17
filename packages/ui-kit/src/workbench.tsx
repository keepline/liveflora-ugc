import {useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {Group,Panel,Separator} from 'react-resizable-panels'
import {Drawer} from 'vaul'
import {motion} from 'motion/react'
import {Brush,ChevronDown,Dna,GitFork,Share2,Shuffle,SlidersHorizontal,Sprout} from 'lucide-react'
import {attribution} from '@liveflora/core-recipe'
import type {Lineage} from '@liveflora/core-recipe'
import {Button} from './primitives'

const tools=[
  ['reroll','换一组',Shuffle],['brush','点染',Brush],['plant','种下',Sprout],
  ['remix','Remix',GitFork],['cross','杂交',Dna],['share','分享',Share2],
] as const
export type Action=typeof tools[number][0]
export function CreationBar({active,onAction}:{active?:Action;onAction:(a:Action)=>void}) {
  return <motion.nav className="lf-bar" aria-label="创作工具" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}}>
    {tools.map(([id,text,Icon])=><Button key={id} variant="ghost" data-action={id}
      aria-pressed={id==='brush'?id===active:undefined} onClick={()=>onAction(id)}><Icon/>{text}</Button>)}
  </motion.nav>
}
export function Attribution({lineage}:{lineage:Lineage}){
  return <p className="lf-chain" data-testid="lineage">{attribution(lineage)}</p>
}

export function Workspace({scene,controls}:{scene:ReactNode;controls:ReactNode}) {
  const [mobile,setMobile]=useState(()=>matchMedia('(max-width: 760px)').matches)
  useEffect(()=>{
    const media=matchMedia('(max-width: 760px)')
    const change=()=>setMobile(media.matches)
    media.addEventListener('change',change)
    return ()=>media.removeEventListener('change',change)
  },[])
  if(mobile) return <div className="lf-mobile">{scene}
    <Drawer.Root>
      <Drawer.Trigger asChild><Button className="lf-controls" aria-label="创作参数"><SlidersHorizontal/></Button></Drawer.Trigger>
      <Drawer.Portal><Drawer.Overlay className="lf-overlay"/><Drawer.Content aria-describedby={undefined} className="lf-drawer">
        <Drawer.Handle/><Drawer.Title className="sr-only">创作参数</Drawer.Title>
        <div data-vaul-no-drag="">{controls}</div>
      </Drawer.Content></Drawer.Portal>
    </Drawer.Root>
  </div>
  return <Group orientation="horizontal" className="lf-group">
    <Panel id="scene" minSize="320px">{scene}</Panel>
    <Separator className="lf-separator"/>
    <Panel id="controls" defaultSize="332px" minSize="288px" maxSize="435px" groupResizeBehavior="preserve-pixel-size">{controls}</Panel>
  </Group>
}

export type PaneValues=Record<string,number>
export function AdvancedPane({values,onChange}:{values:PaneValues;onChange:(next:PaneValues)=>void}) {
  const [open,setOpen]=useState(false)
  const host=useRef<HTMLDivElement>(null)
  const latest=useRef(onChange)
  latest.current=onChange
  const data=useRef({...values})
  const refresh=useRef<()=>void>(()=>{})
  useEffect(()=>{Object.assign(data.current,values);refresh.current()},[values])
  const keys=Object.keys(values).join('|')
  useEffect(()=>{
    if(!open) return
    let disposed=false
    let dispose:()=>void
    void import('tweakpane').then(({Pane})=>{
      if(disposed || !host.current) return
      const pane=new Pane({container:host.current})
      for(const key of keys.split('|').filter(Boolean)){
        pane.addBinding(data.current,key,{min:0,max:1,step:1/255}).on('change',e=>{
          if(e.last)latest.current({...data.current})
        })
      }
      refresh.current=()=>pane.refresh()
      dispose=()=>pane.dispose()
    })
    return ()=>{disposed=true;refresh.current=()=>{};dispose?.()}
  },[open,keys])
  return <div className="lf-advanced">
    <Button variant="ghost" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <SlidersHorizontal/>高级参数<ChevronDown style={{marginLeft:'auto',transform:open?'rotate(180deg)':''}}/>
    </Button>
    <div ref={host}/>
  </div>
}
