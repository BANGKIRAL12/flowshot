import type { ReactFlowInstance } from '@xyflow/react'
import {
  ChevronDown,
  ChevronRight,
  Folder,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useState } from 'react'

import { motionDuration } from '@/lib/motion'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { AppEdge, AppNode } from '@/types/model'
import { ZOOM_DURATION_MS } from './constants'

type FolderPanelProps = {
  instance: ReactFlowInstance<AppNode, AppEdge> | null
}

function nodeTitle(node: AppNode): string {
  return node.data.title.trim() === '' ? strings.panelFolder.tanpaJudul : node.data.title
}

export function FolderPanel({ instance }: FolderPanelProps) {
  const nodes = useProjectStore((state) => state.nodes)
  const selectNode = useProjectStore((state) => state.selectNode)
  const [open, setOpen] = useState(true)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const folders = nodes.filter((node) => node.type === 'folder')
  const blocksByFolder = new Map<string, AppNode[]>()

  for (const node of nodes) {
    if (node.type === 'folder' || node.parentId === undefined) {
      continue
    }

    const list = blocksByFolder.get(node.parentId) ?? []
    list.push(node)
    blocksByFolder.set(node.parentId, list)
  }

  for (const list of blocksByFolder.values()) {
    list.sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y)
  }

  const focusNode = (node: AppNode) => {
    selectNode(node.id)

    if (instance === null) {
      return
    }

    const duration = motionDuration(ZOOM_DURATION_MS)

    if (node.type === 'folder') {
      void instance.fitView({
        nodes: [{ id: node.id }],
        padding: 0.5,
        maxZoom: 1.2,
        duration,
      })
      return
    }

    const internal = instance.getInternalNode(node.id)

    if (internal === undefined) {
      return
    }

    const width = internal.measured.width ?? 0
    const height = internal.measured.height ?? 0
    const position = internal.internals.positionAbsolute
    const zoom = Math.max(useProjectStore.getState().viewport.zoom, 1)

    void instance.setCenter(position.x + width / 2, position.y + height / 2, {
      zoom,
      duration,
    })
  }

  if (!open) {
    return (
      <button
        type="button"
        aria-label={strings.panelFolder.buka}
        title={strings.panelFolder.buka}
        onClick={() => setOpen(true)}
        className="absolute left-3 top-20 z-10 inline-flex items-center gap-2 lg:left-4 lg:top-20 rounded-[14px] border border-border bg-surface px-3 py-2 text-xs font-medium text-text shadow-[0_2px_8px_rgba(120,80,20,.08)] transition-colors hover:border-primary"
      >
        <PanelLeftOpen size={15} aria-hidden="true" />
        <Folder size={14} aria-hidden="true" className="text-text-muted" />
        {strings.panelFolder.judul}
        <span className="rounded-full bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
          {folders.length}
        </span>
      </button>
    )
  }

  return (
    <aside
      aria-label={strings.panelFolder.judul}
      className="absolute left-3 top-20 z-10 flex max-h-[calc(100%-6rem)] w-[248px] flex-col lg:left-4 lg:top-20 overflow-hidden rounded-[16px] border border-border bg-surface shadow-[0_2px_8px_rgba(120,80,20,.08)]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Folder size={14} aria-hidden="true" className="shrink-0 text-text-muted" />
          <span className="truncate text-sm font-medium">{strings.panelFolder.judul}</span>
          <span className="rounded-full bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
            {folders.length}
          </span>
        </div>
        <button
          type="button"
          aria-label={strings.panelFolder.lipat}
          title={strings.panelFolder.lipat}
          onClick={() => setOpen(false)}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
        >
          <PanelLeftClose size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
        {folders.length === 0 ? (
          <p className="px-2 py-3 text-xs text-text-muted">{strings.panelFolder.kosong}</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {folders.map((folder) => {
              const children = blocksByFolder.get(folder.id) ?? []
              const isCollapsed = collapsed[folder.id] === true

              return (
                <li key={folder.id}>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={
                        isCollapsed
                          ? strings.panelFolder.bukaFolder
                          : strings.panelFolder.lipatFolder
                      }
                      aria-expanded={!isCollapsed}
                      title={
                        isCollapsed
                          ? strings.panelFolder.bukaFolder
                          : strings.panelFolder.lipatFolder
                      }
                      onClick={() =>
                        setCollapsed((current) => ({
                          ...current,
                          [folder.id]: !isCollapsed,
                        }))
                      }
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-text-muted transition-colors hover:bg-surface-2 hover:text-text"
                    >
                      {isCollapsed ? (
                        <ChevronRight size={13} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={13} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`${strings.panelFolder.bukaFolder}: ${folder.data.code} ${nodeTitle(folder)}`}
                      title={`${strings.panelFolder.bukaFolder}: ${folder.data.code} ${nodeTitle(folder)}`}
                      onClick={() => focusNode(folder)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 rounded-[8px] px-1.5 py-1 text-left transition-colors hover:bg-surface-2"
                    >
                      <span className="shrink-0 font-mono text-[10px] text-text-muted">
                        {folder.data.code}
                      </span>
                      <span className="truncate text-xs font-medium text-text">
                        {nodeTitle(folder)}
                      </span>
                    </button>
                  </div>

                  {isCollapsed ? null : children.length === 0 ? (
                    <p className="ml-7 px-1.5 py-1 text-[11px] text-text-muted">
                      {strings.panelFolder.kosongIsi}
                    </p>
                  ) : (
                    <ul className="ml-3 flex flex-col gap-0.5 border-l border-border pl-2">
                      {children.map((block) => (
                        <li key={block.id}>
                          <button
                            type="button"
                            aria-label={`${strings.panelFolder.bukaBlock}: ${block.data.code} ${nodeTitle(block)}`}
                            title={`${strings.panelFolder.bukaBlock}: ${block.data.code} ${nodeTitle(block)}`}
                            onClick={() => focusNode(block)}
                            className="flex w-full min-w-0 items-center gap-1.5 rounded-[8px] px-1.5 py-1 text-left transition-colors hover:bg-surface-2"
                          >
                            <span className="shrink-0 font-mono text-[10px] text-text-muted">
                              {block.data.code}
                            </span>
                            <span className="truncate text-xs text-text">
                              {nodeTitle(block)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </aside>
  )
}
