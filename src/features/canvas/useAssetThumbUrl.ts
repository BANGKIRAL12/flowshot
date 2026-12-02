import { useEffect, useState } from 'react'

import { getAsset } from '@/db/repo'
import { getObjectUrl } from '@/lib/objectUrls'

const blobCache = new Map<string, Promise<Blob | null>>()

function loadThumbBlob(assetId: string): Promise<Blob | null> {
  const cached = blobCache.get(assetId)

  if (cached !== undefined) {
    return cached
  }

  const promise = getAsset(assetId)
    .then((asset) => (asset === undefined ? null : (asset.thumb ?? asset.blob)))
    .catch(() => null)

  blobCache.set(assetId, promise)
  return promise
}

export function useAssetThumbUrl(assetId: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (assetId === null) {
      setUrl(null)
      return
    }

    let cancelled = false
    setUrl(null)

    void loadThumbBlob(assetId).then((blob) => {
      if (cancelled || blob === null) {
        return
      }

      setUrl(getObjectUrl(assetId, blob))
    })

    return () => {
      cancelled = true
    }
  }, [assetId])

  return url
}
