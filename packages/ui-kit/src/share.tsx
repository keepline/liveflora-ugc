import {useEffect,useRef,useState} from 'react'
import {Copy,Download,Link2,ScanLine} from 'lucide-react'
import {toast} from 'sonner'
import {decodeAny,encodeRecipe,sceneLink,shareLink,qrCanvas,scanImage,shareCard} from '@liveflora/core-share'
import type {DecodeResult,DecodeAnyResult,SceneV1} from '@liveflora/core-share'
import type {RecipeV1} from '@liveflora/core-recipe'
import {Button,Dialog,DialogContent} from './primitives'
import {Attribution} from './workbench'

export interface SharePanelProps {
  mode:'share'|'import'|null
  recipe:RecipeV1
  onClose:()=>void
  onRestore:(recipe:RecipeV1)=>void
  onRestoreScene?:(scene:SceneV1)=>void
  capture:()=>HTMLCanvasElement
}
export function SceneLinkButton({scene}:{scene:()=>SceneV1}) {
  return <Button onClick={async()=>{
    try{await navigator.clipboard.writeText(sceneLink(scene()));toast.success('场景链接已复制')}
    catch{toast.error('无法复制链接，请使用场景口令或文件')}
  }}><Link2/>复制场景链接</Button>
}
export function SharePanel({mode,recipe,onClose,onRestore,onRestoreScene,capture}:SharePanelProps) {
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
  const restore=(result:DecodeResult|DecodeAnyResult)=>{
    if(!result.ok) return setError(result.error)
    try {
      if('type' in result && result.type==='scene'){
        if(!onRestoreScene)throw new Error('请使用单株口令')
        onRestoreScene(result.scene)
      }else onRestore(result.recipe)
      onClose();toast.success('已还原作品')
    }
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
        <div className="lf-row lf-share-actions"><Button disabled={!code} onClick={async()=>{
          try{await navigator.clipboard.writeText(code);toast.success('口令已复制')}
          catch{setError('无法访问剪贴板，请选中口令手动复制')}
        }}><Copy/>复制口令</Button>
        <Button disabled={!qr} onClick={async()=>{
          try{await navigator.clipboard.writeText(shareLink(recipe));toast.success('链接已复制')}
          catch{setError('无法访问剪贴板，请使用口令或二维码')}
        }}><Link2/>复制链接</Button>
        <Button variant="primary" disabled={!qr} onClick={download}><Download/>下载分享卡</Button></div>
      </>:<>
        <textarea aria-label="导入口令" placeholder={onRestoreScene?'粘贴 LF1、LS1 或分享链接':'粘贴 LF1 口令或作品链接'} value={input} onChange={e=>setInput(e.target.value)}/>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async e=>{
          const f=e.target.files?.[0];e.target.value=''
          if(f)restore(await scanImage(f))
        }}/>
        <div className="lf-row">
          <Button onClick={()=>file.current?.click()}><ScanLine/>识别图片</Button>
          <Button variant="primary" onClick={()=>restore(decodeAny(input))}>还原作品</Button>
        </div>
      </>}
      {error && <p role="alert">{error}</p>}
    </DialogContent>
  </Dialog>
}
