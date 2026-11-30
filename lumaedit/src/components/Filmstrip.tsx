import React, { useEffect, useRef, useState } from 'react'
import { listFolderImages, readImageBytes } from '../ipc'

export interface FilmstripProps {
  currentPath: string
  onSelectImage: (path: string) => void
  onError: (message: string) => void
}

interface FilmstripImage {
  path: string
}

interface FilmstripThumbnailProps {
  path: string
  fileName: string
  isCurrent: boolean
  onSelectImage: (path: string) => void
  onError: (message: string) => void
}

function joinPath(dir: string, fileName: string): string {
  const separator = dir.includes('\\') && !dir.includes('/') ? '\\' : '/'
  return `${dir}${dir.endsWith('/') || dir.endsWith('\\') ? '' : separator}${fileName}`
}

function normalizePath(path: string): string {
  return path.replace(/[\\/]/g, '\\').toLowerCase()
}

function mimeTypeForPath(path: string): string {
  const extension = path.split('.').pop()?.toLowerCase()
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  if (extension === 'png') return 'image/png'
  return 'image/webp'
}

function FilmstripThumbnail({
  path,
  fileName,
  isCurrent,
  onSelectImage,
  onError,
}: FilmstripThumbnailProps): React.JSX.Element {
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null
    let observer: IntersectionObserver | null = null

    const loadThumbnail = async () => {
      try {
        const bytes = await readImageBytes(path)
        const url = URL.createObjectURL(
          new Blob([new Uint8Array(bytes)], { type: mimeTypeForPath(path) })
        )
        if (cancelled) {
          URL.revokeObjectURL(url)
          return
        }
        objectUrl = url
        setThumbnailUrl(url)
      } catch (error) {
        if (!cancelled) {
          onError(
            `Failed to load photo thumbnail: ${error instanceof Error ? error.message : String(error)}`
          )
        }
      }
    }

    const element = buttonRef.current
    if (!element || typeof IntersectionObserver === 'undefined') {
      void loadThumbnail()
    } else {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer?.disconnect()
          void loadThumbnail()
        }
      })
      observer.observe(element)
    }

    return () => {
      cancelled = true
      observer?.disconnect()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [onError, path])

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={fileName}
      onClick={() => onSelectImage(path)}
      style={{
        width: '60px',
        height: '60px',
        backgroundColor: 'var(--panel-2)',
        borderRadius: 'var(--radius-6)',
        border: `2px solid ${isCurrent ? 'var(--accent)' : 'var(--border)'}`,
        cursor: 'pointer',
        overflow: 'hidden',
        flexShrink: 0,
        padding: 0,
      }}
      title={fileName}
    >
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={`Thumbnail for ${fileName}`}
          loading="lazy"
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      ) : (
        <span aria-hidden="true" />
      )}
    </button>
  )
}

export function Filmstrip({
  currentPath,
  onSelectImage,
  onError,
}: FilmstripProps): React.JSX.Element {
  const [images, setImages] = useState<FilmstripImage[]>([])

  useEffect(() => {
    let cancelled = false
    const lastSlash = Math.max(
      currentPath.lastIndexOf('/'),
      currentPath.lastIndexOf('\\')
    )
    if (lastSlash === -1) {
      setImages([])
      return
    }

    const dir = currentPath.substring(0, lastSlash)
    setImages([])

    const loadImages = async () => {
      const fileNames = await listFolderImages(dir)
      if (!cancelled) {
        setImages(fileNames.map((fileName) => ({ path: joinPath(dir, fileName) })))
      }
    }

    void loadImages().catch((error: unknown) => {
      if (!cancelled) {
        onError(
          `Failed to list folder photos: ${error instanceof Error ? error.message : String(error)}`
        )
      }
    })

    return () => {
      cancelled = true
    }
  }, [currentPath, onError])

  if (images.length <= 1) {
    return <div />
  }

  return (
    <div
      style={{
        height: '84px',
        backgroundColor: 'var(--panel)',
        borderTop: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        gap: '12px',
        overflowX: 'auto',
      }}
    >
      {images.map(({ path }) => {
        const isCurrent = normalizePath(path) === normalizePath(currentPath)
        const fileName = path.split('/').pop()?.split('\\').pop() || path
        return (
          <FilmstripThumbnail
            key={path}
            path={path}
            fileName={fileName}
            isCurrent={isCurrent}
            onSelectImage={onSelectImage}
            onError={onError}
          />
        )
      })}
    </div>
  )
}
