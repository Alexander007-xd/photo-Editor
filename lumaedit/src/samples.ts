import landscapeUrl from './assets/images/sample_landscape_golden.jpg'
import portraitUrl from './assets/images/sample_portrait_studio.jpg'
import streetUrl from './assets/images/sample_street_twilight.jpg'
import { hasBrowserImage, registerBrowserImageBytes } from './ipc/browserStore'

export interface SamplePhoto {
  id: string
  title: string
  subtitle: string
  path: string
  url: string
}

export const SAMPLE_PHOTOS: SamplePhoto[] = [
  {
    id: 'alpine-golden',
    title: 'Alpine Golden Hour',
    subtitle: 'Landscape · Dynamic HDR',
    path: '/photos/sample_landscape_golden.jpg',
    url: landscapeUrl,
  },
  {
    id: 'window-portrait',
    title: 'Window Portrait',
    subtitle: 'Portrait · Natural skin tones',
    path: '/photos/sample_portrait_studio.jpg',
    url: portraitUrl,
  },
  {
    id: 'twilight-alley',
    title: 'Twilight Cobblestone',
    subtitle: 'Street · Warm/cool contrast',
    path: '/photos/sample_street_twilight.jpg',
    url: streetUrl,
  },
]

let preloaded = false

/**
 * Ensures sample photos are fetched and registered in the virtual photo folder
 * so Filmstrip and readImageBytes work identically to user-uploaded files.
 */
export async function ensureSamplePhotoLoaded(targetPath?: string): Promise<void> {
  const samplesToLoad = targetPath
    ? SAMPLE_PHOTOS.filter((s) => s.path === targetPath)
    : SAMPLE_PHOTOS

  await Promise.all(
    samplesToLoad.map(async (sample) => {
      if (hasBrowserImage(sample.path)) return
      const res = await fetch(sample.url)
      if (!res.ok) throw new Error(`Failed to fetch sample photo: ${sample.title}`)
      const buf = await res.arrayBuffer()
      registerBrowserImageBytes(sample.path, Array.from(new Uint8Array(buf)))
    })
  )

  if (!preloaded && targetPath) {
    preloaded = true
    // Preload sibling samples quietly so Filmstrip populates with all 3 photos
    void Promise.all(
      SAMPLE_PHOTOS.map(async (sample) => {
        if (hasBrowserImage(sample.path)) return
        try {
          const res = await fetch(sample.url)
          if (!res.ok) return
          const buf = await res.arrayBuffer()
          registerBrowserImageBytes(sample.path, Array.from(new Uint8Array(buf)))
        } catch {
          // Ignore background preload errors
        }
      })
    )
  }
}
