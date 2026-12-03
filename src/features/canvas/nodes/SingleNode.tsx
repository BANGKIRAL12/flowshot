import { Handle, Position, type NodeProps } from '@xyflow/react'
import { ImagePlus, Play } from 'lucide-react'
import { useEffect, useRef, type ChangeEvent, type DragEvent } from 'react'

import { useImageImport } from '@/features/import/useImageImport'
import { formatDuration } from '@/lib/format'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import { useUiStore } from '@/store/uiStore'
import type { SingleNode as SingleNodeType } from '@/types/model'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  SINGLE_NODE_WIDTH,
} from '../constants'
import { TagList } from '../Tags'
import { useAssetDuration, useAssetThumbUrl } from '../useAssetThumbUrl'

const ACCEPT_MEDIA =
  'image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime'

const sourceHandleClass =
  '!h-2.5 !w-2.5 !border-2 !border-primary !bg-surface !opacity-70 transition-opacity hover:!opacity-100'

export function SingleNode({
  id,
  data,
  selected,
  positionAbsoluteX,
  positionAbsoluteY,
}: NodeProps<SingleNodeType>) {
  const importImages = useImageImport()
  const updateSingleData = useProjectStore((state) => state.updateSingleData)
  const requestTitleEdit = useProjectStore((state) => state.requestTitleEdit)
  const isEditingTitle = useProjectStore((state) => state.titleEditNodeId === id)
  const titleRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const openPreview = useUiStore((state) => state.openPreview)
  const mediaUrl = useAssetThumbUrl(data.assetId)
  const duration = useAssetDuration(data.mediaKind === 'video' ? data.assetId : null)

  useEffect(() => {
    if (!isEditingTitle) {
      return
    }

    const timer = window.setTimeout(() => {
      const input = titleRef.current

      if (input !== null) {
        input.focus()
        input.select()
      }

      requestTitleEdit(null)
    }, 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [isEditingTitle, requestTitleEdit])

  const importFiles = (files: File[]) => {
    if (files.length === 0) {
      return
    }

    void importImages(files, {
      position: { x: positionAbsoluteX, y: positionAbsoluteY },
      nodeId: id,
    })
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.files.length === 0) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    importFiles(Array.from(event.dataTransfer.files))
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    importFiles(files)
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      style={{ width: SINGLE_NODE_WIDTH }}
      className={[
        'relative overflow-visible rounded-[16px] border bg-surface text-text shadow-[0_2px_8px_rgba(120,80,20,.08)]',
        selected ? 'border-primary ring-2 ring-primary' : 'border-border',
      ].join(' ')}
    >
      <Handle type="source" position={Position.Top} id="top" className={sourceHandleClass} />
      <Handle type="source" position={Position.Right} id="right" className={sourceHandleClass} />
      <Handle type="source" position={Position.Bottom} id="bottom" className={sourceHandleClass} />
      <Handle type="source" position={Position.Left} id="left" className={sourceHandleClass} />

      <div className="flex items-center justify-between px-3 pt-2">
        <span className="font-mono text-[11px] tracking-wide text-text-muted">{data.code}</span>
      </div>

      <div className="px-3 pb-2 pt-1">
        {data.assetId === null ? (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="nodrag flex h-[148px] w-full flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-border bg-surface-2 text-xs text-text-muted transition-colors hover:border-primary hover:text-text"
          >
            <ImagePlus size={22} aria-hidden="true" />
            {strings.block.belumAdaMedia}
          </button>
        ) : mediaUrl === null ? (
          <div className="flex h-[148px] w-full items-center justify-center rounded-[8px] bg-surface-2 text-xs text-text-muted">
            {strings.block.memuatMedia}
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            aria-label={strings.pratinjau.buka}
            title={strings.pratinjau.buka}
            onDoubleClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              openPreview({ nodeId: id, stepIndex: null })
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                openPreview({ nodeId: id, stepIndex: null })
              }
            }}
            className="nodrag relative cursor-zoom-in overflow-hidden rounded-[8px]"
          >
            <img
              src={mediaUrl}
              alt={data.title === '' ? data.code : data.title}
              draggable={false}
              className="block w-full"
            />
            {data.mediaKind === 'video' ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white">
                  <Play size={20} aria-hidden="true" fill="currentColor" />
                </span>
                <span className="absolute bottom-2 left-2 rounded-[6px] bg-black/65 px-1.5 py-0.5 font-mono text-[11px] text-white">
                  {duration === null ? '--:--' : formatDuration(duration)}
                </span>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1 px-3 pb-3">
        <input
          ref={titleRef}
          type="text"
          value={data.title}
          maxLength={MAX_TITLE_LENGTH}
          placeholder={strings.block.judulPlaceholder}
          aria-label={strings.block.judul}
          onChange={(event) => updateSingleData(id, { title: event.target.value })}
          className="nodrag w-full rounded-[6px] bg-transparent px-1 py-0.5 text-base font-medium text-text outline-none placeholder:text-text-muted focus-visible:bg-surface-2"
        />
        <TagList tags={data.tags} className="px-1" />
        <textarea
          value={data.description}
          maxLength={MAX_DESCRIPTION_LENGTH}
          rows={2}
          placeholder={strings.block.deskripsiPlaceholder}
          aria-label={strings.block.deskripsi}
          onChange={(event) => updateSingleData(id, { description: event.target.value })}
          className="nodrag w-full resize-none rounded-[6px] bg-transparent px-1 py-0.5 text-sm leading-snug text-text-muted outline-none placeholder:text-text-muted focus-visible:bg-surface-2"
        />
      </div>

      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT_MEDIA}
        multiple
        className="hidden"
        onChange={handlePick}
      />
    </div>
  )
}
