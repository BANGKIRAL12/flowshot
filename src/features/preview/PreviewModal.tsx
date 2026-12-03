import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { getAsset } from '@/db/repo'
import {
  useAssetFullUrl,
  useAssetThumbUrl,
} from '@/features/canvas/useAssetThumbUrl'
import { formatDuration } from '@/lib/format'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import { useUiStore } from '@/store/uiStore'
import type { Asset } from '@/types/model'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'video[controls]',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function useFrameAssets(framesKey: string): Asset[] {
  const [frames, setFrames] = useState<Asset[]>([])

  useEffect(() => {
    if (framesKey === '') {
      setFrames([])
      return
    }

    let cancelled = false
    const assetIds = framesKey.split(',')

    void Promise.all(assetIds.map((assetId) => getAsset(assetId)))
      .then((assets) => {
        if (cancelled) {
          return
        }

        setFrames(
          assets
            .filter((asset): asset is Asset => asset !== undefined)
            .sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0)),
        )
      })
      .catch(() => {
        if (!cancelled) {
          setFrames([])
        }
      })

    return () => {
      cancelled = true
    }
  }, [framesKey])

  return frames
}

function FrameThumb({
  asset,
  onSelect,
}: {
  asset: Asset
  onSelect: (ts: number) => void
}) {
  const url = useAssetThumbUrl(asset.id)
  const ts = asset.ts ?? 0

  return (
    <button
      type="button"
      aria-label={`${strings.pratinjau.frameKunci} ${formatDuration(ts)}`}
      title={`${strings.pratinjau.frameKunci} ${formatDuration(ts)}`}
      onClick={() => onSelect(ts)}
      className="group flex w-28 shrink-0 flex-col gap-1 rounded-[8px] border border-white/15 bg-white/5 p-1 text-left transition-colors hover:border-primary"
    >
      <span className="flex h-16 items-center justify-center overflow-hidden rounded-[6px] bg-black/40">
        {url === null ? (
          <span className="text-[10px] text-white/50">{strings.block.memuatMedia}</span>
        ) : (
          <img src={url} alt="" className="max-h-full max-w-full object-contain" />
        )}
      </span>
      <span className="font-mono text-[10px] text-white/70">
        {formatDuration(ts)}
      </span>
    </button>
  )
}

export function PreviewModal() {
  const preview = useUiStore((state) => state.preview)
  const closePreview = useUiStore((state) => state.closePreview)
  const setPreviewStep = useUiStore((state) => state.setPreviewStep)
  const node = useProjectStore((state) =>
    preview === null
      ? undefined
      : state.nodes.find((candidate) => candidate.id === preview.nodeId),
  )
  const videoRef = useRef<HTMLVideoElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const steps = node?.type === 'flow' ? node.data.steps : []
  const requestedStep = preview?.stepIndex ?? 0
  const stepIndex =
    steps.length === 0 ? 0 : Math.min(Math.max(requestedStep, 0), steps.length - 1)
  const currentStep = node?.type === 'flow' ? steps[stepIndex] : undefined
  const assetId =
    node?.type === 'single' ? node.data.assetId : (currentStep?.assetId ?? null)
  const mediaKind = node?.type === 'single' ? node.data.mediaKind : 'image'
  const url = useAssetFullUrl(assetId)
  const framesKey =
    node?.type === 'single' && node.data.mediaKind === 'video'
      ? node.data.frameAssetIds.join(',')
      : ''
  const frames = useFrameAssets(framesKey)
  const open = preview !== null && node !== undefined && assetId !== null

  useEffect(() => {
    if (!open) {
      return
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closePreview()
        return
      }

      if (event.key !== 'Tab') {
        return
      }

      const root = rootRef.current

      if (root === null) {
        return
      }

      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.getClientRects().length > 0)

      if (focusable.length === 0) {
        event.preventDefault()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      const inside = active instanceof Node && root.contains(active)

      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault()
          last.focus()
        }
      } else if (!inside || active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)
    const timer = window.setTimeout(() => closeRef.current?.focus(), 0)

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      document.body.style.overflow = previousOverflow
      window.clearTimeout(timer)
    }
  }, [open, closePreview])

  if (!open || preview === null || node === undefined || assetId === null) {
    return null
  }

  const canPrevious = node.type === 'flow' && stepIndex > 0
  const canNext = node.type === 'flow' && stepIndex < steps.length - 1
  const title = node.data.title === '' ? node.data.code : node.data.title
  const subtitle =
    currentStep === undefined
      ? null
      : `${currentStep.code}${currentStep.label === '' ? '' : ` · ${currentStep.label}`}`

  const seekTo = (ts: number) => {
    const video = videoRef.current

    if (video === null) {
      return
    }

    video.currentTime = ts
    void video.play().catch(() => undefined)
  }

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={strings.pratinjau.judul}
      className="fixed inset-0 z-[60] text-white"
    >
      <div
        aria-hidden="true"
        onClick={closePreview}
        className="absolute inset-0 bg-black/95"
      />
      <div className="relative z-10 flex h-full flex-col">
        <header className="flex items-start justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{title}</p>
            <p className="truncate font-mono text-xs text-white/60">
              {subtitle ?? (node.type === 'flow' ? strings.pratinjau.judul : node.data.code)}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label={strings.pratinjau.tutup}
            title={strings.pratinjau.tutup}
            onClick={closePreview}
            className="rounded-[8px] p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <div className="relative flex min-h-0 flex-1 items-center justify-center px-14">
          {canPrevious ? (
            <button
              type="button"
              aria-label={strings.pratinjau.sebelumnya}
              title={strings.pratinjau.sebelumnya}
              onClick={() => setPreviewStep(stepIndex - 1)}
              className="absolute left-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <ChevronLeft size={24} aria-hidden="true" />
            </button>
          ) : null}

          {url === null ? (
            <p className="text-sm text-white/60">{strings.block.memuatMedia}</p>
          ) : mediaKind === 'video' && node.type === 'single' ? (
            <video
              key={assetId}
              ref={videoRef}
              src={url}
              controls
              playsInline
              className="max-h-full max-w-full rounded-[8px] bg-black"
            />
          ) : (
            <img
              src={url}
              alt={title}
              className="max-h-full max-w-full rounded-[8px] object-contain"
            />
          )}

          {canNext ? (
            <button
              type="button"
              aria-label={strings.pratinjau.berikutnya}
              title={strings.pratinjau.berikutnya}
              onClick={() => setPreviewStep(stepIndex + 1)}
              className="absolute right-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <ChevronRight size={24} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {node.type === 'flow' && steps.length > 0 ? (
          <p className="px-4 py-2 text-center font-mono text-xs text-white/60">
            {stepIndex + 1} / {steps.length}
          </p>
        ) : null}

        {mediaKind === 'video' && frames.length > 0 ? (
          <div className="border-t border-white/10 px-4 py-3">
            <p className="mb-2 text-xs font-medium text-white/70">
              {strings.pratinjau.frameKunci}
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {frames.map((frame) => (
                <FrameThumb key={frame.id} asset={frame} onSelect={seekTo} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
