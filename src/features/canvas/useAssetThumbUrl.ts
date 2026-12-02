import { useEffect, useState } from 'react'

import { getAsset } from '@/db/repo'
import { acquireObjectUrl, releaseObjectUrl } from '@/lib/objectUrls'

const blobCache = new Map<string, Promise<Blob | null>>()
const fullBlobCache = new Map<string, Promise<Blob | null>>()

function loadThumbBlob(assetId: string): Promise<Blob | null> {
  const cached = blobCache.get(assetId)

  if (cached !== undefined) {
    return cached
  }

  const promise = getAsset(assetId)
    .then((asset) => (asset === undefined ? null : (asset.thumb ?? null)))
    .catch(() => null)

  blobCache.set(assetId, promise)
  return promise
}

function loadFullBlob(assetId: string): Promise<Blob | null> {
  const cached = fullBlobCache.get(assetId)

  if (cached !== undefined) {
    return cached
  }

  const promise = getAsset(assetId)
    .then((asset) => (asset === undefined ? null : asset.blob))
    .catch(() => null)

  fullBlobCache.set(assetId, promise)
  return promise
}

function useObjectUrl(
  assetId: string | null,
  cacheKey: string | null,
  loadBlob: (id: string) => Promise<Blob | null>,
  onRelease?: (id: string) => void,
): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (assetId === null || cacheKey === null) {
      setUrl(null)
      return
    }

    let cancelled = false
    let acquiredKey: string | null = null
    setUrl(null)

    void loadBlob(assetId).then((blob) => {
      if (cancelled || blob === null) {
        return
      }

      acquiredKey = cacheKey
      setUrl(acquireObjectUrl(cacheKey, blob))
    })

    return () => {
      cancelled = true

      if (acquiredKey !== null) {
        releaseObjectUrl(acquiredKey)
        onRelease?.(assetId)
      }
    }
  }, [assetId, cacheKey, loadBlob, onRelease])

  return url
}

export function useAssetThumbUrl(assetId: string | null): string | null {
  return useObjectUrl(assetId, assetId, loadThumbBlob)
}

function releaseFullBlob(assetId: string): void {
  fullBlobCache.delete(assetId)
}

export function useAssetFullUrl(assetId: string | null): string | null {
  return useObjectUrl(
    assetId,
    assetId === null ? null : `${assetId}:full`,
    loadFullBlob,
    releaseFullBlob,
  )
}

export function useAssetDuration(assetId: string | null): number | null {
  const [duration, setDuration] = useState<number | null>(null)

  useEffect(() => {
    if (assetId === null) {
      setDuration(null)
      return
    }

    let cancelled = false

    void getAsset(assetId)
      .then((asset) => {
        if (!cancelled) {
          setDuration(asset?.duration ?? null)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDuration(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [assetId])

  return duration
}
