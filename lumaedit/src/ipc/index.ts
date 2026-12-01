import { invoke } from '@tauri-apps/api/core'
import { EditState, Preset } from '../types/edit'
import {
  deleteBrowserPreset,
  importBrowserLut,
  isTauriRuntime,
  listBrowserFolderImages,
  listBrowserLuts,
  listBrowserPresets,
  loadBrowserEdit,
  readBrowserImageBytes,
  readBrowserLut,
  saveBrowserEdit,
  saveBrowserPreset,
} from './browserStore'

export async function listLuts(): Promise<string[]> {
  if (!isTauriRuntime()) {
    return listBrowserLuts()
  }
  try {
    return await invoke<string[]>('list_luts')
  } catch (e) {
    console.error('Failed to list LUTs:', e)
    return []
  }
}

export async function readLut(lutId: string): Promise<string> {
  if (!isTauriRuntime()) {
    return readBrowserLut(lutId)
  }
  return await invoke<string>('read_lut', { lutId })
}

export async function importLut(srcPath: string): Promise<string> {
  if (!isTauriRuntime()) {
    return importBrowserLut(srcPath)
  }
  return await invoke<string>('import_lut', { srcPath })
}

export async function listPresets(): Promise<Preset[]> {
  if (!isTauriRuntime()) {
    return listBrowserPresets()
  }
  try {
    return await invoke<Preset[]>('list_presets')
  } catch (e) {
    console.error('Failed to list presets:', e)
    return []
  }
}

export async function savePreset(preset: Preset): Promise<void> {
  if (!isTauriRuntime()) {
    saveBrowserPreset(preset)
    return
  }
  await invoke('save_preset', { preset })
}

export async function deletePreset(id: string): Promise<void> {
  if (!isTauriRuntime()) {
    deleteBrowserPreset(id)
    return
  }
  await invoke('delete_preset', { id })
}

export async function listFolderImages(dir: string): Promise<string[]> {
  if (!isTauriRuntime()) {
    return listBrowserFolderImages(dir)
  }
  return invoke<string[]>('list_folder_images', { dir })
}

export async function loadEdit(path: string): Promise<EditState | null> {
  if (!isTauriRuntime()) {
    return loadBrowserEdit(path)
  }
  return invoke<EditState | null>('load_edit', { path })
}

export async function saveEdit(path: string, state: EditState): Promise<void> {
  if (!isTauriRuntime()) {
    saveBrowserEdit(path, state)
    return
  }
  await invoke('save_edit', { path, state })
}

export async function readImageBytes(path: string): Promise<number[]> {
  if (!isTauriRuntime()) {
    return readBrowserImageBytes(path)
  }
  return invoke<number[]>('read_image_bytes', { path })
}
