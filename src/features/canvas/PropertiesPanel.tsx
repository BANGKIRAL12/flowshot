import { ChevronLeft, ChevronRight, ImageOff, Trash2, Upload, X } from 'lucide-react'
import { useRef, type ChangeEvent } from 'react'

import { useImageImport } from '@/features/import/useImageImport'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_STEP_LABEL_LENGTH,
  MAX_TITLE_LENGTH,
} from './constants'
import { TagInput } from './Tags'
import { useAssetThumbUrl } from './useAssetThumbUrl'

const ACCEPT_MEDIA =
  'image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime'

const fieldClass =
  'w-full rounded-[10px] border border-border bg-bg px-2.5 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted focus:border-primary'

const iconButtonClass =
  'inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:cursor-not-allowed disabled:opacity-40'

export function PropertiesPanel() {
  const selected = useProjectStore((state) => state.nodes.find((node) => node.selected))
  const updateSingleData = useProjectStore((state) => state.updateSingleData)
  const updateFlowData = useProjectStore((state) => state.updateFlowData)
  const updateFlowStepLabel = useProjectStore((state) => state.updateFlowStepLabel)
  const moveFlowStep = useProjectStore((state) => state.moveFlowStep)
  const removeFlowStep = useProjectStore((state) => state.removeFlowStep)
  const removeNode = useProjectStore((state) => state.removeNode)
  const clearSelection = useProjectStore((state) => state.clearSelection)
  const importImages = useImageImport()
  const fileRef = useRef<HTMLInputElement>(null)
  const mediaUrl = useAssetThumbUrl(
    selected !== undefined && selected.type === 'single' ? selected.data.assetId : null,
  )

  if (selected === undefined || selected.type === 'folder') {
    return null
  }

  const updateText = (patch: { title?: string; description?: string }) => {
    if (selected.type === 'single') {
      updateSingleData(selected.id, patch)
    } else {
      updateFlowData(selected.id, patch)
    }
  }

  const updateTags = (tags: string[]) => {
    if (selected.type === 'single') {
      updateSingleData(selected.id, { tags })
    } else {
      updateFlowData(selected.id, { tags })
    }
  }

  const handleReplace = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''

    if (files.length === 0) {
      return
    }

    void importImages(files, {
      position: selected.position,
      nodeId: selected.id,
      replace: true,
    })
  }

  const removeMedia = () => {
    if (selected.type !== 'single') {
      return
    }

    updateSingleData(selected.id, {
      assetId: null,
      mediaKind: null,
      frameAssetIds: [],
    })
  }

  return (
    <aside
      aria-label={strings.properti.judul}
      className="absolute right-3 top-20 z-10 flex max-h-[calc(100%-16rem)] w-[300px] flex-col lg:right-4 lg:top-20 overflow-y-auto rounded-[16px] border border-border bg-surface p-3 shadow-[0_2px_8px_rgba(120,80,20,.08)]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">{strings.properti.judul}</p>
          <p className="font-mono text-[11px] text-text-muted">{selected.data.code}</p>
        </div>
        <button
          type="button"
          aria-label={strings.properti.tutup}
          title={strings.properti.tutup}
          onClick={clearSelection}
          className="rounded-[8px] p-1.5 text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-text-muted">{strings.block.judul}</span>
          <input
            type="text"
            value={selected.data.title}
            maxLength={MAX_TITLE_LENGTH}
            placeholder={strings.block.judulPlaceholder}
            onChange={(event) => updateText({ title: event.target.value })}
            className={fieldClass}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs text-text-muted">{strings.block.deskripsi}</span>
          <textarea
            value={selected.data.description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            rows={4}
            placeholder={strings.block.deskripsiPlaceholder}
            onChange={(event) => updateText({ description: event.target.value })}
            className={[fieldClass, 'resize-none'].join(' ')}
          />
        </label>

        <TagInput tags={selected.data.tags} onChange={updateTags} />

        {selected.type === 'single' ? (
          <div className="flex flex-col gap-2">
            <span className="text-xs text-text-muted">{strings.properti.media}</span>

            {selected.data.assetId !== null ? (
              <div className="overflow-hidden rounded-[8px] border border-border bg-surface-2">
                {mediaUrl === null ? (
                  <div className="flex h-[120px] items-center justify-center text-xs text-text-muted">
                    {strings.block.memuatMedia}
                  </div>
                ) : (
                  <img
                    src={mediaUrl}
                    alt=""
                    className="block max-h-[180px] w-full object-contain"
                  />
                )}
              </div>
            ) : (
              <div className="flex h-[88px] items-center justify-center rounded-[8px] border border-dashed border-border bg-surface-2 text-xs text-text-muted">
                {strings.block.belumAdaMedia}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-text transition-colors hover:border-primary"
              >
                <Upload size={14} aria-hidden="true" />
                {strings.block.gantiMedia}
              </button>
              {selected.data.assetId !== null ? (
                <button
                  type="button"
                  onClick={removeMedia}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-border bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-text-muted transition-colors hover:border-accent hover:text-accent"
                >
                  <ImageOff size={14} aria-hidden="true" />
                  {strings.block.hapusMedia}
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <span className="text-xs text-text-muted">{strings.flow.langkah}</span>

            {selected.data.steps.length === 0 ? (
              <p className="rounded-[8px] border border-dashed border-border bg-surface-2 px-2.5 py-2 text-xs text-text-muted">
                {strings.flow.belumAdaLangkah}
              </p>
            ) : (
              <ol className="flex flex-col gap-2">
                {selected.data.steps.map((step, index) => (
                  <li
                    key={step.id}
                    className="rounded-[10px] border border-border bg-bg p-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-text-muted">
                        {step.code}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label={strings.flow.pindahKiri}
                          title={strings.flow.pindahKiri}
                          disabled={index === 0}
                          onClick={() => moveFlowStep(selected.id, step.id, -1)}
                          className={iconButtonClass}
                        >
                          <ChevronLeft size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={strings.flow.pindahKanan}
                          title={strings.flow.pindahKanan}
                          disabled={index === selected.data.steps.length - 1}
                          onClick={() => moveFlowStep(selected.id, step.id, 1)}
                          className={iconButtonClass}
                        >
                          <ChevronRight size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={strings.flow.hapusLangkah}
                          title={strings.flow.hapusLangkah}
                          onClick={() => removeFlowStep(selected.id, step.id)}
                          className={[iconButtonClass, 'hover:text-accent'].join(' ')}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={step.label}
                      maxLength={MAX_STEP_LABEL_LENGTH}
                      placeholder={strings.flow.labelPlaceholder}
                      aria-label={strings.flow.labelLangkah}
                      onChange={(event) =>
                        updateFlowStepLabel(selected.id, step.id, event.target.value)
                      }
                      className="mt-1.5 w-full rounded-[8px] border border-border bg-surface px-2 py-1 text-xs text-text outline-none transition-colors placeholder:text-text-muted focus:border-primary"
                    />
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => removeNode(selected.id)}
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-accent/40 bg-accent/10 px-3 py-2 text-sm font-medium text-accent transition-colors hover:bg-accent/20"
        >
          <Trash2 size={15} aria-hidden="true" />
          {strings.block.hapusBlock}
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT_MEDIA}
        multiple
        className="hidden"
        onChange={handleReplace}
      />
    </aside>
  )
}
