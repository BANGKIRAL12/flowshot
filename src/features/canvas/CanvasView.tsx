import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MiniMap,
  Panel,
  ReactFlow,
  ViewportPortal,
  type Connection,
  type NodeMouseHandler,
  type OnBeforeDelete,
  type OnMove,
  type OnNodeDrag,
  type ReactFlowInstance,
  type XYPosition,
} from '@xyflow/react'
import { useCallback, useEffect, useState, type DragEvent } from 'react'

import '@xyflow/react/dist/style.css'

import { useToast } from '@/app/Toast'
import { ExportDialog } from '@/features/export/ExportDialog'
import { useImageImport } from '@/features/import/useImageImport'
import { PreviewModal } from '@/features/preview/PreviewModal'
import { SearchDialog } from '@/features/search/SearchDialog'
import {
  isEditableTarget,
  PAN_ACTIVATION_KEY,
  useHotkeys,
} from '@/lib/hotkeys'
import { motionDuration } from '@/lib/motion'
import { strings } from '@/lib/strings'
import { useHistoryStore } from '@/store/historyStore'
import { useProjectStore } from '@/store/projectStore'
import { useUiStore } from '@/store/uiStore'
import type { AppEdge, AppNode, DocViewport } from '@/types/model'
import {
  ALIGN_GUIDE_THRESHOLD,
  FIT_VIEW_PADDING,
  FOLDER_DEFAULT_HEIGHT,
  FOLDER_DEFAULT_WIDTH,
  FOLDER_PADDING,
  GRID_SIZE,
  MAX_ZOOM,
  MIN_ZOOM,
  ZOOM_DURATION_MS,
} from './constants'
import { edgeTypes } from './edges/edgeTypes'
import { FolderPanel } from './FolderPanel'
import { NodeContextMenu } from './NodeContextMenu'
import { nodeTypes } from './nodes/nodeTypes'
import { PropertiesPanel } from './PropertiesPanel'
import { Toolbar } from './Toolbar'

type ContextMenuState = {
  x: number
  y: number
  nodeIds: string[]
}

type GuideLines = {
  vertical: number[]
  horizontal: number[]
}

const emptyGuides: GuideLines = { vertical: [], horizontal: [] }

function miniMapNodeColor(node: AppNode): string {
  if (node.type === 'folder') {
    return 'var(--text-muted)'
  }

  return node.type === 'flow' ? 'var(--secondary)' : 'var(--primary)'
}

export function CanvasView() {
  const nodes = useProjectStore((state) => state.nodes)
  const edges = useProjectStore((state) => state.edges)
  const mode = useProjectStore((state) => state.mode)
  const onNodesChange = useProjectStore((state) => state.onNodesChange)
  const onEdgesChange = useProjectStore((state) => state.onEdgesChange)
  const setViewport = useProjectStore((state) => state.setViewport)
  const isEmpty = useProjectStore((state) => state.nodes.length === 0)
  const showGrid = useUiStore((state) => state.showGrid)
  const snapToGrid = useUiStore((state) => state.snapToGrid)
  const showMinimap = useUiStore((state) => state.showMinimap)
  const [guides, setGuides] = useState<GuideLines>(emptyGuides)
  const [instance, setInstance] = useState<ReactFlowInstance<AppNode, AppEdge> | null>(null)
  const [initialViewport] = useState<DocViewport>(() => ({
    ...useProjectStore.getState().viewport,
  }))
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const importImages = useImageImport()
  const { showToast } = useToast()

  const closeContextMenu = useCallback(() => setContextMenu(null), [])

  const handleNodeContextMenu = useCallback<NodeMouseHandler<AppNode>>(
    (event, node) => {
      event.preventDefault()

      if (node.type === 'folder') {
        return
      }

      const state = useProjectStore.getState()
      const current = state.nodes.find((candidate) => candidate.id === node.id)

      if (current === undefined) {
        return
      }

      let nodeIds: string[]

      if (current.selected) {
        nodeIds = state.nodes
          .filter((candidate) => candidate.selected && candidate.type !== 'folder')
          .map((candidate) => candidate.id)
      } else {
        state.selectNode(node.id)
        nodeIds = [node.id]
      }

      if (nodeIds.length === 0) {
        nodeIds = [node.id]
      }

      setContextMenu({ x: event.clientX, y: event.clientY, nodeIds })
    },
    [],
  )

  const handleInit = useCallback((reactFlowInstance: ReactFlowInstance<AppNode, AppEdge>) => {
    setInstance(reactFlowInstance)
  }, [])

  const handleConnect = useCallback(
    (connection: Connection) => {
      const { source, target } = connection

      if (source === target) {
        showToast(strings.edge.selfLoop, 'galat')
        return
      }

      const state = useProjectStore.getState()
      const sourceNode = state.nodes.find((node) => node.id === source)
      const targetNode = state.nodes.find((node) => node.id === target)

      if (sourceNode === undefined || targetNode === undefined) {
        return
      }

      if (sourceNode.type === 'folder' || targetNode.type === 'folder') {
        showToast(strings.edge.hanyaAntarBlock, 'galat')
        return
      }

      if (state.edges.some((edge) => edge.source === source && edge.target === target)) {
        showToast(strings.edge.duplikat, 'galat')
        return
      }

      state.addEdge(connection)
    },
    [showToast],
  )

  const handleNodeDragStart = useCallback<OnNodeDrag<AppNode>>(() => {
    useProjectStore.getState().recordHistory()
  }, [])

  const handleNodeDrag = useCallback<OnNodeDrag<AppNode>>(
    (_event, node) => {
      if (instance === null || node.type === 'folder') {
        setGuides(emptyGuides)
        return
      }

      const dragged = instance.getInternalNode(node.id)

      if (dragged === undefined) {
        return
      }

      const width = dragged.measured.width ?? 0
      const height = dragged.measured.height ?? 0
      const x = dragged.internals.positionAbsolute.x
      const y = dragged.internals.positionAbsolute.y
      const zoom = instance.getZoom()
      const threshold = ALIGN_GUIDE_THRESHOLD / (zoom > 0 ? zoom : 1)
      const draggedVertical = [x, x + width / 2, x + width]
      const draggedHorizontal = [y, y + height / 2, y + height]
      const vertical = new Set<number>()
      const horizontal = new Set<number>()

      for (const other of useProjectStore.getState().nodes) {
        if (other.id === node.id || other.selected || other.type === 'folder') {
          continue
        }

        const target = instance.getInternalNode(other.id)

        if (target === undefined) {
          continue
        }

        const targetWidth = target.measured.width ?? 0
        const targetHeight = target.measured.height ?? 0
        const targetX = target.internals.positionAbsolute.x
        const targetY = target.internals.positionAbsolute.y
        const targetVertical = [targetX, targetX + targetWidth / 2, targetX + targetWidth]
        const targetHorizontal = [
          targetY,
          targetY + targetHeight / 2,
          targetY + targetHeight,
        ]

        for (const draggedValue of draggedVertical) {
          for (const targetValue of targetVertical) {
            if (Math.abs(draggedValue - targetValue) <= threshold) {
              vertical.add(targetValue)
            }
          }
        }

        for (const draggedValue of draggedHorizontal) {
          for (const targetValue of targetHorizontal) {
            if (Math.abs(draggedValue - targetValue) <= threshold) {
              horizontal.add(targetValue)
            }
          }
        }
      }

      setGuides({ vertical: [...vertical], horizontal: [...horizontal] })
    },
    [instance],
  )

  const handleMove = useCallback<OnMove>(
    (_event, viewport) => {
      setViewport(viewport)
    },
    [setViewport],
  )

  const handleNodeDragStop = useCallback<OnNodeDrag<AppNode>>(
    (_event, node) => {
      setGuides(emptyGuides)

      if (node.type === 'folder' || instance === null) {
        return
      }

      const dragged = instance.getInternalNode(node.id)

      if (dragged === undefined) {
        return
      }

      const nodeWidth = dragged.measured.width ?? 0
      const nodeHeight = dragged.measured.height ?? 0
      const absolute = dragged.internals.positionAbsolute
      const centerX = absolute.x + nodeWidth / 2
      const centerY = absolute.y + nodeHeight / 2
      const state = useProjectStore.getState()

      let targetId: string | null = null
      let targetPosition: XYPosition | null = null
      let targetWidth = 0
      let targetHeight = 0

      for (const candidate of state.nodes) {
        if (candidate.type !== 'folder') {
          continue
        }

        const folder = instance.getInternalNode(candidate.id)

        if (folder === undefined) {
          continue
        }

        const folderWidth =
          folder.measured.width ?? candidate.width ?? FOLDER_DEFAULT_WIDTH
        const folderHeight =
          folder.measured.height ?? candidate.height ?? FOLDER_DEFAULT_HEIGHT
        const folderPosition = folder.internals.positionAbsolute

        if (
          centerX >= folderPosition.x &&
          centerX <= folderPosition.x + folderWidth &&
          centerY >= folderPosition.y &&
          centerY <= folderPosition.y + folderHeight
        ) {
          targetId = candidate.id
          targetPosition = folderPosition
          targetWidth = folderWidth
          targetHeight = folderHeight
        }
      }

      const currentParent = dragged.parentId ?? null

      if (targetId === currentParent) {
        if (targetId !== null && targetPosition !== null) {
          const needWidth = absolute.x - targetPosition.x + nodeWidth + FOLDER_PADDING
          const needHeight = absolute.y - targetPosition.y + nodeHeight + FOLDER_PADDING

          if (needWidth > targetWidth || needHeight > targetHeight) {
            state.resizeFolder(
              targetId,
              Math.max(targetWidth, needWidth),
              Math.max(targetHeight, needHeight),
            )
          }
        }

        return
      }

      if (targetId !== null && targetPosition !== null) {
        const relative = {
          x: absolute.x - targetPosition.x,
          y: absolute.y - targetPosition.y,
        }

        state.setNodeParent(node.id, targetId, relative)

        const needWidth = relative.x + nodeWidth + FOLDER_PADDING
        const needHeight = relative.y + nodeHeight + FOLDER_PADDING

        if (needWidth > targetWidth || needHeight > targetHeight) {
          state.resizeFolder(
            targetId,
            Math.max(targetWidth, needWidth),
            Math.max(targetHeight, needHeight),
          )
        }
      } else if (currentParent !== null) {
        state.setNodeParent(node.id, null, { x: absolute.x, y: absolute.y })
      }
    },
    [instance],
  )

  const handleBeforeDelete = useCallback<OnBeforeDelete<AppNode, AppEdge>>(
    async ({ nodes: nodesToDelete, edges: edgesToDelete }) => {
      if (nodesToDelete.some((node) => node.type === 'folder')) {
        showToast(strings.folder.hapusLewatTombol, 'info')
        return false
      }

      if (nodesToDelete.length > 0 || edgesToDelete.length > 0) {
        useProjectStore.getState().recordHistory()
      }

      return true
    },
    [showToast],
  )

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }, [])

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault()

      const files = Array.from(event.dataTransfer.files)

      if (files.length === 0 || instance === null) {
        return
      }

      const position = instance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      })

      void importImages(files, { position })
    },
    [importImages, instance],
  )

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target)) {
        return
      }

      const files = Array.from(event.clipboardData?.files ?? [])

      if (files.length === 0 || instance === null) {
        return
      }

      event.preventDefault()

      const position = instance.screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      })

      void importImages(files, { position })
    }

    window.addEventListener('paste', handlePaste)

    return () => {
      window.removeEventListener('paste', handlePaste)
    }
  }, [importImages, instance])

  useEffect(() => {
    const handleFocusIn = () => {
      useHistoryStore.getState().resetCoalescing()
    }

    window.addEventListener('focusin', handleFocusIn)

    return () => {
      window.removeEventListener('focusin', handleFocusIn)
    }
  }, [])

  const handleDeleteSelection = useCallback(() => {
    if (instance === null) {
      return
    }

    const state = useProjectStore.getState()
    const selectedNodes = state.nodes.filter((node) => node.selected)
    const selectedEdges = state.edges.filter((edge) => edge.selected)

    if (selectedNodes.length === 0 && selectedEdges.length === 0) {
      return
    }

    void instance.deleteElements({ nodes: selectedNodes, edges: selectedEdges })
  }, [instance])

  const handleDuplicateSelection = useCallback(() => {
    const state = useProjectStore.getState()
    const nodeIds = state.nodes
      .filter((node) => node.selected && node.type !== 'folder')
      .map((node) => node.id)

    if (nodeIds.length > 0) {
      state.duplicateNodes(nodeIds)
    }
  }, [])

  const handleEscape = useCallback(() => {
    closeContextMenu()
    useProjectStore.getState().clearSelection()
  }, [closeContextMenu])

  const handleSearch = useCallback(() => {
    setSearchOpen(true)
  }, [])

  const handleExport = useCallback(() => {
    if (useProjectStore.getState().nodes.length === 0) {
      return
    }

    setExportOpen(true)
  }, [])

  const handleFitView = useCallback(() => {
    if (instance === null || useProjectStore.getState().nodes.length === 0) {
      return
    }

    void instance.fitView({
      padding: FIT_VIEW_PADDING,
      duration: motionDuration(ZOOM_DURATION_MS),
    })
  }, [instance])

  const handleZoomIn = useCallback(() => {
    void instance?.zoomIn({ duration: motionDuration(ZOOM_DURATION_MS) })
  }, [instance])

  const handleZoomOut = useCallback(() => {
    void instance?.zoomOut({ duration: motionDuration(ZOOM_DURATION_MS) })
  }, [instance])

  useHotkeys({
    onSelectMode: () => useProjectStore.getState().setMode('pilih'),
    onHandMode: () => useProjectStore.getState().setMode('tangan'),
    onDelete: handleDeleteSelection,
    onDuplicate: handleDuplicateSelection,
    onUndo: () => useProjectStore.getState().undo(),
    onRedo: () => useProjectStore.getState().redo(),
    onSearch: handleSearch,
    onExport: handleExport,
    onFitView: handleFitView,
    onZoomIn: handleZoomIn,
    onZoomOut: handleZoomOut,
    onEscape: handleEscape,
  })

  return (
    <div
      className="relative h-full w-full bg-bg"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <ReactFlow<AppNode, AppEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={handleConnect}
        onInit={handleInit}
        onMove={handleMove}
        onNodeDragStart={handleNodeDragStart}
        onNodeDrag={handleNodeDrag}
        onNodeDragStop={handleNodeDragStop}
        onNodeContextMenu={handleNodeContextMenu}
        onPaneClick={closeContextMenu}
        onBeforeDelete={handleBeforeDelete}
        defaultViewport={initialViewport}
        onlyRenderVisibleElements
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        panOnDrag={mode === 'pilih' ? [1, 2] : true}
        panOnScroll
        panActivationKeyCode={PAN_ACTIVATION_KEY}
        zoomOnScroll={false}
        zoomOnDoubleClick={false}
        zoomOnPinch
        zoomActivationKeyCode={['Control', 'Meta']}
        nodesDraggable={mode === 'pilih'}
        nodesConnectable={mode === 'pilih'}
        connectionMode={ConnectionMode.Loose}
        snapToGrid={snapToGrid}
        snapGrid={[GRID_SIZE, GRID_SIZE]}
        deleteKeyCode={null}
        elementsSelectable={mode === 'pilih'}
        selectionOnDrag={mode === 'pilih'}
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        preventScrolling
        className="h-full w-full"
      >
        {showGrid ? (
          <Background
            variant={BackgroundVariant.Dots}
            gap={GRID_SIZE}
            size={1}
            color="var(--dot-grid)"
            bgColor="var(--bg)"
          />
        ) : null}

        <ViewportPortal>
          {guides.vertical.map((x) => (
            <div
              key={`guide-v-${x}`}
              aria-hidden="true"
              className="pointer-events-none absolute bg-accent/60"
              style={{ left: x, top: -100000, width: 1, height: 200000 }}
            />
          ))}
          {guides.horizontal.map((y) => (
            <div
              key={`guide-h-${y}`}
              aria-hidden="true"
              className="pointer-events-none absolute bg-accent/60"
              style={{ left: -100000, top: y, width: 200000, height: 1 }}
            />
          ))}
        </ViewportPortal>

        {showMinimap ? (
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            nodeColor={miniMapNodeColor}
            nodeStrokeColor="var(--border)"
            nodeStrokeWidth={2}
            bgColor="var(--surface)"
            maskColor="var(--minimap-mask)"
            ariaLabel={strings.editor.minimap}
            className="!m-4 rounded-[12px] border border-border shadow-[0_2px_8px_rgba(120,80,20,.08)]"
          />
        ) : null}

        <Panel position="top-center" className="max-w-[calc(100vw-2rem)]">
          <Toolbar instance={instance} onSearch={handleSearch} onExport={handleExport} />
        </Panel>
      </ReactFlow>

      <PropertiesPanel />
      <FolderPanel instance={instance} />
      <PreviewModal />
      <SearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        instance={instance}
      />
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />

      {contextMenu !== null ? (
        <NodeContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          nodeIds={contextMenu.nodeIds}
          onClose={closeContextMenu}
        />
      ) : null}

      {isEmpty ? (
        <div className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center p-6">
          <p className="rounded-[16px] border border-dashed border-border bg-surface px-6 py-4 text-sm text-text-muted shadow-[0_2px_8px_rgba(120,80,20,.08)]">
            {strings.editor.kosong}
          </p>
        </div>
      ) : null}
    </div>
  )
}
