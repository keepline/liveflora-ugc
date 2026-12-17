import { readFileSync,readdirSync,writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { canonical,packRecipe } from '@liveflora/core-recipe'
import { decodeRecipe,encodeRecipe,shareLink } from '@liveflora/core-share'
import { createWork,topologyHash } from './src/genes.ts'
import { populate,reefCode,parseReef } from './src/reef.ts'

const dist=fileURLToPath(new URL('./dist/',import.meta.url))
const manifest=JSON.parse(readFileSync(join(dist,'.vite/manifest.json'),'utf8'))
const startup=new Set()
function walk(chunk){
  if(startup.has(chunk.file))return
  startup.add(chunk.file)
  for(const dep of chunk.imports??[])walk(manifest[dep])
}
Object.values(manifest).filter(c=>c.isEntry).forEach(walk)
const files=readdirSync(dist,{recursive:true,encoding:'utf8'}).filter(f=>/\.(html|js|css)$/.test(f)).map(f=>{
  const data=readFileSync(join(dist,f)),file=f.replaceAll('\\','/')
  return {file,bytes:data.length,gzip:gzipSync(data,{level:9}).length,initial:startup.has(file)}
})
const total=list=>list.reduce((n,f)=>n+f.gzip,0)
const js=files.filter(f=>f.file.endsWith('.js'))
const recipes=['jelly','branch','anemone'].map(kind=>{
  const work=createWork(kind,24816,'星河')
  const r=canonical({...work,strokes:work.palette.map((_,i)=>({x:.34+.06*i,y:.25+.05*i,r:.096,pigment:.98,t:i,color:i}))})
  const code=encodeRecipe(r)
  assert.deepEqual(decodeRecipe(code),{ok:true,recipe:r})
  const reef=populate({sites:[],time:r.daynight.time},r,20)
  const scene=reefCode(reef)
  assert.deepEqual(parseReef(scene),reef)
  return {kind,seed:r.seed,topology:topologyHash(r),strokes:r.strokes.length,jsonBytes:Buffer.byteLength(JSON.stringify(r)),
    packedBytes:packRecipe(r).length,codeChars:code.length,linkBytes:Buffer.byteLength(shareLink(r,'http://127.0.0.1:5172')),
    repeated20ReefChars:scene.length}
})
const build={entryJsGzip:total(js.filter(f=>f.initial)),allJsGzip:total(js),totalGzip:total(files)}
const result={build,recipes,gzipLevel:9,files}
console.log(build)
console.table(recipes)
writeFileSync(new URL('./artifacts/size.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
