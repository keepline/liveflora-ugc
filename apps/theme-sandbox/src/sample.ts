import { canonical } from '@liveflora/core-recipe'
import type { Theme, RecipeV1 } from '@liveflora/core-recipe'
import {createRng,deriveSeed} from '@liveflora/core-rng'

export const palettes = [
  ['#CF513B','#EB926E','#E7BB57','#749178','#345C57','#37424F'],
  ['#D75C75','#E7A196','#B2855C','#8D9877','#3B665F','#484259'],
  ['#BA5836','#E58E42','#D4B666','#7F9B90','#416166','#283852'],
]
export const initialSeed=241905
export function sampleRecipe(theme:Theme='flora',seed=initialSeed):RecipeV1 {
  const style=createRng(deriveSeed(seed,'style'))
  const topology=createRng(deriveSeed(seed,'topology')).fork('controls')
  const preset=seed===initialSeed
  const palette=preset?0:style.int(0,palettes.length-1)
  return canonical({v:1,theme,species:'cluster',seed,
    topology:preset?{density:187/255,spread:193/255}:{density:topology.range(.55,.95),spread:topology.range(.45,.8)},
    style:{size:preset?129/255:style.range(.44,.8),wash:.7},palette:palettes[palette],
    strokes:[],physics:{wind:.37},daynight:{time:.5},audio:{pitch:.58,gain:.6,ambience:.32},
    lineage:{name:['绯霞花簇','暮粉花簇','琥珀花簇'][palette],author:'初见',parents:[]}})
}
