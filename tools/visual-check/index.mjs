import {launch,measure,writeReport,trackErrors} from './common.mjs'
import {join,resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'

const url=process.argv[2] ?? 'http://127.0.0.1:5170/'
const out=resolve(process.argv[3] ?? 'apps/theme-sandbox/artifacts')
const browser=await launch()
try{
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=trackErrors(page)
  await page.goto(url,{waitUntil:'load'})
  await page.waitForTimeout(1800)
  const report={url,browser:browser.version(),...await measure(page,2000),errors}
  await page.screenshot({path:join(out,'visual.png')})
  await writeReport(out,'visual',report)
  console.log(report)
  if(errors.length)process.exitCode=1
}finally{await browser.close()}
