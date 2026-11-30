import { open } from '@tauri-apps/plugin-dialog'

export async function chooseImageFile(): Promise<string | null> {
  const selection = await open({
    multiple: false,
    filters: [
      {
        name: 'Images',
        extensions: ['jpg', 'jpeg', 'png', 'webp'],
      },
    ],
  })

  return typeof selection === 'string' ? selection : null
}
