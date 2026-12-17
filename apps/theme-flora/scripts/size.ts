import { gzipSync } from 'node:zlib'
import { readFileSync,readdirSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import { canonical,packRecipe } from '@liveflora/core-recipe'
import { encodeRecipe,decodeRecipe } from '@liveflora/core-share'
import { fresh } from '../src/recipe.ts'

const dist=resolve(import.meta.dirname,'../dist')
const manifest=JSON.parse(readFileSync(resolve(dist,'.vite/manifest.json'),'utf8'))
const direct=new Set<string>()
function visit(key:string){
  const chunk=manifest[key]
  if(direct.has(chunk.file))return
  direct.add(chunk.file)
  chunk.imports?.forEach(visit)
}
visit('index.html')
const files=readdirSync(dist,{recursive:true,encoding:'utf8'}).filter(name=>/\.(html|js|css)$/.test(name)).map(name=>{
  const file=readFileSync(resolve(dist,name))
  return {name:name.replaceAll('\\','/'),bytes:file.length,gzip:gzipSync(file,{level:9}).length}
})
const sum=(part:typeof files)=>part.reduce((n,f)=>n+f.gzip,0)
const recipes=(['hydrangea','lotus'] as const).map(kind=>{
  const r=canonical({...fresh(kind),strokes:Array.from({length:6},(_,t)=>({x:.33+.041*t,y:.32+.03*t,color:t,r:.123,pigment:.82,t}))})
  const code=encodeRecipe(r)
  assert.deepEqual(decodeRecipe(code),{ok:true,recipe:r})
  const jsonBytes=Buffer.byteLength(JSON.stringify(r))
  assert(jsonBytes<5120)
  return {kind,seed:r.seed,strokes:r.strokes.length,jsonBytes,packedBytes:packRecipe(r).length,codeChars:code.length}
})
const size={entryJsGzip:sum(files.filter(f=>direct.has(f.name))),allJsGzip:sum(files.filter(f=>f.name.endsWith('.js'))),totalGzip:sum(files)}
console.log({size,recipes})
writeFileSync(resolve(import.meta.dirname,'../artifacts/size.json'),JSON.stringify({size,recipes,files},null,2)+'\n')
