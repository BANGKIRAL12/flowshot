type CacheEntry = {
  url: string
  blob: Blob
}

const cache = new Map<string, CacheEntry>()

export function getObjectUrl(assetId: string, blob: Blob): string {
  const cached = cache.get(assetId)

  if (cached && cached.blob === blob) {
    return cached.url
  }

  if (cached) {
    URL.revokeObjectURL(cached.url)
  }

  const url = URL.createObjectURL(blob)
  cache.set(assetId, { url, blob })
  return url
}

export function hasObjectUrl(assetId: string): boolean {
  return cache.has(assetId)
}

export function releaseObjectUrl(assetId: string): void {
  const cached = cache.get(assetId)

  if (!cached) {
    return
  }

  URL.revokeObjectURL(cached.url)
  cache.delete(assetId)
}

export function releaseObjectUrls(assetIds: Iterable<string>): void {
  for (const assetId of assetIds) {
    releaseObjectUrl(assetId)
  }
}

export function clearObjectUrls(): void {
  for (const cached of cache.values()) {
    URL.revokeObjectURL(cached.url)
  }

  cache.clear()
}
