import { deflateSync, inflateSync } from 'fflate'
import { z } from 'zod'
import { MAX_BINARY, NoteSchema, packRecipe, THEMES, unpackRecipe } from '@liveflora/core-recipe'
import type { RecipeV1 } from '@liveflora/core-recipe'
import { base64url, fromBase64url, shareDirectory } from './encoding.ts'

export const SCENE_LIMITS = {
  garden:     {theme:'flora',  min:0, max:32},
  reef:       {theme:'coral',  min:1, max:24},
  library:    {theme:'potion', min:1, max:200},
  greenhouse: {theme:'potion', min:1, max:20},
} as const
export const MAX_SCENE_CODE = 2 * 1024 * 1024
export const MAX_SCENE_BYTES = 1280 * 1024
const utf8 = new TextEncoder()
const decoder = new TextDecoder('utf-8', {fatal:true})
const unit = z.number().min(0).max(1)
const instance = z.strictObject({
  recipe:z.number().int().nonnegative(), x:unit, y:unit, size:unit,
  variant:z.number().int().min(0).max(0xffffffff).nullable().optional(),
  note:NoteSchema.or(z.literal('')).optional(),
})
const wire = z.strictObject({
  v:z.literal(1), kind:z.enum(['garden','reef','library','greenhouse']), theme:z.enum(THEMES),
  time:unit.optional(), lamp:unit.optional(), note:NoteSchema.optional(),
  recipes:z.array(z.string().min(1).max(Math.ceil(MAX_BINARY * 4 / 3))),
  instances:z.array(instance),
})
type Wire = z.infer<typeof wire>
export type SceneV1 = Omit<Wire,'recipes'> & {recipes:RecipeV1[]}
export type SceneKind = SceneV1['kind']
export type SceneInstance = SceneV1['instances'][number]
export type DecodeSceneResult = {ok:true, scene:SceneV1} | {ok:false, error:string}

class SceneError extends Error {}

// Bound both arrays before iterating or producing per-item validation errors.
function checkCounts(value:unknown) {
  if (!value || typeof value !== 'object' || !('v' in value) || value.v !== 1)
    throw new SceneError('不支持此场景版本，请更新工坊后重试')
  if (!('kind' in value) || typeof value.kind !== 'string' || !Object.hasOwn(SCENE_LIMITS,value.kind))
    throw new SceneError('场景用途无效')
  const {min,max,theme} = SCENE_LIMITS[value.kind as SceneKind]
  if (!('theme' in value) || value.theme !== theme) throw new SceneError('场景用途与题材不匹配')
  if (!('instances' in value) || !Array.isArray(value.instances) ||
      value.instances.length < min || value.instances.length > max)
    throw new SceneError('场景实例数量应为 ' + min + ' 至 ' + max)
  if (!('recipes' in value) || !Array.isArray(value.recipes) || value.recipes.length > max)
    throw new SceneError('场景配方字典无效或超过 ' + max + ' 项')
}

function validate(value:unknown):Wire {
  const result = wire.safeParse(value)
  if (!result.success) throw new SceneError('场景格式有误，请检查描述、环境参数、配方和实例')
  const scene = result.data
  if (scene.instances.some(i => i.recipe >= scene.recipes.length))
    throw new SceneError('场景实例引用了不存在的配方')
  return scene
}

// CRC-32/ISO-HDLC over the ASCII version and payload, including their separator.
function checksum(body:string):string {
  let crc = 0xffffffff
  for (let i = 0; i < body.length; i++) {
    crc ^= body.charCodeAt(i)
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
  }
  return ((~crc) >>> 0).toString(16).padStart(8,'0')
}

export function encodeScene(input:SceneV1):string {
  checkCounts(input)
  const recipes = input.recipes.map(recipe => {
    if (recipe?.theme !== input.theme) throw new SceneError('字典配方与场景题材不匹配')
    try { return base64url(packRecipe(recipe)) }
    catch { throw new SceneError('场景中的配方无效或过大') }
  })
  const scene = validate({...input,recipes})
  // Compare full canonical bytes, never the short (potentially colliding) recipeId.
  const unique = new Map<string,number>()
  for (const code of recipes) if (!unique.has(code)) unique.set(code,unique.size)
  for (const item of scene.instances) item.recipe = unique.get(recipes[item.recipe])!
  scene.recipes = [...unique.keys()]
  const bytes = utf8.encode(JSON.stringify(scene))
  if (bytes.length > MAX_SCENE_BYTES) throw new SceneError('场景数据过大，请减少作品或描述')
  const body = 'LS1.' + base64url(deflateSync(bytes,{level:9}))
  const code = body + '.' + checksum(body)
  if (code.length > MAX_SCENE_CODE) throw new SceneError('场景口令过长，请减少作品')
  return code
}

export function decodeScene(input:string):DecodeSceneResult {
  try {
    if (typeof input !== 'string' || input.length > MAX_SCENE_CODE + 4096)
      throw new SceneError('场景输入无效或过长')
    let code = input.trim()
    if (code.includes('#')) {
      const params = new URLSearchParams(code.slice(code.indexOf('#') + 1))
      if (params.has('r') || params.getAll('s').length !== 1) throw new SceneError('请提供唯一的场景分享链接')
      code = params.get('s')!
    }
    if (code.length > MAX_SCENE_CODE) throw new SceneError('场景口令过长')
    if (/^LS\d+\./.test(code) && !code.startsWith('LS1.')) throw new SceneError('不支持此场景版本')
    const match = /^(LS1\.([\w-]+))\.([0-9a-f]{8})$/.exec(code)
    if (!match) throw new SceneError('场景格式有误，请粘贴完整的 LS1 口令或分享链接')
    const [,body,payload,crc] = match
    if (checksum(body) !== crc) throw new SceneError('场景口令校验失败，请重新复制')
    const bytes = inflateSync(fromBase64url(payload), {out:new Uint8Array(MAX_SCENE_BYTES + 1)})
    if (bytes.length > MAX_SCENE_BYTES) throw new SceneError('解压后的场景数据过大')
    const raw:unknown = JSON.parse(decoder.decode(bytes))
    checkCounts(raw)
    const scene = validate(raw)
    if (new Set(scene.recipes).size !== scene.recipes.length) throw new SceneError('场景字典中有重复配方')
    const recipes = scene.recipes.map(key => {
      const recipe = unpackRecipe(fromBase64url(key))
      if (recipe.theme !== scene.theme) throw new SceneError('字典配方与场景题材不匹配')
      if (base64url(packRecipe(recipe)) !== key) throw new SceneError('字典配方编码不规范')
      return recipe
    })
    return {ok:true,scene:{...scene,recipes}}
  } catch (error) {
    return {ok:false,error:error instanceof SceneError ? error.message : '无法读取场景，数据损坏或配方无效'}
  }
}

export function sceneLink(scene:SceneV1, origin?:string):string {
  const code = encodeScene(scene)
  const link = shareDirectory(scene.theme,origin)
  link.hash = 's=' + code
  return link.href
}
