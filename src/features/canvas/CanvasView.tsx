import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Panel,
  ReactFlow,
  type Connection,
  type OnMove,
  type ReactFlowInstance,
} from '@xyflow/react'
import { useCallback, useEffect, useState, type DragEvent } from 'react'

import '@xyflow/react/dist/style.css'

import { useToast } from '@/app/Toast'
import { useImageImport } from '@/features/import/useImageImport'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { AppEdge, AppNode, DocViewport } from '@/types/model'
import { MAX_ZOOM, MIN_ZOOM } from './constants'
import { edgeTypes } from './edges/edgeTypes'
import { nodeTypes } from './nodes/nodeTypes'
import { PropertiesPanel } from './PropertiesPanel'
import { Toolbar } from './Toolbar'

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
  const importImages = useImageImport()
  const { showToast } = useToast()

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

  const handleMove = useCallback<OnMove>(
    (_event, viewport) => {
      setViewport(viewport)
    },
    [setViewport],
  )

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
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
        defaultViewport={initialViewport}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        panOnDrag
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
        selectionOnDrag={false}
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
