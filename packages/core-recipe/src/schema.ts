import { z } from 'zod'

export const THEMES = ['flora', 'coral', 'potion'] as const
export const GROUPS = ['topology', 'style', 'physics', 'daynight', 'audio'] as const
export const MAX_STROKES = 64
export const MAX_JSON = 5120
export const MAX_BINARY = 4096
const uint = (max: number) => z.number().int().min(0).max(max)
const text = (size: number) => z.string().min(1).max(size).refine(s => s.isWellFormed() && !/[\u0000-\u001f]/.test(s))
const key = z.string().regex(/^[a-zA-Z][\w-]{0,30}$/).refine(k => k !== 'constructor' && k !== 'prototype')
const params = z.record(key, z.number().min(0).max(1)).refine(v => Object.keys(v).length <= 32)
const unit = z.number().min(0).max(1)

// Keep the original text rules unchanged for legacy LF1 fields.
export const NoteSchema = text(120).refine(s => !/[\u007f-\u009f]/.test(s))

export const StrokeSchema = z.strictObject({
  x: unit, y: unit, r: unit, color: uint(7), pigment: unit, t: uint(65535),
})
const credit = z.strictObject({
  id: text(32), author: text(32), role: z.enum(['original', 'remix', 'parent']),
})
export const RecipeSchema = z.strictObject({
  v: z.literal(1), theme: z.enum(THEMES), species: text(48), seed: uint(0xffffffff),
  topology: params, style: params, physics: params, daynight: params, audio: params,
  palette: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(1).max(8),
  strokes: z.array(StrokeSchema).max(MAX_STROKES),
  lineage: z.strictObject({
    parents: z.array(text(32)).max(2), author: text(32).optional(), remixOf: text(32).optional(),
    name: text(48).optional(), credits: z.array(credit).max(24).optional(), note: NoteSchema.optional(),
  }),
}).superRefine((r, ctx) => {
  if (r.strokes.some(s => s.color >= r.palette.length))
    ctx.addIssue({code:'custom', message:'笔迹引用了不存在的颜色', path:['strokes']})
})
export type RecipeV1 = z.infer<typeof RecipeSchema>
export type Theme = RecipeV1['theme']
export type Stroke = z.infer<typeof StrokeSchema>
export type Lineage = RecipeV1['lineage']
export type Group = typeof GROUPS[number]

export function migrate(input: unknown): RecipeV1 {
  if (!input || typeof input !== 'object' || !('v' in input) || input.v !== 1)
    throw new Error('不支持此配方版本，请更新工坊后重试')
  return RecipeSchema.parse(input)
}

export const quantize = (n: number, max = 255) => Math.round(n * max) / max

export function canonical(input: RecipeV1): RecipeV1 {
  const r = migrate(input)
  for (const k of GROUPS) {
    r[k] = Object.fromEntries(Object.keys(r[k]).sort().map(p => [p, quantize(r[k][p])]))
  }
  r.palette = r.palette.map(v => v.toUpperCase())
  r.strokes = r.strokes.map(s => ({...s, x: quantize(s.x,1023), y: quantize(s.y,1023),
    r: quantize(s.r), pigment: quantize(s.pigment)}))
  if (new TextEncoder().encode(JSON.stringify(r)).length >= MAX_JSON)
    throw new Error('配方超过 5 KB，请减少笔迹或参数')
  return r
}
