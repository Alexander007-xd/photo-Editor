// Built-in procedural 3D .cube LUT generators (17x17x17) for creative filmic color grading

type RGB = [number, number, number]

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function smoothCurve(x: number, strength: number): number {
  // Subtle S-curve contrast around 0.5
  const s = x * x * (3 - 2 * x)
  return clamp01(x * (1 - strength) + s * strength)
}

function buildCubeString(
  title: string,
  size: number,
  transform: (rgb: RGB) => RGB
): string {
  const lines: string[] = [`TITLE "${title}"`, `LUT_3D_SIZE ${size}`]
  const denom = size - 1
  for (let bIdx = 0; bIdx < size; bIdx++) {
    const b = bIdx / denom
    for (let gIdx = 0; gIdx < size; gIdx++) {
      const g = gIdx / denom
      for (let rIdx = 0; rIdx < size; rIdx++) {
        const r = rIdx / denom
        const [or, og, ob] = transform([r, g, b])
        lines.push(
          `${clamp01(or).toFixed(5)} ${clamp01(og).toFixed(5)} ${clamp01(ob).toFixed(5)}`
        )
      }
    }
  }
  return lines.join('\n')
}

export function createBuiltinLuts(): Map<string, string> {
  const size = 17
  const luts = new Map<string, string>()

  // 1. Film Portra Warm — creamy warm highlights, soft rolled shadows, natural skin warmth
  luts.set(
    'Film Portra Warm.cube',
    buildCubeString('Film Portra Warm', size, ([r, g, b]) => {
      const y = luma(r, g, b)
      // Lift shadows softly & warm midtones/highlights
      let nr = smoothCurve(r, 0.25) * 1.03 + 0.018 * (1 - y)
      let ng = smoothCurve(g, 0.22) * 1.01 + 0.012 * (1 - y)
      let nb = smoothCurve(b, 0.2) * 0.94 + 0.015 * (1 - y)
      // Gentle pastel highlight rolloff
      if (y > 0.7) {
        nr = nr * 0.98 + 0.02
        ng = ng * 0.97 + 0.015
      }
      return [nr, ng, nb]
    })
  )

  // 2. Cine Teal & Orange — cool cyan shadows, amber-orange skin/highlights, cinematic contrast
  luts.set(
    'Cine Teal & Orange.cube',
    buildCubeString('Cine Teal & Orange', size, ([r, g, b]) => {
      const y = luma(r, g, b)
      const shadowW = Math.pow(1 - y, 1.6)
      const hiW = Math.pow(y, 1.4)
      let nr = smoothCurve(r, 0.45)
      let ng = smoothCurve(g, 0.4)
      let nb = smoothCurve(b, 0.42)
      // Push shadows teal, highlights warm orange
      nr = nr - 0.09 * shadowW + 0.08 * hiW
      ng = ng + 0.03 * shadowW + 0.02 * hiW
      nb = nb + 0.1 * shadowW - 0.09 * hiW
      return [nr, ng, nb]
    })
  )

  // 3. Fuji Classic Chrome — restrained saturation, deep reds, cool slate blues, crisp editorial contrast
  luts.set(
    'Fuji Classic Chrome.cube',
    buildCubeString('Fuji Classic Chrome', size, ([r, g, b]) => {
      const cr = smoothCurve(r, 0.38)
      const cg = smoothCurve(g, 0.38)
      const cb = smoothCurve(b, 0.38)
      const y = luma(cr, cg, cb)
      // Desaturate slightly while keeping warm skin/reds richer than blues/greens
      const sat = 0.84
      let nr = y + (cr - y) * 0.95
      let ng = y + (cg - y) * sat
      let nb = y + (cb - y) * 0.78
      // Slight cool cast in shadows
      nb += 0.02 * (1 - y)
      return [nr, ng, nb]
    })
  )

  // 4. Golden Hour Matte — faded black floor, warm amber glow, dreamy sunset tone
  luts.set(
    'Golden Hour Matte.cube',
    buildCubeString('Golden Hour Matte', size, ([r, g, b]) => {
      const matteLift = 0.045
      const nr = matteLift + smoothCurve(r, 0.2) * (0.97 - matteLift) + 0.045
      const ng = matteLift + smoothCurve(g, 0.2) * (0.94 - matteLift) + 0.015
      const nb = matteLift + smoothCurve(b, 0.2) * (0.86 - matteLift) - 0.02
      return [nr, ng, nb]
    })
  )

  // 5. Bleach Bypass — high-contrast silver-retained desaturated cinema look
  luts.set(
    'Bleach Bypass.cube',
    buildCubeString('Bleach Bypass', size, ([r, g, b]) => {
      const y = luma(r, g, b)
      const sc = smoothCurve(y, 0.75)
      const nr = smoothCurve(r, 0.6) * 0.55 + sc * 0.45
      const ng = smoothCurve(g, 0.6) * 0.55 + sc * 0.45
      const nb = smoothCurve(b, 0.6) * 0.55 + sc * 0.45
      return [nr, ng, nb]
    })
  )

  // 6. Noir Monochrome — contrasty B&W with rich blacks and subtle selenium highlight tone
  luts.set(
    'Noir Monochrome.cube',
    buildCubeString('Noir Monochrome', size, ([r, g, b]) => {
      // Weighted red-sensitive panchromatic B&W mix
      const pan = clamp01(0.32 * r + 0.56 * g + 0.12 * b)
      const c = smoothCurve(pan, 0.65)
      return [c * 1.01, c, c * 0.97]
    })
  )

  return luts
}
