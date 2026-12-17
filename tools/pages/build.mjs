import { build } from 'vite'
import { resolve } from 'node:path'
import { writeFile } from 'node:fs/promises'

const repo=resolve(import.meta.dirname,'../..')
const outDir=resolve(repo,'dist-pages')
// Only the portal build clears the whole distribution. Normal app dist/ stays intact.
await build({root:import.meta.dirname,configFile:false,base:'./',
  build:{outDir,emptyOutDir:true,target:'es2022'}})
for(const theme of ['flora','coral','potion']){
  await build({root:resolve(repo,'apps/theme-'+theme),base:'./',
    build:{outDir:resolve(outDir,theme),emptyOutDir:true}})
}
await writeFile(resolve(outDir,'.nojekyll'),'')
