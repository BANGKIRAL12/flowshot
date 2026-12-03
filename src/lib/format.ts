const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(value: number): string {
  return dateTimeFormatter.format(new Date(value))
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00'
  }

  const total = Math.round(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remaining = total % 60

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
  }

  return `${minutes}:${String(remaining).padStart(2, '0')}`
}

const sizeFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 1,
})

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB'
  }

  const kb = bytes / 1024

  if (kb < 1024) {
    return `${sizeFormatter.format(kb)} KB`
  }

  return `${sizeFormatter.format(kb / 1024)} MB`
}
