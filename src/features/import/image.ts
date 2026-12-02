import { addAsset } from '@/db/repo'
import type { Asset } from '@/types/model'
import { createImageDerivatives } from './thumbnails'

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024

const SUPPORTED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
])

const EXTENSION_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
}

export type ImportErrorCode =
  | 'UNSUPPORTED'
  | 'TOO_LARGE'
  | 'DECODE_FAILED'
  | 'VIDEO_TOO_LARGE'
  | 'VIDEO_DECODE_FAILED'

export class ImportError extends Error {
  readonly code: ImportErrorCode
  readonly fileName: string

  constructor(code: ImportErrorCode, fileName: string, message: string) {
    super(message)
    this.name = 'ImportError'
    this.code = code
    this.fileName = fileName
  }
}

function supportsAvif(): boolean {
  return typeof createImageBitmap === 'function' || 'ImageDecoder' in window
}

function resolveImageMime(file: File): string | null {
  const type = file.type.toLowerCase()

  if (type.startsWith('image/')) {
    return type
  }

  const extension = file.name.split('.').pop()?.toLowerCase()
  return extension === undefined ? null : (EXTENSION_MIME[extension] ?? null)
}

export function validateImageFile(file: File): string {
  const mime = resolveImageMime(file)

  if (mime === null || !SUPPORTED_MIME.has(mime) || (mime === 'image/avif' && !supportsAvif())) {
    throw new ImportError('UNSUPPORTED', file.name, 'Format tidak didukung')
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new ImportError('TOO_LARGE', file.name, 'Ukuran berkas melebihi 25 MB')
  }

  return mime
}

export async function importImage(file: File, projectId: string): Promise<Asset> {
  const mime = validateImageFile(file)

  try {
    const { width, height, thumb } = await createImageDerivatives(file)

    return await addAsset(projectId, {
      kind: 'image',
      mime,
      name: file.name,
      size: file.size,
      width,
      height,
      blob: file,
      thumb,
    })
  } catch (error) {
    if (error instanceof ImportError) {
      throw error
    }

    throw new ImportError('DECODE_FAILED', file.name, 'Gambar tidak dapat dibaca')
  }
}
