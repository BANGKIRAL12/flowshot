type CacheEntry = {
  url: string
  blob: Blob
  refs: number
}

const cache = new Map<string, CacheEntry>()

export function acquireObjectUrl(assetId: string, blob: Blob): string {
  const cached = cache.get(assetId)

  if (cached !== undefined && cached.blob === blob) {
    cached.refs += 1
    return cached.url
  }

  if (cached !== undefined) {
    URL.revokeObjectURL(cached.url)
  }

  const url = URL.createObjectURL(blob)
  cache.set(assetId, { url, blob, refs: 1 })
  return url
}

export function getObjectUrl(assetId: string, blob: Blob): string {
  return acquireObjectUrl(assetId, blob)
}

export function hasObjectUrl(assetId: string): boolean {
  return cache.has(assetId)
}

export function releaseObjectUrl(assetId: string): void {
  const cached = cache.get(assetId)

  if (cached === undefined) {
    return
  }

  cached.refs -= 1

  if (cached.refs > 0) {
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
