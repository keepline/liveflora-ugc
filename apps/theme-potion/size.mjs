import {readdir,readFile,writeFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {canonical,packRecipe} from '@liveflora/core-recipe'
import {encodeRecipe,shareLink} from '@liveflora/core-share'
import {invent} from './src/species.ts'
import assert from 'node:assert/strict'

const root=join(import.meta.dirname,'dist')
const manifest=JSON.parse(await readFile(join(root,'.vite/manifest.json'),'utf8'))
const entry=new Set()
function visit(id){
  const chunk=manifest[id]
  if(entry.has(chunk.file))return
  entry.add(chunk.file)
  chunk.imports?.forEach(visit)
}
visit('index.html')
const files=['index.html',...(await readdir(join(root,'assets'))).filter(f=>/\.(js|css)$/.test(f)).map(f=>'assets/'+f)]
const gzip={}
for(const file of files)gzip[file]=gzipSync(await readFile(join(root,file)),{level:9}).length
const sum=filter=>files.filter(filter).reduce((n,f)=>n+gzip[f],0)
const recipe=canonical({...invent(241923),strokes:Array.from({length:6},(_,i)=>({
  x:.36+.04*i,y:.44+.08*(i%2),color:3+i%5,r:.108,pigment:.9,t:i*2+1,
}))})
const data={created:new Date().toISOString(),gzipLevel:9,entryJS:sum(f=>entry.has(f)&&f.endsWith('.js')),
  allJS:sum(f=>f.endsWith('.js')),totalHTMLCSSJS:sum(()=>true),gzip,
  recipe:{sample:recipe,jsonBytes:Buffer.byteLength(JSON.stringify(recipe)),packedBytes:packRecipe(recipe).length,
    codeChars:encodeRecipe(recipe).length,linkBytes:Buffer.byteLength(shareLink(recipe,'http://127.0.0.1:5173'))}}
await writeFile(join(import.meta.dirname,'artifacts/size.json'),JSON.stringify(data,null,2)+'\n')
console.log(data)
assert(data.recipe.jsonBytes<5120)
