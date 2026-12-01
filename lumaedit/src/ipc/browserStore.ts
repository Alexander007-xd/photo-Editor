import { defaults } from '../state/defaults'
import { EditState, Preset } from '../types/edit'
import { createBuiltinLuts } from '../engine/lutPresets'

const EDITS_STORAGE_KEY = 'lumaedit:edits:v1'
const PRESETS_STORAGE_KEY = 'lumaedit:presets:v1'

const imageFiles = new Map<string, number[]>()
const editStore = new Map<string, EditState>()
const customPresets = new Map<string, Preset>()
const lutStore = new Map<string, string>(createBuiltinLuts())

let storageHydrated = false

function cloneDefaultsData(): Preset['data'] {
  return {
    basic: { ...defaults.basic },
    curves: {
      master: defaults.curves.master.map((p) => ({ ...p })),
      red: defaults.curves.red.map((p) => ({ ...p })),
      green: defaults.curves.green.map((p) => ({ ...p })),
      blue: defaults.curves.blue.map((p) => ({ ...p })),
    },
    hsl: {
      red: { ...defaults.hsl.red },
      orange: { ...defaults.hsl.orange },
      yellow: { ...defaults.hsl.yellow },
      green: { ...defaults.hsl.green },
      aqua: { ...defaults.hsl.aqua },
      blue: { ...defaults.hsl.blue },
      purple: { ...defaults.hsl.purple },
      magenta: { ...defaults.hsl.magenta },
    },
    grading: {
      shadows: { ...defaults.grading.shadows },
      midtones: { ...defaults.grading.midtones },
      highlights: { ...defaults.grading.highlights },
      blending: defaults.grading.blending,
      balance: defaults.grading.balance,
    },
    lut: { ...defaults.lut },
    effects: { ...defaults.effects },
  }
}

function makeBuiltinPreset(
  id: string,
  name: string,
  modify: (data: Preset['data']) => void
): Preset {
  const data = cloneDefaultsData()
  modify(data)
  return { id, name, builtin: true, data }
}

const BUILTIN_PRESETS: Preset[] = [
  makeBuiltinPreset('clean-boost', 'Clean Boost', (d) => {
    d.basic.exposure = 0.25
    d.basic.contrast = 12
    d.basic.vibrance = 16
  }),
  makeBuiltinPreset('warm-portrait', 'Warm Portrait', (d) => {
    d.basic.temperature = 14
    d.basic.tint = 4
    d.basic.highlights = -12
    d.basic.shadows = 12
    d.hsl.orange.lum = 8
    d.hsl.orange.sat = -6
  }),
  makeBuiltinPreset('cool-cinema', 'Cool Cinema', (d) => {
    d.basic.temperature = -14
    d.basic.tint = -4
    d.basic.contrast = 16
    d.grading.shadows.hue = 210
    d.grading.shadows.sat = 22
  }),
  makeBuiltinPreset('teal-and-orange', 'Teal & Orange', (d) => {
    d.grading.shadows.hue = 192
    d.grading.shadows.sat = 28
    d.grading.highlights.hue = 32
    d.grading.highlights.sat = 24
    d.basic.contrast = 10
  }),
  makeBuiltinPreset('matte-fade', 'Matte Fade', (d) => {
    d.basic.contrast = -14
    d.basic.blacks = 18
    d.curves.master = [
      { x: 0, y: 0.06 },
      { x: 0.25, y: 0.23 },
      { x: 0.75, y: 0.77 },
      { x: 1, y: 0.96 },
    ]
    d.effects.vignetteAmount = 14
  }),
  makeBuiltinPreset('black-and-white', 'Black & White', (d) => {
    d.basic.saturation = -100
    d.basic.contrast = 24
  }),
  makeBuiltinPreset('vivid-landscape', 'Vivid Landscape', (d) => {
    d.basic.contrast = 18
    d.basic.saturation = 14
    d.basic.vibrance = 24
    d.basic.highlights = -18
    d.basic.shadows = 16
  }),
  makeBuiltinPreset('soft-film', 'Soft Film', (d) => {
    d.basic.contrast = -8
    d.basic.highlights = -20
    d.basic.shadows = 12
    d.lut = { lutId: 'Film Portra Warm.cube', intensity: 70 }
    d.effects.vignetteAmount = 18
    d.effects.vignetteMidpoint = 58
  }),
]

function hydrateFromStorage(): void {
  if (storageHydrated || typeof localStorage === 'undefined') return
  storageHydrated = true
  try {
    const rawEdits = localStorage.getItem(EDITS_STORAGE_KEY)
    if (rawEdits) {
      const parsed = JSON.parse(rawEdits) as Record<string, EditState>
      for (const [key, value] of Object.entries(parsed)) {
        editStore.set(key, value)
      }
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    const rawPresets = localStorage.getItem(PRESETS_STORAGE_KEY)
    if (rawPresets) {
      const parsed = JSON.parse(rawPresets) as Preset[]
      for (const preset of parsed) {
        customPresets.set(preset.id, preset)
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistEdits(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(EDITS_STORAGE_KEY, JSON.stringify(Object.fromEntries(editStore.entries())))
  } catch {
    // Ignore storage write errors
  }
}

function persistPresets(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(
      PRESETS_STORAGE_KEY,
      JSON.stringify(Array.from(customPresets.values()))
    )
  } catch {
    // Ignore storage write errors
  }
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
  )
}

export function registerBrowserImageBytes(path: string, bytes: number[]): void {
  imageFiles.set(path, bytes)
}

export function hasBrowserImage(path: string): boolean {
  return imageFiles.has(path)
}

export async function registerBrowserImageFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const path = `/photos/${file.name}`
  imageFiles.set(path, Array.from(new Uint8Array(buffer)))
  return path
}

export function readBrowserImageBytes(path: string): number[] {
  const bytes = imageFiles.get(path)
  if (!bytes) {
    throw new Error(`Image not found in browser session: ${path}`)
  }
  return bytes
}

export function listBrowserFolderImages(dir: string): string[] {
  const normalizedDir = dir.replace(/[\\/]+$/, '')
  const results: string[] = []
  for (const fullPath of imageFiles.keys()) {
    const lastSlash = Math.max(fullPath.lastIndexOf('/'), fullPath.lastIndexOf('\\'))
    const parent = lastSlash >= 0 ? fullPath.slice(0, lastSlash) : ''
    if (parent === normalizedDir) {
      results.push(fullPath.slice(lastSlash + 1))
    }
  }
  return results
}

export function loadBrowserEdit(path: string): EditState | null {
  hydrateFromStorage()
  return editStore.get(path) ?? null
}

export function saveBrowserEdit(path: string, state: EditState): void {
  hydrateFromStorage()
  editStore.set(path, state)
  persistEdits()
}

export function clearAllBrowserEdits(): void {
  editStore.clear()
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(EDITS_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }
}

export function listBrowserPresets(): Preset[] {
  hydrateFromStorage()
  const merged = [...BUILTIN_PRESETS]
  for (const preset of customPresets.values()) {
    const existingIndex = merged.findIndex((p) => p.id === preset.id)
    if (existingIndex >= 0) {
      merged[existingIndex] = preset
    } else {
      merged.push(preset)
    }
  }
  return merged
}

export function saveBrowserPreset(preset: Preset): void {
  hydrateFromStorage()
  customPresets.set(preset.id, preset)
  persistPresets()
}

export function deleteBrowserPreset(id: string): void {
  hydrateFromStorage()
  if (BUILTIN_PRESETS.some((p) => p.id === id)) {
    throw new Error('Cannot delete built-in preset')
  }
  customPresets.delete(id)
  persistPresets()
}

export function listBrowserLuts(): string[] {
  return Array.from(lutStore.keys())
}

export function readBrowserLut(lutId: string): string {
  const content = lutStore.get(lutId)
  if (!content) {
    throw new Error(`LUT not found: ${lutId}`)
  }
  return content
}

export function importBrowserLut(srcPath: string): string {
  const fileName = srcPath.split('/').pop()?.split('\\').pop() || srcPath
  if (!lutStore.has(fileName)) {
    const first = lutStore.values().next().value
    if (first) lutStore.set(fileName, first)
  }
  return fileName
}

export function importBrowserLutContent(fileName: string, content: string): string {
  const safeName = fileName.endsWith('.cube') ? fileName : `${fileName}.cube`
  lutStore.set(safeName, content)
  return safeName
}
