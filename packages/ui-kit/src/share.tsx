import {useEffect,useRef,useState} from 'react'
import {Copy,Download,ScanLine} from 'lucide-react'
import {toast} from 'sonner'
import {decodeRecipe,encodeRecipe,shareLink,qrCanvas,scanImage,shareCard} from '@liveflora/core-share'
import type {DecodeResult} from '@liveflora/core-share'
import type {RecipeV1} from '@liveflora/core-recipe'
import {Button,Dialog,DialogContent} from './primitives'
import {Attribution} from './workbench'

export interface SharePanelProps {
  mode:'share'|'import'|null
  recipe:RecipeV1
  onClose:()=>void
  onRestore:(recipe:RecipeV1)=>void
  capture:()=>HTMLCanvasElement
}
export function SharePanel({mode,recipe,onClose,onRestore,capture}:SharePanelProps) {
  const [error,setError]=useState('')
  const [input,setInput]=useState('')
  const [qr,setQr]=useState('')
  const [code,setCode]=useState('')
  const file=useRef<HTMLInputElement>(null)
  useEffect(()=>{
    let alive=true
    setError('');setInput('');setQr('');setCode('')
    if(mode==='share') {
      void (async()=>{
        setCode(encodeRecipe(recipe))
        const canvas=await qrCanvas(shareLink(recipe))
        if(alive)setQr(canvas.toDataURL())
      })().catch(e=>{if(alive)setError(e.message)})
    }
    return ()=>{alive=false}
  },[mode,recipe])
  const restore=(result:DecodeResult)=>{
    if(!result.ok) return setError(result.error)
    try {onRestore(result.recipe);onClose();toast.success('已还原作品')}
    catch(e){setError((e as Error).message)}
  }
  async function download(){
    try{
      const blob=await shareCard(capture(),recipe)
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob)
      a.download=(recipe.lineage.name || 'LiveFlora')+'.png'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),15000)
    }catch(e){setError((e as Error).message)}
  }
  return <Dialog open={!!mode} onOpenChange={v=>{if(!v)onClose()}}>
    <DialogContent title={mode==='share'?'分享作品':'导入作品'}>
      {mode==='share'?<>
        {qr && <img className="lf-qr" src={qr} alt="作品二维码"/>}
        <strong>{recipe.lineage.name}</strong><Attribution lineage={recipe.lineage}/>
        <textarea aria-label="作品口令" readOnly value={code} onFocus={e=>e.currentTarget.select()}/>
        <div className="lf-row"><Button disabled={!code} onClick={async()=>{
          try{await navigator.clipboard.writeText(code);toast.success('口令已复制')}
          catch{setError('无法访问剪贴板，请选中口令手动复制')}
        }}><Copy/>复制口令</Button>
        <Button variant="primary" disabled={!qr} onClick={download}><Download/>下载分享卡</Button></div>
      </>:<>
        <textarea aria-label="导入口令" placeholder="粘贴 LF1 口令或作品链接" value={input} onChange={e=>setInput(e.target.value)}/>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async e=>{
          const f=e.target.files?.[0];e.target.value=''
          if(f)restore(await scanImage(f))
        }}/>
        <div className="lf-row">
          <Button onClick={()=>file.current?.click()}><ScanLine/>识别图片</Button>
          <Button variant="primary" onClick={()=>restore(decodeRecipe(input))}>还原作品</Button>
        </div>
      </>}
      {error && <p role="alert">{error}</p>}
    </DialogContent>
  </Dialog>
}
