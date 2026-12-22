// Narrow, flat-background selections can lose small glyphs when resized to the detector grid.
// Reject ambiguous layouts (columns, photos, borders) and leave them to the detector.
export function textRows({ width, height, data }: ImageData): [number, number][] | null {
  if (height > 160 || width < 6 * height || width > 2560) return null
  const foreground = (i: number): boolean =>
    Math.max(
      Math.abs(data[i] - data[0]),
      Math.abs(data[i + 1] - data[1]),
      Math.abs(data[i + 2] - data[2])
    ) > 48
  const spans: [number, number][] = []
  let start = -1
  for (let y = 0; y <= height; y++) {
    let ink = 0
    if (y < height) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4
        if (data[i + 3] !== 255) return null
        if (foreground(i)) ink++
      }
    }
    if (ink > width * 0.8) return null
    if (ink && start < 0) start = y
    if (!ink && start >= 0) {
      if (
        y - start < 8 ||
        y - start > 48 ||
        (spans.length && start - spans[spans.length - 1][1] < 3)
      )
        return null
      spans.push([start, y])
      start = -1
    }
  }
  if (!spans.length || spans.length > 4) return null
  for (const [top, bottom] of spans) {
    // Avoid excessively wide recognition tensors and merging separate columns.
    if (width > 80 * (bottom - top)) return null
    let lastInk = -1
    for (let x = 0; x < width; x++) {
      for (let y = top; y < bottom; y++) {
        if (!foreground((y * width + x) * 4)) continue
        if (lastInk >= 0 && x - lastInk > 3 * (bottom - top)) return null
        lastInk = x
        break
      }
    }
  }
  return spans.map(([top, bottom], index) => {
    const pad = Math.ceil((bottom - top) / 4)
    const first = Math.max(top - pad, index ? Math.ceil((spans[index - 1][1] + top) / 2) : 0)
    const last = Math.min(
      bottom + pad,
      spans[index + 1] ? Math.ceil((bottom + spans[index + 1][0]) / 2) : height
    )
    return [first, last - first]
  })
}
