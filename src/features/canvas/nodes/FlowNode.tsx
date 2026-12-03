import { Handle, Position, type NodeProps } from '@xyflow/react'
import { ArrowRight, ImagePlus } from 'lucide-react'
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react'

import { useImageImport } from '@/features/import/useImageImport'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import { useUiStore } from '@/store/uiStore'
import type { FlowNode as FlowNodeType, FlowStep } from '@/types/model'
import {
  FLOW_NODE_WIDTH,
  FLOW_STEPS_PER_ROW,
  FLOW_THUMB_WIDTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
} from '../constants'
import { TagList } from '../Tags'
import { useAssetThumbUrl } from '../useAssetThumbUrl'

const ACCEPT_IMAGES = 'image/png,image/jpeg,image/webp,image/gif,image/avif'
const STEP_MIME = 'application/x-flowshot-step'

const sourceHandleClass =
  '!h-2.5 !w-2.5 !border-2 !border-primary !bg-surface !opacity-70 transition-opacity hover:!opacity-100'

function FlowStepThumb({ step }: { step: FlowStep }) {
  const url = useAssetThumbUrl(step.assetId)

  return (
    <div
      style={{ width: FLOW_THUMB_WIDTH }}
      className="relative flex h-[100px] items-center justify-center overflow-hidden rounded-[8px] border border-border bg-surface-2"
    >
      {url === null ? (
        <span className="text-[11px] text-text-muted">{strings.block.memuatMedia}</span>
      ) : (
        <img
          src={url}
          alt={step.label === '' ? step.code : step.label}
          draggable={false}
          className="max-h-full max-w-full object-contain"
        />
      )}
      <span className="absolute left-1 top-1 rounded-[4px] bg-surface/90 px-1 font-mono text-[10px] text-text-muted">
        {step.code}
      </span>
    </div>
  )
}

export function FlowNode({
  id,
  data,
  selected,
  positionAbsoluteX,
  positionAbsoluteY,
}: NodeProps<FlowNodeType>) {
  const importImages = useImageImport()
  const updateFlowData = useProjectStore((state) => state.updateFlowData)
  const moveFlowStepTo = useProjectStore((state) => state.moveFlowStepTo)
  const openPreview = useUiStore((state) => state.openPreview)
  const requestTitleEdit = useProjectStore((state) => state.requestTitleEdit)
  const isEditingTitle = useProjectStore((state) => state.titleEditNodeId === id)
  const titleRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragOverStepId, setDragOverStepId] = useState<string | null>(null)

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

  const handleStepDragStart = (event: DragEvent<HTMLDivElement>, stepId: string) => {
    event.dataTransfer.setData(STEP_MIME, stepId)
    event.dataTransfer.effectAllowed = 'move'
  }

  const handleStepDragOver = (event: DragEvent<HTMLDivElement>, stepId: string) => {
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = event.dataTransfer.types.includes('Files')
      ? 'copy'
      : 'move'
    setDragOverStepId(stepId)
  }

  const handleStepDrop = (event: DragEvent<HTMLDivElement>, targetIndex: number) => {
    event.preventDefault()
    event.stopPropagation()
    setDragOverStepId(null)

    const files = Array.from(event.dataTransfer.files)

    if (files.length > 0) {
      importFiles(files)
      return
    }

    const stepId = event.dataTransfer.getData(STEP_MIME)

    if (stepId !== '') {
      moveFlowStepTo(id, stepId, targetIndex)
    }
  }

  const rows: FlowStep[][] = []

  for (let index = 0; index < data.steps.length; index += FLOW_STEPS_PER_ROW) {
    rows.push(data.steps.slice(index, index + FLOW_STEPS_PER_ROW))
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      style={{ width: FLOW_NODE_WIDTH }}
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

      <div className="flex flex-col gap-2 px-3 pb-2 pt-1">
        {data.steps.length === 0 ? (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="nodrag flex h-[120px] w-full flex-col items-center justify-center gap-2 rounded-[8px] border border-dashed border-border bg-surface-2 text-xs text-text-muted transition-colors hover:border-primary hover:text-text"
          >
            <ImagePlus size={22} aria-hidden="true" />
            {strings.flow.belumAdaLangkah}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            {rows.map((row, rowIndex) => (
              <div key={row[0]?.id ?? rowIndex} className="flex items-start gap-1">
                {row.map((step, columnIndex) => {
                  const index = rowIndex * FLOW_STEPS_PER_ROW + columnIndex

                  return (
                    <Fragment key={step.id}>
                      {columnIndex > 0 ? (
                        <div
                          aria-hidden="true"
                          className="flex h-[100px] w-6 shrink-0 items-center justify-center text-text-muted"
                        >
                          <ArrowRight size={18} />
                        </div>
                      ) : null}
                      <div
                        draggable
                        onDragStart={(event) => handleStepDragStart(event, step.id)}
                        onDragEnd={() => setDragOverStepId(null)}
                        onDragOver={(event) => handleStepDragOver(event, step.id)}
                        onDragLeave={() =>
                          setDragOverStepId((current) =>
                            current === step.id ? null : current,
                          )
                        }
                        onDrop={(event) => handleStepDrop(event, index)}
                        role="button"
                        tabIndex={0}
                        aria-label={`${strings.pratinjau.buka}: ${step.code}`}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            event.stopPropagation()
                            openPreview({ nodeId: id, stepIndex: index })
                          }
                        }}
                        onDoubleClick={(event) => {
                          event.preventDefault()
                          event.stopPropagation()
                          openPreview({ nodeId: id, stepIndex: index })
                        }}
                        title={strings.pratinjau.buka}
                        style={{ width: FLOW_THUMB_WIDTH }}
                        className={[
                          'nodrag flex shrink-0 cursor-grab flex-col items-center gap-1 rounded-[8px] active:cursor-grabbing',
                          dragOverStepId === step.id ? 'ring-2 ring-primary' : '',
                        ].join(' ')}
                      >
                        <FlowStepThumb step={step} />
                        {step.label !== '' ? (
                          <span className="w-full truncate text-center text-[11px] leading-tight text-text-muted">
                            {step.label}
                          </span>
                        ) : null}
                      </div>
                    </Fragment>
                  )
                })}
              </div>
            ))}

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="nodrag inline-flex w-fit items-center gap-1.5 rounded-[8px] border border-dashed border-border bg-surface-2 px-2.5 py-1.5 text-xs text-text-muted transition-colors hover:border-primary hover:text-text"
            >
              <ImagePlus size={14} aria-hidden="true" />
              {strings.flow.tambahLangkah}
            </button>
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
          onChange={(event) => updateFlowData(id, { title: event.target.value })}
          className="nodrag w-full rounded-[6px] bg-transparent px-1 py-0.5 text-base font-medium text-text outline-none placeholder:text-text-muted focus-visible:bg-surface-2"
        />
        <TagList tags={data.tags} className="px-1" />
        <textarea
          value={data.description}
          maxLength={MAX_DESCRIPTION_LENGTH}
          rows={2}
          placeholder={strings.block.deskripsiPlaceholder}
          aria-label={strings.block.deskripsi}
          onChange={(event) => updateFlowData(id, { description: event.target.value })}
          className="nodrag w-full resize-none rounded-[6px] bg-transparent px-1 py-0.5 text-sm leading-snug text-text-muted outline-none placeholder:text-text-muted focus-visible:bg-surface-2"
        />
      </div>

      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT_IMAGES}
        multiple
        className="hidden"
        onChange={handlePick}
      />
    </div>
  )
}
