import { create } from 'zustand'

import type { AppEdge, AppNode, DocCounters } from '@/types/model'

export const HISTORY_LIMIT = 100

export type HistorySnapshot = {
  nodes: AppNode[]
  edges: AppEdge[]
  counters: DocCounters
}

type HistoryStore = {
  past: HistorySnapshot[]
  future: HistorySnapshot[]
  coalesceKey: string | null
  record: (snapshot: HistorySnapshot, coalesceKey?: string) => void
  resetCoalescing: () => void
  undo: (current: HistorySnapshot) => HistorySnapshot | null
  redo: (current: HistorySnapshot) => HistorySnapshot | null
  clear: () => void
}

function trimPast(past: HistorySnapshot[]): HistorySnapshot[] {
  if (past.length <= HISTORY_LIMIT) {
    return past
  }

  return past.slice(past.length - HISTORY_LIMIT)
}

export const useHistoryStore = create<HistoryStore>((set, get) => ({
  past: [],
  future: [],
  coalesceKey: null,

  record: (snapshot, coalesceKey) => {
    const state = get()

    if (coalesceKey !== undefined && coalesceKey === state.coalesceKey) {
      return
    }

    set({
      past: trimPast([...state.past, snapshot]),
      future: [],
      coalesceKey: coalesceKey ?? null,
    })
  },

  resetCoalescing: () => {
    if (get().coalesceKey !== null) {
      set({ coalesceKey: null })
    }
  },

  undo: (current) => {
    const state = get()

    if (state.past.length === 0) {
      return null
    }

    const previous = state.past[state.past.length - 1]

    set({
      past: state.past.slice(0, -1),
      future: [current, ...state.future].slice(0, HISTORY_LIMIT),
      coalesceKey: null,
    })

    return previous
  },

  redo: (current) => {
    const state = get()

    if (state.future.length === 0) {
      return null
    }

    const next = state.future[0]

    set({
      past: trimPast([...state.past, current]),
      future: state.future.slice(1),
      coalesceKey: null,
    })

    return next
  },

  clear: () => set({ past: [], future: [], coalesceKey: null }),
}))
