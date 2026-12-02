export const MEDIUM_PRESET = {
  maxSide: 1280,
  quality: 0.75,
} as const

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

async function decodeImage(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      }
    } catch {
      // Coba fallback lewat elemen gambar di bawah.
    }
  }

  const url = URL.createObjectURL(blob)

  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()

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
): Promise<CompressedImage> {
  const decoded = await decodeImage(source)

  try {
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

    return {
      blob: await canvasToBlob(canvas, 'image/jpeg', quality),
      width,
      height,
    }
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
