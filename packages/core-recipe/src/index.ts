import { createRng, deriveSeed, hashToString } from '@liveflora/core-rng'
import { canonical, GROUPS } from './schema.ts'
import type { Group, Lineage, RecipeV1 } from './schema.ts'
export * from './schema.ts'
export * from './binary.ts'

export const recipeId = (recipe: RecipeV1) => hashToString(JSON.stringify(canonical(recipe)))
export type HybridRules = {
  swap?: Partial<Record<Group, readonly string[]>>
  swapChance?: number
  mutationChance?: number
  mutationScale?: number
  palette?: 'a' | 'b' | 'mix'
}
export type RecipeEdits = Partial<Omit<RecipeV1,'v'|'theme'|'lineage'>> & {name?:string}
type Credit = NonNullable<Lineage['credits']>[number]

function history(r: RecipeV1, parent = false): Credit[] {
  const credits = [...(r.lineage.credits ?? [])]
  const work = {id:recipeId(r),author:r.lineage.author || '匿名'}
  if (r.lineage.remixOf) credits.push({...work,role:'remix'})
  if (parent) credits.push({...work,role:'parent'})
  else if (!r.lineage.remixOf) credits.push({...work,role:'original'})
  return credits
}

export function remix(recipe: RecipeV1, edits: RecipeEdits, author: string): RecipeV1 {
  const base = canonical(recipe)
  const { name, ...patch } = edits
  return canonical({...base, ...patch, v:1, theme:base.theme, lineage:{
    ...base.lineage, name:name ?? base.lineage.name, author, remixOf:recipeId(base), credits:history(base),
  }})
}

export function cross(a: RecipeV1, b: RecipeV1, seed: number, rules: HybridRules = {}): RecipeV1 {
  a = canonical(a)
  b = canonical(b)
  if (a.theme !== b.theme) throw new Error('请在同一题材内选择两件作品')
  const rng = createRng(deriveSeed(seed, 'mutation'))
  const child = structuredClone(a)
  child.seed = seed
  for (const group of GROUPS) {
    for (const key of [...new Set([...Object.keys(a[group]), ...Object.keys(b[group])])].sort()) {
      const stream = rng.fork(group + '/' + key)
      const x = a[group][key] ?? b[group][key]
      const y = b[group][key] ?? x
      let value = rules.swap?.[group]?.includes(key)
        ? (stream.float() < (rules.swapChance ?? 0.5) ? y : x)
        : x + (y-x)*stream.range(.2,.8)
      if (stream.float() < (rules.mutationChance ?? .035))
        value += stream.range(-1,1) * (rules.mutationScale ?? .12)
      child[group][key] = Math.min(1,Math.max(0,value))
    }
  }
  child.palette = rules.palette === 'b' ? b.palette : rules.palette === 'a' ? a.palette :
    a.palette.map((color,i) => rng.float() < .5 ? color : b.palette[i % b.palette.length])
  child.strokes = a.strokes.map(s => ({...s,color:s.color % child.palette.length}))
  const credits = [...history(a,true),...history(b,true)]
  child.lineage = { parents:[recipeId(a),recipeId(b)],
    credits:[...new Map(credits.map(c => [c.id + '/' + c.role,c])).values()] }
  return canonical(child)
}

export function variant(recipe: RecipeV1, instanceSeed: number) {
  const base = canonical(recipe)
  return {recipe:base, id:recipeId(base), variantSeed:deriveSeed(deriveSeed(base.seed,'variant'),String(instanceSeed >>> 0))}
}

export function attribution(lineage: Lineage): string {
  const labels = {original:'原作',remix:'Remix',parent:'亲本'}
  const chain = (lineage.credits ?? []).map(c => labels[c.role] + ' ' + c.author)
  if (!chain.length && lineage.parents.length) chain.push('亲本 ' + lineage.parents.join(' × '))
  chain.push((lineage.remixOf ? 'Remix ' : lineage.parents.length ? '杂交 ' : '原作 ') + (lineage.author ?? '匿名'))
  return chain.join(' → ')
}
