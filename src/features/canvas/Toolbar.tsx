import type { ReactFlowInstance } from '@xyflow/react'
import {
  AlertCircle,
  Check,
  Download,
  FolderPlus,
  Hand,
  LoaderCircle,
  Maximize,
  MousePointer2,
  Redo2,
  Search,
  Settings,
  SquarePlus,
  Undo2,
  Workflow,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'

import { SettingsDialog } from '@/features/settings/SettingsDialog'
import { motionDuration } from '@/lib/motion'
import { strings } from '@/lib/strings'
import { useHistoryStore } from '@/store/historyStore'
import { useProjectStore, type SaveStatus } from '@/store/projectStore'
import type { AppEdge, AppNode } from '@/types/model'
import {
  FIT_VIEW_PADDING,
  FLOW_NODE_WIDTH,
  FOLDER_DEFAULT_HEIGHT,
  FOLDER_DEFAULT_WIDTH,
  MAX_ZOOM,
  MIN_ZOOM,
  SINGLE_NODE_WIDTH,
  ZOOM_DURATION_MS,
} from './constants'

type ToolbarProps = {
  instance: ReactFlowInstance<AppNode, AppEdge> | null
  onSearch: () => void
  onExport: () => void
}

type ToolButtonProps = {
  label: string
  icon: LucideIcon
  onClick: () => void
  active?: boolean
  disabled?: boolean
}

const buttonClass =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-colors disabled:cursor-not-allowed disabled:opacity-40'

const statusLabel: Record<SaveStatus, string> = {
  tersimpan: strings.editor.status.tersimpan,
  menyimpan: strings.editor.status.menyimpan,
  gagal: strings.editor.status.gagal,
}

function ToolButton({
  label,
  icon: Icon,
  onClick,
  active,
  disabled = false,
}: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={[
        buttonClass,
        active === true
          ? 'bg-primary text-on-primary'
          : 'text-text-muted hover:bg-surface-2 hover:text-text',
      ].join(' ')}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  )
}

function Divider() {
  return <span aria-hidden="true" className="mx-0.5 h-6 w-px shrink-0 bg-border" />
}

export function Toolbar({ instance, onSearch, onExport }: ToolbarProps) {
  const mode = useProjectStore((state) => state.mode)
  const setMode = useProjectStore((state) => state.setMode)
  const viewport = useProjectStore((state) => state.viewport)
  const saveStatus = useProjectStore((state) => state.saveStatus)
  const isEmpty = useProjectStore((state) => state.nodes.length === 0)
  const addSingleNode = useProjectStore((state) => state.addSingleNode)
  const addFlowNode = useProjectStore((state) => state.addFlowNode)
  const addFolderNode = useProjectStore((state) => state.addFolderNode)
  const requestTitleEdit = useProjectStore((state) => state.requestTitleEdit)
  const undo = useProjectStore((state) => state.undo)
  const redo = useProjectStore((state) => state.redo)
  const canUndo = useHistoryStore((state) => state.past.length > 0)
  const canRedo = useHistoryStore((state) => state.future.length > 0)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const zoomPercent = Math.round(viewport.zoom * 100)
  const atMinZoom = viewport.zoom <= MIN_ZOOM + 0.0001
  const atMaxZoom = viewport.zoom >= MAX_ZOOM - 0.0001
  const SaveIcon =
    saveStatus === 'menyimpan' ? LoaderCircle : saveStatus === 'gagal' ? AlertCircle : Check
  const saveIconClass =
    saveStatus === 'gagal'
      ? 'text-accent'
      : saveStatus === 'menyimpan'
        ? 'animate-spin text-primary'
        : 'text-secondary'

  const addBlock = () => {
    if (instance === null) {
      return
    }

    const center = instance.screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    })

    const nodeId = addSingleNode({
      x: center.x - SINGLE_NODE_WIDTH / 2,
      y: center.y - 120,
    })

    requestTitleEdit(nodeId)
  }

  const addFlow = () => {
    if (instance === null) {
      return
    }

    const center = instance.screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    })

    const nodeId = addFlowNode({
      x: center.x - FLOW_NODE_WIDTH / 2,
      y: center.y - 120,
    })

    requestTitleEdit(nodeId)
  }

  const addFolder = () => {
    if (instance === null) {
      return
    }

    const center = instance.screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    })

    const nodeId = addFolderNode({
      x: center.x - FOLDER_DEFAULT_WIDTH / 2,
      y: center.y - FOLDER_DEFAULT_HEIGHT / 2,
    })

    requestTitleEdit(nodeId)
  }

  const zoomIn = () => {
    void instance?.zoomIn({ duration: motionDuration(ZOOM_DURATION_MS) })
  }

  const zoomOut = () => {
    void instance?.zoomOut({ duration: motionDuration(ZOOM_DURATION_MS) })
  }

  const fitView = () => {
    if (instance === null || isEmpty) {
      return
    }

    void instance.fitView({
      padding: FIT_VIEW_PADDING,
      duration: motionDuration(ZOOM_DURATION_MS),
    })
  }

  return (
    <>
      <div
        role="toolbar"
        aria-label={strings.editor.toolbar.wilayah}
        className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[24px] border border-border bg-surface p-1.5 shadow-[0_2px_8px_rgba(120,80,20,.08)]"
      >
      <ToolButton
        label={strings.editor.toolbar.tambahBlock}
        icon={SquarePlus}
        onClick={addBlock}
      />
      <ToolButton label={strings.editor.toolbar.tambahFlow} icon={Workflow} onClick={addFlow} />
      <ToolButton label={strings.editor.toolbar.tambahFolder} icon={FolderPlus} onClick={addFolder} />

      <Divider />

      <div
        role="group"
        aria-label={strings.editor.toolbar.mode}
        className="flex shrink-0 items-center gap-0.5"
      >
        <ToolButton
          label={strings.editor.toolbar.modePilih}
          icon={MousePointer2}
          active={mode === 'pilih'}
          onClick={() => setMode('pilih')}
        />
        <ToolButton
          label={strings.editor.toolbar.modeTangan}
          icon={Hand}
          active={mode === 'tangan'}
          onClick={() => setMode('tangan')}
        />
      </div>

      <Divider />

      <div
        role="group"
        aria-label={strings.editor.toolbar.riwayat}
        className="flex shrink-0 items-center gap-0.5"
      >
        <ToolButton
          label={strings.editor.toolbar.undo}
          icon={Undo2}
          disabled={!canUndo}
          onClick={undo}
        />
        <ToolButton
          label={strings.editor.toolbar.redo}
          icon={Redo2}
          disabled={!canRedo}
          onClick={redo}
        />
      </div>

      <Divider />

      <div
        role="group"
        aria-label={strings.editor.toolbar.tingkatZoom}
        className="flex shrink-0 items-center gap-0.5"
      >
        <ToolButton
          label={strings.editor.toolbar.perkecil}
          icon={ZoomOut}
          disabled={instance === null || atMinZoom}
          onClick={zoomOut}
        />
        <span
          title={strings.editor.toolbar.tingkatZoom}
          className="w-12 text-center font-mono text-xs tabular-nums text-text-muted"
        >
          {zoomPercent}%
        </span>
        <ToolButton
          label={strings.editor.toolbar.perbesar}
          icon={ZoomIn}
          disabled={instance === null || atMaxZoom}
          onClick={zoomIn}
        />
      </div>

      <ToolButton
        label={strings.editor.toolbar.sesuaikan}
        icon={Maximize}
        disabled={instance === null}
        onClick={fitView}
      />

      <ToolButton
        label={strings.editor.toolbar.cari}
        icon={Search}
        onClick={onSearch}
      />

      <ToolButton
        label={strings.editor.toolbar.ekspor}
        icon={Download}
        disabled={isEmpty}
        onClick={onExport}
      />

      <Divider />

      <div
        role="status"
        aria-live="polite"
        title={strings.editor.status.label}
        className={[
          'flex shrink-0 items-center gap-1.5 px-2 text-xs',
          saveStatus === 'gagal' ? 'text-accent' : 'text-text-muted',
        ].join(' ')}
      >
        <SaveIcon size={14} aria-hidden="true" className={saveIconClass} />
        <span>{statusLabel[saveStatus]}</span>
      </div>

      <Divider />

      <ToolButton
        label={strings.editor.toolbar.pengaturan}
        icon={Settings}
        onClick={() => setSettingsOpen(true)}
      />
      </div>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
