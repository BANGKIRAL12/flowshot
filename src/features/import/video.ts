import { addAsset } from '@/db/repo'
import { strings } from '@/lib/strings'
import type { Asset } from '@/types/model'
import { ImportError } from './image'

export const MAX_VIDEO_BYTES = 300 * 1024 * 1024

const THUMBNAIL_MAX_SIZE = 480
const TARGET_FRAME_COUNT = 8
const MEDIA_TIMEOUT_MS = 20000

const SUPPORTED_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime'])

const EXTENSION_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
}

type CapturedFrame = {
  ts: number
  width: number
  height: number
  blob: Blob
  thumb: Blob
}

type VideoDerivatives = {
  width: number
  height: number
  duration: number
  frames: CapturedFrame[]
  thumb: Blob
}

export type VideoImportResult = {
  asset: Asset
  frames: Asset[]
}

function resolveVideoMime(file: File): string | null {
  const type = file.type.toLowerCase().split(';')[0].trim()

  if (SUPPORTED_MIME.has(type)) {
    return type
  }

  if (type.startsWith('video/')) {
    return null
  }

  const extension = file.name.split('.').pop()?.toLowerCase()
  return extension === undefined ? null : (EXTENSION_MIME[extension] ?? null)
}

export function isVideoFile(file: File): boolean {
  const type = file.type.toLowerCase()

  if (type.startsWith('video/')) {
    return true
  }

  const extension = file.name.split('.').pop()?.toLowerCase()
  return extension !== undefined && extension in EXTENSION_MIME
}

export function validateVideoFile(file: File): string {
  const mime = resolveVideoMime(file)

  if (mime === null) {
    throw new ImportError('UNSUPPORTED', file.name, strings.impor.formatTidakDidukung)
  }

  if (file.size > MAX_VIDEO_BYTES) {
    throw new ImportError('VIDEO_TOO_LARGE', file.name, strings.impor.videoTerlaluBesar(file.name))
  }

  return mime
}

function loadMetadata(video: HTMLVideoElement, url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false

    const cleanup = () => {
      window.clearTimeout(timer)
      video.removeEventListener('loadedmetadata', handleLoaded)
      video.removeEventListener('error', handleError)
    }

    const fail = (error: Error) => {
      if (settled) {
        return
      }

      settled = true
      cleanup()
      reject(error)
    }

    const handleLoaded = () => {
      if (settled) {
        return
      }

      if (video.videoWidth === 0 || video.videoHeight === 0) {
        fail(new Error('Ukuran video tidak valid.'))
        return
      }

      settled = true
      cleanup()
      resolve()
    }

    const handleError = () => {
      fail(new Error('Video tidak dapat dibaca.'))
    }

    const timer = window.setTimeout(() => {
      fail(new Error('Video tidak dapat dibaca.'))
    }, MEDIA_TIMEOUT_MS)

    video.addEventListener('loadedmetadata', handleLoaded)
    video.addEventListener('error', handleError)
    video.src = url
    video.load()
  })
}

function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false

    const cleanup = () => {
      window.clearTimeout(timer)
      video.removeEventListener('seeked', handleSeeked)
      video.removeEventListener('error', handleError)
    }

    const fail = (error: Error) => {
      if (settled) {
        return
      }

      settled = true
      cleanup()
      reject(error)
    }

    const handleSeeked = () => {
      if (settled) {
        return
      }

      settled = true
      cleanup()
      resolve()
    }

    const handleError = () => {
      fail(new Error('Frame video tidak dapat dibaca.'))
    }

    const timer = window.setTimeout(() => {
      fail(new Error('Frame video tidak dapat dibaca.'))
    }, MEDIA_TIMEOUT_MS)

    video.addEventListener('seeked', handleSeeked)
    video.addEventListener('error', handleError)
    video.currentTime = time
  })
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Gagal membuat frame video.'))
        }
      },
      type,
      quality,
    )
  })
}

async function drawToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  try {
    return await canvasToBlob(canvas, 'image/webp', 0.85)
  } catch {
    return canvasToBlob(canvas, 'image/png')
  }
}

async function captureFrame(video: HTMLVideoElement, ts: number): Promise<CapturedFrame> {
  const width = video.videoWidth
  const height = video.videoHeight

  if (width === 0 || height === 0) {
    throw new Error('Ukuran frame tidak valid.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d')

  if (!context) {
    throw new Error('Canvas tidak tersedia.')
  }

  context.drawImage(video, 0, 0, width, height)

  const blob = await drawToBlob(canvas)
  const scale = Math.min(1, THUMBNAIL_MAX_SIZE / Math.max(width, height))
  const thumbWidth = Math.max(1, Math.round(width * scale))
  const thumbHeight = Math.max(1, Math.round(height * scale))
  const thumbCanvas = document.createElement('canvas')
  thumbCanvas.width = thumbWidth
  thumbCanvas.height = thumbHeight

  const thumbContext = thumbCanvas.getContext('2d')

  if (!thumbContext) {
    throw new Error('Canvas tidak tersedia.')
  }

  thumbContext.drawImage(canvas, 0, 0, thumbWidth, thumbHeight)
  const thumb = await drawToBlob(thumbCanvas)

  return { ts, width, height, blob, thumb }
}

async function createVideoDerivatives(file: File): Promise<VideoDerivatives> {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.preload = 'auto'
  video.muted = true
  video.playsInline = true

  try {
    await loadMetadata(video, url)

    const width = video.videoWidth
    const height = video.videoHeight
    const duration = video.duration

    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error('Durasi video tidak valid.')
    }

    const frameCount =
      duration < 1
        ? Math.max(1, Math.round(duration * TARGET_FRAME_COUNT))
        : TARGET_FRAME_COUNT
    const frames: CapturedFrame[] = []

    for (let index = 0; index < frameCount; index += 1) {
      const ts = ((index + 0.5) / frameCount) * duration
      const target = Math.min(ts, Math.max(0, duration - 0.05))
      await seekVideo(video, target)
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve())
      })
      frames.push(await captureFrame(video, ts))
    }

    const first = frames[0]

    if (first === undefined) {
      throw new Error('Frame video tidak tersedia.')
    }

    return { width, height, duration, frames, thumb: first.thumb }
  } finally {
    video.pause()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

export async function importVideo(file: File, projectId: string): Promise<VideoImportResult> {
  const mime = validateVideoFile(file)
  let derivatives: VideoDerivatives

  try {
    derivatives = await createVideoDerivatives(file)
  } catch (error) {
    if (error instanceof ImportError) {
      throw error
    }

    throw new ImportError(
      'VIDEO_DECODE_FAILED',
      file.name,
      strings.impor.videoTidakDapatDibaca,
    )
  }

  const asset = await addAsset(projectId, {
    kind: 'video',
    mime,
    name: file.name,
    size: file.size,
    width: derivatives.width,
    height: derivatives.height,
    duration: derivatives.duration,
    blob: file,
    thumb: derivatives.thumb,
  })

  const frames: Asset[] = []

  for (let index = 0; index < derivatives.frames.length; index += 1) {
    const frame = derivatives.frames[index]

    if (frame === undefined) {
      continue
    }

    const frameAsset = await addAsset(projectId, {
      kind: 'frame',
      mime: frame.blob.type,
      name: `${file.name} #${index + 1}`,
      size: frame.blob.size,
      width: frame.width,
      height: frame.height,
      ts: frame.ts,
      parentAssetId: asset.id,
      blob: frame.blob,
      thumb: frame.thumb,
    })

    frames.push(frameAsset)
  }

  return { asset, frames }
}
