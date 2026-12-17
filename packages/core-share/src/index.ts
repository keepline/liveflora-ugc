import { deflateSync, inflateSync } from 'fflate'
import { MAX_BINARY, packRecipe, unpackRecipe } from '@liveflora/core-recipe'
import type { RecipeV1 } from '@liveflora/core-recipe'
import { base64url, fromBase64url } from './encoding.ts'
import { decodeScene, MAX_SCENE_CODE } from './scene.ts'
import type { SceneV1 } from './scene.ts'
export * from './scene.ts'
export { qrCanvas, scanImage, shareCard, pngBlob } from './media.ts'

// QR version 40, byte mode, M. Reserve room for the host and path.
export const MAX_CODE = 2200
export const MAX_QR_BYTES = 2331
export type DecodeResult = {ok:true, recipe:RecipeV1} | {ok:false, error:string}
const utf8 = new TextEncoder()

export function crc8(bytes: Uint8Array): number {
  let crc = 0
  for (const b of bytes) {
    crc ^= b
    for (let i=0; i<8; i++) crc = ((crc << 1) ^ ((crc & 128) ? 7 : 0)) & 255
  }
  return crc
}
const checksum = (s:string) => crc8(utf8.encode(s)).toString(16).padStart(2,'0')

export function encodeRecipe(recipe:RecipeV1): string {
  const payload = base64url(deflateSync(packRecipe(recipe),{level:9}))
  const body = 'LF1.' + recipe.theme + '.' + payload
  const code = body + '.' + checksum(body)
  if (code.length > MAX_CODE) throw new Error('口令超过 2200 字符，请精简配方')
  return code
}

export function readHash(hash = location.hash): string | null {
  return new URLSearchParams(hash.slice(hash.indexOf('#') + 1)).get('r')
}

export function shareLink(recipe:RecipeV1, origin = location.origin): string {
  const link = new URL('/' + recipe.theme + '/', origin)
  link.hash = 'r=' + encodeRecipe(recipe)
  if (utf8.encode(link.href).length > MAX_QR_BYTES) throw new Error('链接太长，请缩短域名或精简配方')
  return link.href
}

export function writeHash(recipe:RecipeV1) {
  history.replaceState(history.state, '', '#r=' + encodeRecipe(recipe))
}

export function decodeRecipe(input:string): DecodeResult {
  try {
    const text = input.trim()
    const code = text.includes('#') ? readHash(text) ?? '' : text
    if (code.length > MAX_CODE) throw new Error()
    const match = /^(LF1\.(flora|coral|potion)\.([\w-]+))\.([0-9a-f]{2})$/.exec(code)
    if (!match) return {ok:false,error:'口令格式有误，请粘贴完整的 LF1 口令或分享链接'}
    const [,body,theme,payload,crc] = match
    if (checksum(body) !== crc) return {ok:false,error:'口令校验失败，请重新复制或扫码'}
    const packed = fromBase64url(payload)
    const data = inflateSync(packed, {out:new Uint8Array(MAX_BINARY+1)})
    const recipe = unpackRecipe(data)
    if (recipe.theme !== theme) throw new Error()
    return {ok:true,recipe}
  } catch {
    return {ok:false,error:'无法读取配方，数据损坏、过大或版本不受支持'}
  }
}

export type DecodeAnyResult =
  | {ok:true, type:'recipe', recipe:RecipeV1}
  | {ok:true, type:'scene', scene:SceneV1}
  | {ok:false, error:string}

export function decodeAny(input:string):DecodeAnyResult {
  if (typeof input !== 'string' || input.length > MAX_SCENE_CODE + 4096)
    return {ok:false,error:'分享内容格式有误或过长'}
  const text = input.trim()
  const hash = text.includes('#') ? new URLSearchParams(text.slice(text.indexOf('#') + 1)) : null
  if (hash ? hash.has('s') : text.startsWith('LS')) {
    const result = decodeScene(text)
    return result.ok ? {...result,type:'scene'} : result
  }
  const result = decodeRecipe(text)
  return result.ok ? {...result,type:'recipe'} : result
}
