import type { OnEdgesChange, OnNodesChange, Viewport } from '@xyflow/react'
import { create } from 'zustand'

import { loadDoc } from '@/db/repo'
import type { AppEdge, AppNode, DocCounters, DocViewport, ProjectDoc } from '@/types/model'

export type CanvasMode = 'pilih' | 'tangan'
export type LoadStatus = 'idle' | 'memuat' | 'siap' | 'galat'
export type SaveStatus = 'tersimpan' | 'menyimpan' | 'gagal'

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
  hydrate: (projectId: string) => Promise<void>
  onNodesChange: OnNodesChange<AppNode>
  onEdgesChange: OnEdgesChange<AppEdge>
  setNodes: (nodes: AppNode[]) => void
  setEdges: (edges: AppEdge[]) => void
  setViewport: (viewport: Viewport) => void
  setMode: (mode: CanvasMode) => void
  setSaveStatus: (saveStatus: SaveStatus) => void
}

const emptyViewport: DocViewport = { x: 0, y: 0, zoom: 1 }
const emptyCounters: DocCounters = { folder: 0, block: 0 }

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
        edges: doc.edges,
        viewport: doc.viewport,
        counters: doc.counters,
        loadStatus: 'siap',
        saveStatus: 'tersimpan',
        revision: 0,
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
}))
