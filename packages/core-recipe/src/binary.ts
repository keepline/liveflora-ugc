import { canonical, GROUPS, MAX_BINARY, THEMES } from './schema.ts'
import type { RecipeV1, Stroke } from './schema.ts'

const utf8 = new TextEncoder()
const decoder = new TextDecoder('utf-8', {fatal:true})
const invalid = () => new Error('配方数据不完整或格式错误')

export function packRecipe(input: RecipeV1): Uint8Array {
  const r = canonical(input)
  const out: number[] = [1, THEMES.indexOf(r.theme)]
  const word = (n: number) => out.push(n & 255, (n >>> 8) & 255)
  function string(value: string) {
    const bytes = utf8.encode(value)
    word(bytes.length)
    out.push(...bytes)
  }
  word(r.seed)
  word(r.seed >>> 16)
  string(r.species)
  for (const group of GROUPS) {
    const entries = Object.entries(r[group])
    out.push(entries.length)
    for (const [key, value] of entries) {
      string(key)
      out.push(Math.round(value * 255))
    }
  }
  out.push(r.palette.length)
  for (const c of r.palette) {
    const rgb = parseInt(c.slice(1),16)
    out.push(rgb >>> 16, (rgb >>> 8) & 255, rgb & 255)
  }
  out.push(r.strokes.length)
  for (const s of r.strokes) {
    const bits = Math.round(s.x*1023) | (Math.round(s.y*1023) << 10) | (s.color << 20)
    word(bits)
    out.push(bits >>> 16, Math.round(s.r*255), Math.round(s.pigment*255))
    word(s.t)
  }
  string(JSON.stringify(r.lineage))
  if (out.length > MAX_BINARY) throw new Error('紧凑配方过长，请减少参数')
  return Uint8Array.from(out)
}

export function unpackRecipe(bytes: Uint8Array): RecipeV1 {
  let pos = 0
  function byte() {
    if (pos >= bytes.length) throw invalid()
    return bytes[pos++]
  }
  const word = () => byte() | (byte() << 8)
  function string() {
    const len = word()
    if (pos + len > bytes.length) throw invalid()
    pos += len
    return decoder.decode(bytes.subarray(pos-len,pos))
  }
  if (bytes.length > MAX_BINARY || byte() !== 1) throw invalid()
  const theme = THEMES[byte()]
  const seed = (word() | (word() << 16)) >>> 0
  const species = string()
  function params() {
    const values: Record<string,number> = Object.create(null)
    const n = byte()
    if (n > 32) throw invalid()
    for (let i = 0; i < n; i++) {
      const k = string()
      if (k in values) throw invalid()
      values[k] = byte()/255
    }
    return values
  }
  const [topology,style,physics,daynight,audio] = GROUPS.map(params)
  const palette = Array.from({length:byte()}, () =>
    '#' + ((byte()<<16) | (byte()<<8) | byte()).toString(16).padStart(6,'0'))
  const strokes = Array.from({length:byte()}, (): Stroke => {
    const bits = word() | (byte() << 16)
    return {x:(bits & 1023)/1023, y:((bits >>> 10) & 1023)/1023, color:bits >>> 20,
      r:byte()/255, pigment:byte()/255, t:word()}
  })
  const lineage = JSON.parse(string())
  if (pos !== bytes.length) throw invalid()
  return canonical({v:1,theme,species,seed,topology,style,physics,daynight,audio,palette,strokes,lineage})
}
