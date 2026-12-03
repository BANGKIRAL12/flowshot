import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { strings } from '@/lib/strings'

export type ToastTipe = 'info' | 'sukses' | 'galat'

export type ToastAction = {
  label: string
  onClick: () => void
}

type ToastItem = {
  id: number
  pesan: string
  tipe: ToastTipe
  aksi?: ToastAction
}

type ToastContextValue = {
  showToast: (pesan: string, tipe?: ToastTipe, aksi?: ToastAction) => void
  dismissToast: (id: number) => void
}

const TOAST_DURATION_MS = 4000

const ToastContext = createContext<ToastContextValue | null>(null)

const iconByType: Record<ToastTipe, LucideIcon> = {
  info: Info,
  sukses: CheckCircle2,
  galat: AlertCircle,
}

const colorByType: Record<ToastTipe, string> = {
  info: 'text-primary',
  sukses: 'text-secondary',
  galat: 'text-accent',
}

type ToastProps = {
  pesan: string
  tipe: ToastTipe
  aksi?: ToastAction
  onDismiss: () => void
}

export function Toast({ pesan, tipe, aksi, onDismiss }: ToastProps) {
  const Icon = iconByType[tipe]

  return (
    <div
      role={tipe === 'galat' ? 'alert' : 'status'}
      className="pointer-events-auto flex items-start gap-3 rounded-[12px] border border-border bg-surface p-3 text-text shadow-lg"
    >
      <Icon
        size={18}
        aria-hidden="true"
        className={['mt-0.5 shrink-0', colorByType[tipe]].join(' ')}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm">{pesan}</p>
        {aksi ? (
          <button
            type="button"
            onClick={aksi.onClick}
            className="mt-2 rounded-[6px] bg-primary px-2.5 py-1 text-xs font-medium text-on-primary transition-colors hover:opacity-90"
          >
            {aksi.label}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        aria-label={strings.toast.tutup}
        title={strings.toast.tutup}
        onClick={onDismiss}
        className="rounded-[6px] p-1 text-text-muted transition-colors hover:text-text"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismissToast = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer !== undefined) {
      clearTimeout(timer)
      timers.current.delete(id)
    }

    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (pesan: string, tipe: ToastTipe = 'info', aksi?: ToastAction) => {
      const id = nextId.current
      nextId.current += 1

      setToasts((current) => [...current, { id, pesan, tipe, aksi }])

      if (aksi) {
        return
      }

      const timer = setTimeout(() => {
        dismissToast(id)
      }, TOAST_DURATION_MS)
      timers.current.set(id, timer)
    },
    [dismissToast],
  )

  useEffect(() => {
    const pending = timers.current

    return () => {
      pending.forEach((timer) => clearTimeout(timer))
      pending.clear()
    }
  }, [])

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label={strings.toast.wilayah}
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            pesan={toast.pesan}
            tipe={toast.tipe}
            aksi={toast.aksi}
            onDismiss={() => dismissToast(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)

  if (context === null) {
    throw new Error('useToast harus dipakai di dalam ToastProvider.')
  }

  return context
}
