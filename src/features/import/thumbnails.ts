const THUMBNAIL_MAX_SIZE = 480

type DecodedImage = {
  source: CanvasImageSource
  width: number
  height: number
  dispose: () => void
}

export type ImageDerivatives = {
  width: number
  height: number
  thumb: Blob
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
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

  const url = URL.createObjectURL(file)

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

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Gagal membuat thumbnail.'))
        }
      },
      type,
      quality,
    )
  })
}

export async function createImageDerivatives(file: File): Promise<ImageDerivatives> {
  const decoded = await decodeImage(file)

  try {
    if (decoded.width === 0 || decoded.height === 0) {
      throw new Error('Ukuran gambar tidak valid.')
    }

    const scale = Math.min(1, THUMBNAIL_MAX_SIZE / Math.max(decoded.width, decoded.height))
    const width = Math.max(1, Math.round(decoded.width * scale))
    const height = Math.max(1, Math.round(decoded.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')

    if (!context) {
      throw new Error('Canvas tidak tersedia.')
    }

    context.drawImage(decoded.source, 0, 0, width, height)

    let thumb: Blob

    try {
      thumb = await canvasToBlob(canvas, 'image/webp', 0.82)
    } catch {
      thumb = await canvasToBlob(canvas, 'image/png')
    }

    return { width: decoded.width, height: decoded.height, thumb }
  } finally {
    decoded.dispose()
  }
}
