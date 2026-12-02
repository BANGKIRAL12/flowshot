export const LOW_QUOTA_RATIO = 0.1

const QUOTA_CHECK_INTERVAL_MS = 30_000

let lowQuotaWarned = false
let lastQuotaCheck = 0

export type StorageEstimate = {
  usage: number
  quota: number
  remainingRatio: number
  low: boolean
}

export async function getStorageEstimate(): Promise<StorageEstimate | null> {
  if (typeof navigator.storage?.estimate !== 'function') {
    return null
  }

  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate()

    if (quota <= 0) {
      return null
    }

    const remainingRatio = Math.max(0, quota - usage) / quota

    return {
      usage,
      quota,
      remainingRatio,
      low: remainingRatio < LOW_QUOTA_RATIO,
    }
  } catch {
    return null
  }
}

export async function shouldWarnLowQuota(): Promise<boolean> {
  if (lowQuotaWarned) {
    return false
  }

  const now = Date.now()

  if (now - lastQuotaCheck < QUOTA_CHECK_INTERVAL_MS) {
    return false
  }

  lastQuotaCheck = now
  const estimate = await getStorageEstimate()

  if (estimate === null || !estimate.low) {
    return false
  }

  lowQuotaWarned = true
  return true
}

export function isQuotaExceededError(error: unknown): boolean {
  if (error instanceof DOMException) {
    return (
      error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22 ||
      error.code === 1014
    )
  }

  if (error instanceof Error) {
    const name = error.name.toLowerCase()
    const message = error.message.toLowerCase()

    if (name.includes('quota') || message.includes('quota')) {
      return true
    }

    const nested = (error as { cause?: unknown; inner?: unknown }).cause ??
      (error as { inner?: unknown }).inner

    if (nested !== undefined && nested !== error) {
      return isQuotaExceededError(nested)
    }
  }

  return false
}
