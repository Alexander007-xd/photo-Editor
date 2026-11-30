import { EditState } from '../types/edit'
import { defaults } from './defaults'

export interface PhotoSessionDependencies {
  flushPendingSave: () => Promise<void>
  readImageBytes: (path: string) => Promise<number[]>
  loadEdit: (path: string) => Promise<EditState | null>
  decodeImage: (this: Window, blob: Blob) => Promise<ImageBitmap>
}

export interface LoadedPhotoSession {
  imageBitmap: ImageBitmap
  editState: EditState
}

function mimeTypeForPath(path: string): string {
  const extension = path.split('.').pop()?.toLowerCase()
  switch (extension) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    case 'webp':
      return 'image/webp'
    default:
      throw new Error(`Unsupported image format: ${extension ?? 'unknown'}`)
  }
}

export async function loadPhotoSession(
  path: string,
  dependencies: PhotoSessionDependencies
): Promise<LoadedPhotoSession> {
  await dependencies.flushPendingSave()

  const [bytes, savedEdit] = await Promise.all([
    dependencies.readImageBytes(path),
    dependencies.loadEdit(path),
  ])
  const imageBitmap = await dependencies.decodeImage.call(
    window,
    new Blob([new Uint8Array(bytes)], { type: mimeTypeForPath(path) })
  )

  return {
    imageBitmap,
    editState: savedEdit
      ? { ...savedEdit, sourcePath: path }
      : { ...defaults, sourcePath: path },
  }
}
