import {
  Background,
  BackgroundVariant,
  Panel,
  ReactFlow,
  type OnMove,
  type ReactFlowInstance,
} from '@xyflow/react'
import { useCallback, useState } from 'react'

import '@xyflow/react/dist/style.css'

import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { AppEdge, AppNode, DocViewport } from '@/types/model'
import { MAX_ZOOM, MIN_ZOOM } from './constants'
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

  const handleInit = useCallback((reactFlowInstance: ReactFlowInstance<AppNode, AppEdge>) => {
    setInstance(reactFlowInstance)
  }, [])

  const handleMove = useCallback<OnMove>(
    (_event, viewport) => {
      setViewport(viewport)
    },
    [setViewport],
  )

  return (
    <div className="relative h-full w-full bg-bg">
      <ReactFlow<AppNode, AppEdge>
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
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
        nodesConnectable={false}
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
