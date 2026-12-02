import { NodeResizer, type NodeProps } from '@xyflow/react'
import { Folder, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Dialog } from '@/app/Dialog'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { AppNode, FolderNode as FolderNodeType } from '@/types/model'
import {
  FLOW_NODE_WIDTH,
  FOLDER_DEFAULT_HEIGHT,
  FOLDER_DEFAULT_WIDTH,
  FOLDER_MIN_HEIGHT,
  FOLDER_MIN_WIDTH,
  FOLDER_PADDING,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  SINGLE_NODE_WIDTH,
} from '../constants'

const inputClass =
  'nodrag w-full rounded-[6px] bg-transparent px-1 py-0.5 text-text outline-none placeholder:text-text-muted focus-visible:bg-surface-2'

function nodeWidth(node: AppNode): number {
  if (node.measured?.width !== undefined) {
    return node.measured.width
  }

  if (typeof node.width === 'number') {
    return node.width
  }

  const styleWidth = node.style?.width

  if (typeof styleWidth === 'number') {
    return styleWidth
  }

  return node.type === 'single' ? SINGLE_NODE_WIDTH : FLOW_NODE_WIDTH
}

function nodeHeight(node: AppNode): number {
  if (node.measured?.height !== undefined) {
    return node.measured.height
  }

  if (typeof node.height === 'number') {
    return node.height
  }

  const styleHeight = node.style?.height

  return typeof styleHeight === 'number' ? styleHeight : 0
}

export function FolderNode({
  id,
  data,
  selected,
  width,
  height,
}: NodeProps<FolderNodeType>) {
  const nodes = useProjectStore((state) => state.nodes)
  const updateFolderData = useProjectStore((state) => state.updateFolderData)
  const deleteFolder = useProjectStore((state) => state.deleteFolder)
  const recordHistory = useProjectStore((state) => state.recordHistory)
  const requestTitleEdit = useProjectStore((state) => state.requestTitleEdit)
  const isEditingTitle = useProjectStore((state) => state.titleEditNodeId === id)
  const titleRef = useRef<HTMLInputElement>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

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

  const children = nodes.filter((node) => node.parentId === id)
  const contentRight = children.reduce(
    (max, child) => Math.max(max, child.position.x + nodeWidth(child)),
    0,
  )
  const contentBottom = children.reduce(
    (max, child) => Math.max(max, child.position.y + nodeHeight(child)),
    0,
  )
  const minWidth = Math.max(FOLDER_MIN_WIDTH, contentRight + FOLDER_PADDING)
  const minHeight = Math.max(FOLDER_MIN_HEIGHT, contentBottom + FOLDER_PADDING)
  const folderWidth = width ?? FOLDER_DEFAULT_WIDTH
  const folderHeight = height ?? FOLDER_DEFAULT_HEIGHT

  const closeDialog = () => setConfirmOpen(false)

  const handleDelete = (mode: 'saja' | 'isi') => {
    setConfirmOpen(false)
    deleteFolder(id, mode)
  }

  return (
    <>
      <NodeResizer
        isVisible={selected}
        minWidth={minWidth}
        minHeight={minHeight}
        onResizeStart={() => recordHistory()}
        color="var(--primary)"
        handleClassName="!h-2.5 !w-2.5 !rounded-[3px] !border-2 !border-primary !bg-surface"
        lineClassName="!border-primary"
      />

      <div
        style={{ width: folderWidth, height: folderHeight }}
        className={[
          'relative rounded-[16px] border-2 border-dashed bg-surface/20',
          selected ? 'border-primary' : 'border-border',
        ].join(' ')}
      >
        <div className="flex flex-col gap-1 rounded-t-[14px] border-b border-dashed border-border bg-surface/90 px-2.5 py-2">
          <div className="flex items-center gap-2">
            <Folder size={14} aria-hidden="true" className="shrink-0 text-text-muted" />
            <span className="shrink-0 font-mono text-[11px] tracking-wide text-text-muted">
              {data.code}
            </span>
            <input
              ref={titleRef}
              type="text"
              value={data.title}
              maxLength={MAX_TITLE_LENGTH}
              placeholder={strings.folder.judulPlaceholder}
              aria-label={strings.folder.judul}
              onChange={(event) => updateFolderData(id, { title: event.target.value })}
              className={[inputClass, 'min-w-0 flex-1 text-sm font-medium'].join(' ')}
            />
            <button
              type="button"
              aria-label={strings.folder.hapus}
              title={strings.folder.hapus}
              onClick={(event) => {
                event.stopPropagation()
                setConfirmOpen(true)
              }}
              className="nodrag inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface-2 hover:text-accent"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </div>
          <textarea
            value={data.description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            rows={1}
            placeholder={strings.folder.deskripsiPlaceholder}
            aria-label={strings.folder.deskripsi}
            onChange={(event) => updateFolderData(id, { description: event.target.value })}
            className={[inputClass, 'resize-none text-xs leading-snug text-text-muted'].join(
              ' ',
            )}
          />
        </div>
      </div>

      <Dialog
        open={confirmOpen}
        title={strings.folder.dialogHapus.judul}
        onClose={closeDialog}
        footer={
          <>
            <button
              type="button"
              onClick={closeDialog}
              className="rounded-[10px] border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-text transition-colors hover:border-primary"
            >
              {strings.folder.dialogHapus.batal}
            </button>
            <button
              type="button"
              onClick={() => handleDelete('saja')}
              className="rounded-[10px] border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text transition-colors hover:border-primary"
            >
              {strings.folder.dialogHapus.saja}
            </button>
            <button
              type="button"
              onClick={() => handleDelete('isi')}
              className="rounded-[10px] border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/20"
            >
              {strings.folder.dialogHapus.besertaIsi}
            </button>
          </>
        }
      >
        {strings.folder.dialogHapus.pesan}
      </Dialog>
    </>
  )
}
