import type {
  Connection,
  OnEdgesChange,
  OnNodesChange,
  Viewport,
  XYPosition,
} from '@xyflow/react'
import { create } from 'zustand'

import { loadDoc } from '@/db/repo'
import { createUuid, formatBlockCode, formatStepCode } from '@/lib/ids'
import { FLOW_NODE_WIDTH, SINGLE_NODE_WIDTH } from '@/features/canvas/constants'
import type {
  AppEdge,
  AppNode,
  DocCounters,
  DocViewport,
  FlowData,
  FlowStep,
  ProjectDoc,
  SingleData,
} from '@/types/model'

export type CanvasMode = 'pilih' | 'tangan'
export type LoadStatus = 'idle' | 'memuat' | 'siap' | 'galat'
export type SaveStatus = 'tersimpan' | 'menyimpan' | 'gagal'

export type NewSingleOptions = Partial<
  Pick<SingleData, 'title' | 'description' | 'mediaKind' | 'assetId' | 'frameAssetIds'>
>

export type NewFlowOptions = Partial<Pick<FlowData, 'title' | 'description' | 'steps'>>

export type ProjectStore = {
  projectId: string | null
  nodes: AppNode[]
  edges: AppEdge[]
  viewport: DocViewport
  counters: DocCounters
  mode: CanvasMode
  loadStatus: LoadStatus
  saveStatus: SaveStatus
  revision: number
  titleEditNodeId: string | null
  hydrate: (projectId: string) => Promise<void>
  onNodesChange: OnNodesChange<AppNode>
  onEdgesChange: OnEdgesChange<AppEdge>
  setNodes: (nodes: AppNode[]) => void
  setEdges: (edges: AppEdge[]) => void
  setViewport: (viewport: Viewport) => void
  setMode: (mode: CanvasMode) => void
  setSaveStatus: (saveStatus: SaveStatus) => void
  addSingleNode: (position: XYPosition, options?: NewSingleOptions) => string
  updateSingleData: (nodeId: string, patch: Partial<SingleData>) => void
  addFlowNode: (position: XYPosition, options?: NewFlowOptions) => string
  updateFlowData: (nodeId: string, patch: Partial<FlowData>) => void
  addFlowSteps: (nodeId: string, assetIds: string[]) => void
  updateFlowStepLabel: (nodeId: string, stepId: string, label: string) => void
  moveFlowStep: (nodeId: string, stepId: string, direction: -1 | 1) => void
  moveFlowStepTo: (nodeId: string, stepId: string, targetIndex: number) => void
  removeFlowStep: (nodeId: string, stepId: string) => void
  addEdge: (connection: Connection) => string
  updateEdgeLabel: (edgeId: string, label: string) => void
  removeNode: (nodeId: string) => void
  clearSelection: () => void
  requestTitleEdit: (nodeId: string | null) => void
}

const emptyViewport: DocViewport = { x: 0, y: 0, zoom: 1 }
const emptyCounters: DocCounters = { folder: 0, block: 0 }

function nextStepNumber(steps: FlowStep[]): number {
  return (
    steps.reduce((max, step) => {
      const suffix = Number(step.code.slice(step.code.lastIndexOf('.') + 1))
      return Number.isFinite(suffix) ? Math.max(max, suffix) : max
    }, 0) + 1
  )
}

export function buildProjectDoc(state: ProjectStore): ProjectDoc | null {
  if (state.projectId === null) {
    return null
  }

  return {
    projectId: state.projectId,
    nodes: state.nodes,
    edges: state.edges,
    viewport: state.viewport,
    counters: state.counters,
  }
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  projectId: null,
  nodes: [],
  edges: [],
  viewport: { ...emptyViewport },
  counters: { ...emptyCounters },
  mode: 'pilih',
  loadStatus: 'idle',
  saveStatus: 'tersimpan',
  revision: 0,
  titleEditNodeId: null,

  hydrate: async (projectId) => {
    set({
      projectId,
      nodes: [],
      edges: [],
      viewport: { ...emptyViewport },
      counters: { ...emptyCounters },
      mode: 'pilih',
      loadStatus: 'memuat',
      saveStatus: 'tersimpan',
      revision: 0,
      titleEditNodeId: null,
    })

    try {
      const doc = await loadDoc(projectId)

      if (get().projectId !== projectId) {
        return
      }

      if (!doc) {
        set({ loadStatus: 'galat' })
        return
      }

      set({
        nodes: doc.nodes,
        edges: doc.edges.map((edge) => ({
          ...edge,
          type: edge.type ?? 'flow',
          data: { label: edge.data?.label ?? '' },
        })),
        viewport: doc.viewport,
        counters: doc.counters,
        loadStatus: 'siap',
        saveStatus: 'tersimpan',
        revision: 0,
        titleEditNodeId: null,
      })
    } catch {
      if (get().projectId === projectId) {
        set({ loadStatus: 'galat' })
      }
    }
  },

  onNodesChange: (changes) =>
    set((state) => ({
      nodes: changes.applyTo(state.nodes),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  onEdgesChange: (changes) =>
    set((state) => ({
      edges: changes.applyTo(state.edges),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  setNodes: (nodes) =>
    set((state) => ({
      nodes,
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  setEdges: (edges) =>
    set((state) => ({
      edges,
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  setViewport: (viewport) =>
    set((state) => {
      const current = state.viewport

      if (
        Math.abs(current.x - viewport.x) < 0.001 &&
        Math.abs(current.y - viewport.y) < 0.001 &&
        Math.abs(current.zoom - viewport.zoom) < 0.0001
      ) {
        return state
      }

      return {
        viewport: { x: viewport.x, y: viewport.y, zoom: viewport.zoom },
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    }),

  setMode: (mode) => set({ mode }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),

  addSingleNode: (position, options = {}) => {
    const id = createUuid()

    set((state) => {
      const counter = state.counters.block + 1
      const node: AppNode = {
        id,
        type: 'single',
        position,
        data: {
          code: formatBlockCode(counter),
          title: options.title ?? '',
          description: options.description ?? '',
          tags: [],
          mediaKind: options.mediaKind ?? null,
          assetId: options.assetId ?? null,
          frameAssetIds: options.frameAssetIds ?? [],
        },
        selected: true,
        style: { width: SINGLE_NODE_WIDTH },
      }

      return {
        nodes: [
          ...state.nodes.map((current) =>
            current.selected ? { ...current, selected: false } : current,
          ),
          node,
        ],
        counters: { ...state.counters, block: counter },
        titleEditNodeId: null,
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    })

    return id
  },

  updateSingleData: (nodeId, patch) =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId && node.type === 'single'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  addFlowNode: (position, options = {}) => {
    const id = createUuid()

    set((state) => {
      const counter = state.counters.block + 1
      const node: AppNode = {
        id,
        type: 'flow',
        position,
        data: {
          code: formatBlockCode(counter),
          title: options.title ?? '',
          description: options.description ?? '',
          tags: [],
          steps: options.steps ?? [],
        },
        selected: true,
        style: { width: FLOW_NODE_WIDTH },
      }

      return {
        nodes: [
          ...state.nodes.map((current) =>
            current.selected ? { ...current, selected: false } : current,
          ),
          node,
        ],
        counters: { ...state.counters, block: counter },
        titleEditNodeId: null,
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    })

    return id
  },

  updateFlowData: (nodeId, patch) =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId && node.type === 'flow'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  addFlowSteps: (nodeId, assetIds) =>
    set((state) => {
      if (assetIds.length === 0) {
        return state
      }

      let changed = false
      const nodes = state.nodes.map((node) => {
        if (node.id !== nodeId || node.type !== 'flow') {
          return node
        }

        changed = true
        let counter = nextStepNumber(node.data.steps)
        const additions: FlowStep[] = assetIds.map((assetId) => {
          const step: FlowStep = {
            id: createUuid(),
            code: formatStepCode(node.data.code, counter),
            assetId,
            label: '',
          }
          counter += 1
          return step
        })

        return {
          ...node,
          data: { ...node.data, steps: [...node.data.steps, ...additions] },
        }
      })

      if (!changed) {
        return state
      }

      return {
        nodes,
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    }),

  updateFlowStepLabel: (nodeId, stepId, label) =>
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId && node.type === 'flow'
          ? {
              ...node,
              data: {
                ...node.data,
                steps: node.data.steps.map((step) =>
                  step.id === stepId ? { ...step, label } : step,
                ),
              },
            }
          : node,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  moveFlowStep: (nodeId, stepId, direction) => {
    const node = get().nodes.find(
      (current) => current.id === nodeId && current.type === 'flow',
    )

    if (node === undefined || node.type !== 'flow') {
      return
    }

    const from = node.data.steps.findIndex((step) => step.id === stepId)

    if (from === -1) {
      return
    }

    get().moveFlowStepTo(nodeId, stepId, from + direction)
  },

  moveFlowStepTo: (nodeId, stepId, targetIndex) =>
    set((state) => {
      let changed = false
      const nodes = state.nodes.map((node) => {
        if (node.id !== nodeId || node.type !== 'flow') {
          return node
        }

        const from = node.data.steps.findIndex((step) => step.id === stepId)

        if (
          from === -1 ||
          targetIndex < 0 ||
          targetIndex >= node.data.steps.length ||
          from === targetIndex
        ) {
          return node
        }

        changed = true
        const steps = [...node.data.steps]
        const [moved] = steps.splice(from, 1)
        steps.splice(targetIndex, 0, moved)

        return { ...node, data: { ...node.data, steps } }
      })

      if (!changed) {
        return state
      }

      return {
        nodes,
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    }),

  removeFlowStep: (nodeId, stepId) =>
    set((state) => {
      let changed = false
      const nodes = state.nodes.map((node) => {
        if (node.id !== nodeId || node.type !== 'flow') {
          return node
        }

        const steps = node.data.steps.filter((step) => step.id !== stepId)

        if (steps.length === node.data.steps.length) {
          return node
        }

        changed = true
        return { ...node, data: { ...node.data, steps } }
      })

      if (!changed) {
        return state
      }

      return {
        nodes,
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    }),

  addEdge: (connection) => {
    const id = createUuid()

    set((state) => {
      const edge: AppEdge = {
        id,
        type: 'flow',
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle,
        targetHandle: connection.targetHandle,
        data: { label: '' },
        selected: true,
      }

      return {
        edges: [...state.edges.map((current) => ({ ...current, selected: false })), edge],
        nodes: state.nodes.map((node) =>
          node.selected ? { ...node, selected: false } : node,
        ),
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    })

    return id
  },

  updateEdgeLabel: (edgeId, label) =>
    set((state) => ({
      edges: state.edges.map((edge) =>
        edge.id === edgeId ? { ...edge, data: { ...edge.data, label } } : edge,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  removeNode: (nodeId) =>
    set((state) => ({
      nodes: state.nodes.filter((node) => node.id !== nodeId),
      edges: state.edges.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
      titleEditNodeId: state.titleEditNodeId === nodeId ? null : state.titleEditNodeId,
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })),

  clearSelection: () =>
    set((state) => {
      if (!state.nodes.some((node) => node.selected)) {
        return state
      }

      return {
        nodes: state.nodes.map((node) =>
          node.selected ? { ...node, selected: false } : node,
        ),
      }
    }),

  requestTitleEdit: (nodeId) => set({ titleEditNodeId: nodeId }),
}))
