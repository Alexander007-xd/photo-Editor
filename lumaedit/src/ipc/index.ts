import { invoke } from '@tauri-apps/api/core'
import { EditState, Preset } from '../types/edit'

export async function listLuts(): Promise<string[]> {
  try {
    return await invoke<string[]>('list_luts')
  } catch (e) {
    console.error('Failed to list LUTs:', e)
    return []
  }
}

export async function readLut(lutId: string): Promise<string> {
  return await invoke<string>('read_lut', { lutId })
}

export async function importLut(srcPath: string): Promise<string> {
  return await invoke<string>('import_lut', { srcPath })
}

export async function listPresets(): Promise<Preset[]> {
  try {
    return await invoke<Preset[]>('list_presets')
  } catch (e) {
    console.error('Failed to list presets:', e)
    return []
  }
}

export async function savePreset(preset: Preset): Promise<void> {
  await invoke('save_preset', { preset })
}

export async function deletePreset(id: string): Promise<void> {
  await invoke('delete_preset', { id })
}

export async function listFolderImages(dir: string): Promise<string[]> {
  return invoke<string[]>('list_folder_images', { dir })
}

export async function loadEdit(path: string): Promise<EditState | null> {
  return invoke<EditState | null>('load_edit', { path })
}

export async function saveEdit(path: string, state: EditState): Promise<void> {
  await invoke('save_edit', { path, state })
}

export async function readImageBytes(path: string): Promise<number[]> {
  return invoke<number[]>('read_image_bytes', { path })
}

