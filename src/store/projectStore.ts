import type {
  Connection,
  OnEdgesChange,
  OnNodesChange,
  Viewport,
  XYPosition,
} from '@xyflow/react'
import { create } from 'zustand'

import { gcOrphanAssets, loadDoc } from '@/db/repo'
import {
  createUuid,
  formatBlockCode,
  formatFolderCode,
  formatStepCode,
} from '@/lib/ids'
import {
  useHistoryStore,
  type HistorySnapshot,
} from '@/store/historyStore'
import {
  FLOW_NODE_WIDTH,
  FOLDER_DEFAULT_HEIGHT,
  FOLDER_DEFAULT_WIDTH,
  FOLDER_MIN_HEIGHT,
  FOLDER_MIN_WIDTH,
  FOLDER_PADDING,
  SINGLE_NODE_WIDTH,
} from '@/features/canvas/constants'
import type {
  AppEdge,
  AppNode,
  DocCounters,
  DocViewport,
  FlowData,
  FlowNode,
  FlowStep,
  FolderData,
  ProjectDoc,
  SingleData,
  SingleNode,
} from '@/types/model'

export type CanvasMode = 'pilih' | 'tangan'
export type LoadStatus = 'idle' | 'memuat' | 'siap' | 'galat'
export type SaveStatus = 'tersimpan' | 'menyimpan' | 'gagal'

export type NewSingleOptions = Partial<
  Pick<SingleData, 'title' | 'description' | 'mediaKind' | 'assetId' | 'frameAssetIds'>
>

export type NewFlowOptions = Partial<Pick<FlowData, 'title' | 'description' | 'steps'>>

export type NewFolderOptions = Partial<Pick<FolderData, 'title' | 'description'>>

export type FolderDeleteMode = 'saja' | 'isi'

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
  addFolderNode: (position: XYPosition, options?: NewFolderOptions) => string
  updateFolderData: (nodeId: string, patch: Partial<FolderData>) => void
  setNodeParent: (
    nodeId: string,
    folderId: string | null,
    position: XYPosition,
  ) => void
  resizeFolder: (folderId: string, width: number, height: number) => void
  deleteFolder: (folderId: string, mode: FolderDeleteMode) => void
  selectNode: (nodeId: string) => void
  addFlowSteps: (nodeId: string, assetIds: string[]) => void
  updateFlowStepLabel: (nodeId: string, stepId: string, label: string) => void
  moveFlowStep: (nodeId: string, stepId: string, direction: -1 | 1) => void
  moveFlowStepTo: (nodeId: string, stepId: string, targetIndex: number) => void
  removeFlowStep: (nodeId: string, stepId: string) => void
  addEdge: (connection: Connection) => string
  updateEdgeLabel: (edgeId: string, label: string) => void
  removeNode: (nodeId: string) => void
  deleteNodes: (nodeIds: string[]) => void
  duplicateNodes: (nodeIds: string[]) => void
  moveNodesToFolder: (nodeIds: string[], folderId: string | null) => void
  recordHistory: (coalesceKey?: string) => void
  undo: () => void
  redo: () => void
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

function orderNodes(nodes: AppNode[]): AppNode[] {
  return [
    ...nodes.filter((node) => node.type === 'folder'),
    ...nodes.filter((node) => node.type !== 'folder'),
  ]
}

const DUPLICATE_OFFSET = 32

function cloneNode(node: AppNode): AppNode {
  return {
    ...structuredClone(node),
    position: { ...node.position },
    style: node.style === undefined ? undefined : { ...node.style },
    dragging: false,
  } as AppNode
}

function snapshotState(
  state: Pick<ProjectStore, 'nodes' | 'edges' | 'counters'>,
): HistorySnapshot {
  return {
    nodes: state.nodes.map(cloneNode),
    edges: state.edges.map((edge) => ({
      ...edge,
      data: { ...edge.data },
    })),
    counters: { ...state.counters },
  }
}

function textCoalesceKey(nodeId: string, kind: string, patch: object): string | undefined {
  const keys = Object.keys(patch).sort()

  if (
    keys.length === 0 ||
    keys.some((key) => key !== 'title' && key !== 'description')
  ) {
    return undefined
  }

  return `${kind}:${nodeId}:${keys.join('+')}`
}

function estimateWidth(node: AppNode): number {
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

  if (node.type === 'single') {
    return SINGLE_NODE_WIDTH
  }

  return node.type === 'flow' ? FLOW_NODE_WIDTH : FOLDER_DEFAULT_WIDTH
}

function estimateHeight(node: AppNode): number {
  if (node.measured?.height !== undefined) {
    return node.measured.height
  }

  if (typeof node.height === 'number') {
    return node.height
  }

  const styleHeight = node.style?.height

  if (typeof styleHeight === 'number') {
    return styleHeight
  }

  if (node.type === 'folder') {
    return FOLDER_DEFAULT_HEIGHT
  }

  return node.type === 'single' ? 260 : 300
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

export const useProjectStore = create<ProjectStore>((set, get) => {
  const recordBefore = (coalesceKey?: string) => {
    const state = get()

    if (state.loadStatus !== 'siap') {
      return
    }

    const history = useHistoryStore.getState()

    if (coalesceKey !== undefined && history.coalesceKey === coalesceKey) {
      return
    }

    history.record(snapshotState(state), coalesceKey)
  }

  return {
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
    useHistoryStore.getState().clear()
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

      await gcOrphanAssets(projectId).catch(() => undefined)

      if (get().projectId !== projectId) {
        return
      }

      set({
        nodes: orderNodes(doc.nodes),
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
    recordBefore()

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

  updateSingleData: (nodeId, patch) => {
    recordBefore(textCoalesceKey(nodeId, 'single', patch))

    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId && node.type === 'single'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    }))
  },

  addFlowNode: (position, options = {}) => {
    const id = createUuid()
    recordBefore()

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

  updateFlowData: (nodeId, patch) => {
    recordBefore(textCoalesceKey(nodeId, 'flow', patch))

    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId && node.type === 'flow'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    }))
  },

  addFolderNode: (position, options = {}) => {
    const id = createUuid()
    recordBefore()

    set((state) => {
      const counter = state.counters.folder + 1
      const node: AppNode = {
        id,
        type: 'folder',
        position,
        data: {
          code: formatFolderCode(counter),
          title: options.title ?? '',
          description: options.description ?? '',
          tags: [],
        },
        selected: true,
        width: FOLDER_DEFAULT_WIDTH,
        height: FOLDER_DEFAULT_HEIGHT,
      }

      return {
        nodes: [
          node,
          ...state.nodes.map((current) =>
            current.selected ? { ...current, selected: false } : current,
          ),
        ],
        counters: { ...state.counters, folder: counter },
        titleEditNodeId: null,
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    })

    return id
  },

  updateFolderData: (nodeId, patch) => {
    recordBefore(textCoalesceKey(nodeId, 'folder', patch))

    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === nodeId && node.type === 'folder'
          ? { ...node, data: { ...node.data, ...patch } }
          : node,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    }))
  },

  setNodeParent: (nodeId, folderId, position) =>
    set((state) => {
      const node = state.nodes.find((current) => current.id === nodeId)

      if (node === undefined || node.type === 'folder') {
        return state
      }

      const nodes = state.nodes.map((current) =>
        current.id === nodeId
          ? { ...current, parentId: folderId ?? undefined, position }
          : current,
      )

      return {
        nodes: orderNodes(nodes),
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    }),

  resizeFolder: (folderId, width, height) =>
    set((state) => {
      const folder = state.nodes.find(
        (node) => node.id === folderId && node.type === 'folder',
      )

      if (folder === undefined) {
        return state
      }

      if (folder.width === width && folder.height === height) {
        return state
      }

      return {
        nodes: state.nodes.map((node) =>
          node.id === folderId ? { ...node, width, height } : node,
        ),
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    }),

  deleteFolder: (folderId, mode) => {
    const target = get().nodes.find(
      (node) => node.id === folderId && node.type === 'folder',
    )

    if (target === undefined) {
      return
    }

    recordBefore()

    set((state) => {
      const folder = state.nodes.find(
        (node) => node.id === folderId && node.type === 'folder',
      )

      if (folder === undefined) {
        return state
      }

      const removedIds = new Set<string>([folderId])

      if (mode === 'isi') {
        for (const node of state.nodes) {
          if (node.parentId === folderId) {
            removedIds.add(node.id)
          }
        }
      }

      const nodes = state.nodes
        .filter((node) => !removedIds.has(node.id))
        .map((node) => {
          if (mode === 'saja' && node.parentId === folderId) {
            return {
              ...node,
              parentId: undefined,
              position: {
                x: node.position.x + folder.position.x,
                y: node.position.y + folder.position.y,
              },
            }
          }

          return node
        })

      return {
        nodes: orderNodes(nodes),
        edges: state.edges.filter(
          (edge) => !removedIds.has(edge.source) && !removedIds.has(edge.target),
        ),
        titleEditNodeId:
          state.titleEditNodeId !== null && removedIds.has(state.titleEditNodeId)
            ? null
            : state.titleEditNodeId,
        revision: state.revision + 1,
        saveStatus: 'menyimpan',
      }
    })
  },

  selectNode: (nodeId) =>
    set((state) => ({
      nodes: state.nodes.map((node) => ({ ...node, selected: node.id === nodeId })),
      edges: state.edges.map((edge) => ({ ...edge, selected: false })),
    })),

  addFlowSteps: (nodeId, assetIds) => {
    if (assetIds.length === 0) {
      return
    }

    const target = get().nodes.find(
      (node) => node.id === nodeId && node.type === 'flow',
    )

    if (target === undefined) {
      return
    }

    recordBefore()

    set((state) => {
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
    })
  },

  updateFlowStepLabel: (nodeId, stepId, label) => {
    recordBefore(`step:${nodeId}:${stepId}`)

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
    }))
  },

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

  moveFlowStepTo: (nodeId, stepId, targetIndex) => {
    const target = get().nodes.find(
      (node) => node.id === nodeId && node.type === 'flow',
    )

    if (target === undefined || target.type !== 'flow') {
      return
    }

    const currentIndex = target.data.steps.findIndex((step) => step.id === stepId)

    if (
      currentIndex === -1 ||
      targetIndex < 0 ||
      targetIndex >= target.data.steps.length ||
      currentIndex === targetIndex
    ) {
      return
    }

    recordBefore()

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
    })
  },

  removeFlowStep: (nodeId, stepId) => {
    const target = get().nodes.find(
      (node) => node.id === nodeId && node.type === 'flow',
    )

    if (
      target === undefined ||
      target.type !== 'flow' ||
      !target.data.steps.some((step) => step.id === stepId)
    ) {
      return
    }

    recordBefore()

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
    })
  },

  addEdge: (connection) => {
    const id = createUuid()
    recordBefore()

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

  updateEdgeLabel: (edgeId, label) => {
    recordBefore(`edge:${edgeId}`)

    set((state) => ({
      edges: state.edges.map((edge) =>
        edge.id === edgeId ? { ...edge, data: { ...edge.data, label } } : edge,
      ),
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    }))
  },

  removeNode: (nodeId) => {
    const target = get().nodes.find((node) => node.id === nodeId)

    if (target === undefined) {
      return
    }

    recordBefore()

    set((state) => ({
      nodes: state.nodes.filter((node) => node.id !== nodeId),
      edges: state.edges.filter(
        (edge) => edge.source !== nodeId && edge.target !== nodeId,
      ),
      titleEditNodeId:
        state.titleEditNodeId === nodeId ? null : state.titleEditNodeId,
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    }))
  },

  deleteNodes: (nodeIds) => {
    const state = get()
    const idSet = new Set(nodeIds)
    const targets = state.nodes.filter(
      (node) => idSet.has(node.id) && node.type !== 'folder',
    )

    if (targets.length === 0) {
      return
    }

    recordBefore()

    const removed = new Set(targets.map((node) => node.id))

    set((current) => ({
      nodes: current.nodes.filter((node) => !removed.has(node.id)),
      edges: current.edges.filter(
        (edge) => !removed.has(edge.source) && !removed.has(edge.target),
      ),
      titleEditNodeId:
        current.titleEditNodeId !== null && removed.has(current.titleEditNodeId)
          ? null
          : current.titleEditNodeId,
      revision: current.revision + 1,
      saveStatus: 'menyimpan',
    }))
  },

  duplicateNodes: (nodeIds) => {
    const state = get()
    const idSet = new Set(nodeIds)
    const sources = state.nodes.filter(
      (node): node is SingleNode | FlowNode =>
        idSet.has(node.id) && node.type !== 'folder',
    )

    if (sources.length === 0) {
      return
    }

    recordBefore()

    let counter = state.counters.block
    const idMap = new Map<string, string>()

    const duplicates = sources.map<AppNode>((source) => {
      counter += 1
      const id = createUuid()
      idMap.set(source.id, id)
      const code = formatBlockCode(counter)
      const position = {
        x: source.position.x + DUPLICATE_OFFSET,
        y: source.position.y + DUPLICATE_OFFSET,
      }

      if (source.type === 'single') {
        return {
          ...structuredClone(source),
          id,
          position,
          selected: true,
          dragging: false,
          data: { ...structuredClone(source.data), code },
        }
      }

      return {
        ...structuredClone(source),
        id,
        position,
        selected: true,
        dragging: false,
        data: {
          ...structuredClone(source.data),
          code,
          steps: source.data.steps.map((step, index) => ({
            ...step,
            id: createUuid(),
            code: formatStepCode(code, index + 1),
          })),
        },
      }
    })

    const duplicateEdges = state.edges
      .filter((edge) => idMap.has(edge.source) && idMap.has(edge.target))
      .map<AppEdge>((edge) => ({
        ...structuredClone(edge),
        id: createUuid(),
        source: idMap.get(edge.source) ?? edge.source,
        target: idMap.get(edge.target) ?? edge.target,
        selected: false,
      }))

    set((current) => ({
      nodes: orderNodes([
        ...current.nodes.map((node) =>
          node.selected ? { ...node, selected: false } : node,
        ),
        ...duplicates,
      ]),
      edges: [
        ...current.edges.map((edge) =>
          edge.selected ? { ...edge, selected: false } : edge,
        ),
        ...duplicateEdges,
      ],
      counters: { ...current.counters, block: counter },
      titleEditNodeId: null,
      revision: current.revision + 1,
      saveStatus: 'menyimpan',
    }))
  },

  moveNodesToFolder: (nodeIds, folderId) => {
    const state = get()
    const idSet = new Set(nodeIds)
    const targets = state.nodes.filter(
      (node) => idSet.has(node.id) && node.type !== 'folder',
    )

    if (targets.length === 0) {
      return
    }

    const targetFolder =
      folderId === null
        ? undefined
        : state.nodes.find(
            (node) => node.id === folderId && node.type === 'folder',
          )

    if (folderId !== null && targetFolder === undefined) {
      return
    }

    if (targets.every((node) => (node.parentId ?? null) === folderId)) {
      return
    }

    recordBefore()

    set((current) => {
      const nodes = current.nodes.map((node) => {
        if (!idSet.has(node.id) || node.type === 'folder') {
          return node
        }

        const parentFolder =
          node.parentId === undefined
            ? undefined
            : current.nodes.find(
                (candidate) =>
                  candidate.id === node.parentId && candidate.type === 'folder',
              )

        const absolute = {
          x: node.position.x + (parentFolder?.position.x ?? 0),
          y: node.position.y + (parentFolder?.position.y ?? 0),
        }

        const position =
          folderId === null
            ? absolute
            : {
                x: absolute.x - (targetFolder?.position.x ?? 0),
                y: absolute.y - (targetFolder?.position.y ?? 0),
              }

        return { ...node, parentId: folderId ?? undefined, position }
      })

      let nextNodes = nodes

      if (folderId !== null) {
        const folder = nodes.find(
          (node) => node.id === folderId && node.type === 'folder',
        )

        if (folder !== undefined && folder.type === 'folder') {
          const children = nodes.filter(
            (node) => node.parentId === folderId && node.type !== 'folder',
          )
          let width = folder.width ?? FOLDER_DEFAULT_WIDTH
          let height = folder.height ?? FOLDER_DEFAULT_HEIGHT

          for (const child of children) {
            width = Math.max(
              width,
              child.position.x + estimateWidth(child) + FOLDER_PADDING,
            )
            height = Math.max(
              height,
              child.position.y + estimateHeight(child) + FOLDER_PADDING,
            )
          }

          width = Math.max(width, FOLDER_MIN_WIDTH)
          height = Math.max(height, FOLDER_MIN_HEIGHT)

          nextNodes = nodes.map((node) =>
            node.id === folderId ? { ...node, width, height } : node,
          )
        }
      }

      return {
        nodes: orderNodes(nextNodes),
        revision: current.revision + 1,
        saveStatus: 'menyimpan',
      }
    })
  },

  recordHistory: (coalesceKey) => recordBefore(coalesceKey),

  undo: () => {
    const state = get()

    if (state.loadStatus !== 'siap') {
      return
    }

    const previous = useHistoryStore.getState().undo(snapshotState(state))

    if (previous === null) {
      return
    }

    set({
      nodes: previous.nodes,
      edges: previous.edges,
      counters: {
        folder: Math.max(state.counters.folder, previous.counters.folder),
        block: Math.max(state.counters.block, previous.counters.block),
      },
      titleEditNodeId: null,
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })
  },

  redo: () => {
    const state = get()

    if (state.loadStatus !== 'siap') {
      return
    }

    const next = useHistoryStore.getState().redo(snapshotState(state))

    if (next === null) {
      return
    }

    set({
      nodes: next.nodes,
      edges: next.edges,
      counters: {
        folder: Math.max(state.counters.folder, next.counters.folder),
        block: Math.max(state.counters.block, next.counters.block),
      },
      titleEditNodeId: null,
      revision: state.revision + 1,
      saveStatus: 'menyimpan',
    })
  },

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
  }
})
