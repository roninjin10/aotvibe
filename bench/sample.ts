export function sample(seed: number, count: number): number {
  let state = seed
  let hits = 0
  for (let i = 0; i < count; i++) {
    state = (state * 48271) % 2147483647
    const x = state & 32767
    state = (state * 48271) % 2147483647
    const y = state & 32767
    if (x * x + y * y < 1073741824) hits++
  }
  return hits
}
