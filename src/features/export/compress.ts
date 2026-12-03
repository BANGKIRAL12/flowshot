export type ExportQuality = 'rendah' | 'sedang' | 'tinggi'

export type QualityPreset = {
  maxSide: number
  quality: number
  bytesPerPixel: number
}

export const QUALITY_PRESETS: Record<ExportQuality, QualityPreset> = {
  rendah: { maxSide: 800, quality: 0.6, bytesPerPixel: 0.18 },
  sedang: { maxSide: 1280, quality: 0.75, bytesPerPixel: 0.3 },
  tinggi: { maxSide: 1920, quality: 0.85, bytesPerPixel: 0.45 },
}

export const MEDIUM_PRESET = QUALITY_PRESETS.sedang

export type CompressedImage = {
  blob: Blob
  width: number
  height: number
}

type DecodedImage = {
  source: CanvasImageSource
  width: number
  height: number
  dispose: () => void
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted === true) {
    throw new DOMException('Ekspor dibatalkan.', 'AbortError')
  }
}

async function decodeImage(blob: Blob, signal?: AbortSignal): Promise<DecodedImage> {
  throwIfAborted(signal)

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)

      if (signal?.aborted === true) {
        bitmap.close()
        throwIfAborted(signal)
      }

      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error
      }

      // Coba fallback lewat elemen gambar di bawah.
    }
  }

  const url = URL.createObjectURL(blob)

  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    throwIfAborted(signal)

    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      dispose: () => URL.revokeObjectURL(url),
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob !== null) {
          resolve(blob)
        } else {
          reject(new Error('Gagal mengompres gambar.'))
        }
      },
      type,
      quality,
    )
  })
}

export async function compressImage(
  source: Blob,
  maxSide: number = MEDIUM_PRESET.maxSide,
  quality: number = MEDIUM_PRESET.quality,
  signal?: AbortSignal,
): Promise<CompressedImage> {
  throwIfAborted(signal)
  const decoded = await decodeImage(source, signal)

  try {
    throwIfAborted(signal)

    if (decoded.width === 0 || decoded.height === 0) {
      throw new Error('Ukuran gambar tidak valid.')
    }

    const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height))
    const width = Math.max(1, Math.round(decoded.width * scale))
    const height = Math.max(1, Math.round(decoded.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')

    if (context === null) {
      throw new Error('Canvas tidak tersedia.')
    }

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(decoded.source, 0, 0, width, height)
    throwIfAborted(signal)

    const blob = await canvasToBlob(canvas, 'image/jpeg', quality)
    throwIfAborted(signal)

    return { blob, width, height }
  } finally {
    decoded.dispose()
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('Gagal membaca gambar.'))
      }
    }

    reader.onerror = () => {
      reject(reader.error ?? new Error('Gagal membaca gambar.'))
    }

    reader.readAsDataURL(blob)
  })
}
