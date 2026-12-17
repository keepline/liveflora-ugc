export const STREAMS = ['topology', 'style', 'variant', 'audio', 'mutation'] as const
export type Stream = typeof STREAMS[number]

export function hash32(x: number): number {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return (x ^ (x >>> 16)) >>> 0
}

export function deriveSeed(seed: number, label: string): number {
  let h = (seed ^ 0x811c9dc5) >>> 0
  for (let i = 0; i < label.length; i++) h = Math.imul(h ^ label.charCodeAt(i), 0x01000193)
  return hash32(h)
}

export function hashToString(value: number | string): string {
  return (typeof value === 'number' ? hash32(value) : deriveSeed(0, value))
    .toString(36).padStart(7, '0')
}

export function mulberry32(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createRng(seed: number) {
  const float = mulberry32(seed)
  const range = (min: number, max: number) => min + (max - min) * float()
  const int = (min: number, max: number) => {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min) throw new RangeError('无效整数区间')
    return Math.floor(range(min, max + 1))
  }
  return {
    float, range, int, hashToString,
    pick<T>(items: readonly T[]): T {
      if (!items.length) throw new RangeError('不能从空列表抽取')
      return items[int(0, items.length - 1)]
    },
    gaussian(mean = 0, sigma = 1) {
      return mean + sigma * Math.sqrt(-2 * Math.log(1 - float())) * Math.cos(2 * Math.PI * float())
    },
    fork: (label: string) => createRng(deriveSeed(seed, label)),
  }
}
export type Rng = ReturnType<typeof createRng>
