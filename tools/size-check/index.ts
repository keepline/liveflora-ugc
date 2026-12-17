import {gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import {canonical,packRecipe,THEMES,MAX_STROKES} from '@liveflora/core-recipe'
import {encodeRecipe,decodeRecipe,shareLink,MAX_QR_BYTES} from '@liveflora/core-share'
import {sampleRecipe} from '@liveflora/theme-sandbox/sample'
import {createRng} from '@liveflora/core-rng'
import QRCode from 'qrcode'

type Chunk={file:string;isEntry?:boolean;imports?:string[]}
function measureBuild(app:string){
  const dist=join('apps',app,'dist')
  const manifest:Record<string,Chunk>=JSON.parse(readFileSync(join(dist,'.vite/manifest.json'),'utf8'))
  const initial=new Set<string>()
  function visit(key:string){
    const chunk=manifest[key]
    if(initial.has(chunk.file))return
    initial.add(chunk.file)
    chunk.imports?.forEach(visit)
  }
  Object.keys(manifest).filter(k=>manifest[k].isEntry).forEach(visit)
  const files=readdirSync(dist,{recursive:true,encoding:'utf8'}).filter(f=>/\.(css|js|html)$/.test(f)).sort()
    .map(name=>{
      const data=readFileSync(join(dist,name))
      return {file:name.replaceAll('\\','/'),bytes:data.length,gzip:gzipSync(data,{level:9}).length}
    })
  const sum=(list:typeof files)=>list.reduce((total,f)=>total+f.gzip,0)
  const js=files.filter(f=>f.file.endsWith('.js'))
  return {app,entryJsGzip:sum(js.filter(f=>initial.has(f.file))),allJsGzip:sum(js),totalGzip:sum(files),files}
}
const recipes=THEMES.map(theme=>{
  const r=sampleRecipe(theme)
  const rng=createRng(r.seed)
  for(let t=0;t<6;t++) r.strokes.push({x:rng.float(),y:rng.float(),r:.06,pigment:.8,color:rng.int(0,5),t})
  const canonicalRecipe=canonical(r)
  const code=encodeRecipe(r), url=shareLink(r,'http://127.0.0.1:5170')
  assert.deepEqual(decodeRecipe(code),{ok:true,recipe:canonicalRecipe})
  const qr=QRCode.create([{mode:'byte',data:Buffer.from(url)}],{errorCorrectionLevel:'M'})
  return {theme,jsonBytes:Buffer.byteLength(JSON.stringify(canonicalRecipe)),packedBytes:packRecipe(r).length,
    codeChars:code.length,linkBytes:Buffer.byteLength(url),qrVersion:qr.version}
})
function capacity(bytes:number){
  try{
    return QRCode.create([{mode:'byte',data:Buffer.alloc(bytes,97)}],{errorCorrectionLevel:'M',version:40}).version
  }catch{return null}
}
assert.equal(capacity(MAX_QR_BYTES),40)
assert.equal(capacity(MAX_QR_BYTES+1),null)
const boundary=sampleRecipe()
const rng=createRng(2718)
const stress=[]
for(let t=0;t<MAX_STROKES;t++){
  boundary.strokes.push({x:rng.float(),y:rng.float(),r:rng.float(),pigment:rng.float(),color:rng.int(0,5),t})
  try {
    const r=canonical(boundary)
    stress.push({count:t+1,jsonBytes:Buffer.byteLength(JSON.stringify(r)),codeChars:encodeRecipe(r).length})
  }catch(e){
    stress.push({count:t+1,error:(e as Error).message})
    break
  }
}
const apps=process.argv.length>2 ? process.argv.slice(2) : ['theme-sandbox','theme-flora','theme-coral','theme-potion']
const builds=apps.map(measureBuild)
const report={recipes,qrM:{maxBytes:MAX_QR_BYTES,rejectedBytes:MAX_QR_BYTES+1},stress:stress.slice(-2),builds}
const out='apps/theme-sandbox/artifacts'
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'size.json'),JSON.stringify(report,null,2)+'\n')
console.table(recipes)
console.table(builds.map(({files,...summary})=>summary))
console.log(report.qrM,report.stress)
