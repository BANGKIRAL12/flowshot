import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Panel,
  ReactFlow,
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
import { useImageImport } from '@/features/import/useImageImport'
import { strings } from '@/lib/strings'
import { useHistoryStore } from '@/store/historyStore'
import { useProjectStore } from '@/store/projectStore'
import type { AppEdge, AppNode, DocViewport } from '@/types/model'
import {
  FOLDER_DEFAULT_HEIGHT,
  FOLDER_DEFAULT_WIDTH,
  FOLDER_PADDING,
  MAX_ZOOM,
  MIN_ZOOM,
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

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT')
  )
}

export function CanvasView() {
  const nodes = useProjectStore((state) => state.nodes)
  const edges = useProjectStore((state) => state.edges)
  const mode = useProjectStore((state) => state.mode)
  const onNodesChange = useProjectStore((state) => state.onNodesChange)
  const onEdgesChange = useProjectStore((state) => state.onEdgesChange)
  const setViewport = useProjectStore((state) => state.setViewport)
  const isEmpty = useProjectStore((state) => state.nodes.length === 0)
  const [instance, setInstance] = useState<ReactFlowInstance<AppNode, AppEdge> | null>(null)
  const [initialViewport] = useState<DocViewport>(() => ({
    ...useProjectStore.getState().viewport,
  }))
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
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

  const handleMove = useCallback<OnMove>(
    (_event, viewport) => {
      setViewport(viewport)
    },
    [setViewport],
  )

  const handleNodeDragStop = useCallback<OnNodeDrag<AppNode>>(
    (_event, node) => {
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
      const target = event.target

      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA')
      ) {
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

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) {
        return
      }

      if (!event.ctrlKey && !event.metaKey) {
        return
      }

      const key = event.key.toLowerCase()
      const state = useProjectStore.getState()

      if (key === 'd') {
        event.preventDefault()

        const nodeIds = state.nodes
          .filter((node) => node.selected && node.type !== 'folder')
          .map((node) => node.id)

        if (nodeIds.length > 0) {
          state.duplicateNodes(nodeIds)
        }
        return
      }

      if (key === 'z') {
        event.preventDefault()

        if (event.shiftKey) {
          state.redo()
        } else {
          state.undo()
        }
        return
      }

      if (key === 'y') {
        event.preventDefault()
        state.redo()
      }
    }

    window.addEventListener('focusin', handleFocusIn)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('focusin', handleFocusIn)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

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
        onNodeDragStop={handleNodeDragStop}
        onNodeContextMenu={handleNodeContextMenu}
        onPaneClick={closeContextMenu}
        onBeforeDelete={handleBeforeDelete}
        defaultViewport={initialViewport}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        panOnDrag={mode === 'pilih' ? [1, 2] : true}
        panOnScroll
        panActivationKeyCode="Space"
        zoomOnScroll={false}
        zoomOnPinch
        zoomActivationKeyCode={['Control', 'Meta']}
        nodesDraggable={mode === 'pilih'}
        nodesConnectable={mode === 'pilih'}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={['Delete', 'Backspace']}
        elementsSelectable={mode === 'pilih'}
        selectionOnDrag={mode === 'pilih'}
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        preventScrolling
        className="h-full w-full"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          color="var(--dot-grid)"
          bgColor="var(--bg)"
        />
        <Panel position="top-center" className="max-w-[calc(100vw-2rem)]">
          <Toolbar instance={instance} />
        </Panel>
      </ReactFlow>

      <PropertiesPanel />
      <FolderPanel instance={instance} />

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
