import { open } from '@tauri-apps/plugin-dialog'
import { isTauriRuntime, registerBrowserImageFile } from '../ipc/browserStore'

const isMockedOpen =
  typeof open === 'function' && 'mock' in (open as unknown as Record<string, unknown>)

function chooseBrowserImageFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'
    input.style.display = 'none'

    let settled = false
    const cleanup = () => {
      window.removeEventListener('focus', handleWindowFocus)
      input.remove()
    }

    const finish = (value: string | null) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(value)
    }

    const handleWindowFocus = () => {
      setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          finish(null)
        }
      }, 300)
    }

    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (!file) {
        finish(null)
        return
      }
      registerBrowserImageFile(file)
        .then((virtualPath) => finish(virtualPath))
        .catch((err) => {
          if (!settled) {
            settled = true
            cleanup()
            reject(err)
          }
        })
    })

    input.addEventListener('cancel', () => {
      finish(null)
    })

    window.addEventListener('focus', handleWindowFocus)
    document.body.appendChild(input)
    input.click()
  })
}

export async function chooseImageFile(): Promise<string | null> {
  if (isTauriRuntime() || isMockedOpen) {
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

  return chooseBrowserImageFile()
}
