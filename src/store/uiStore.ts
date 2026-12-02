import { create } from 'zustand'

import { applyTheme, getStoredTheme, type ThemeMode } from '@/app/theme'

export const CANVAS_SETTINGS_STORAGE_KEY = 'flowshot-canvas-settings'

type CanvasSettings = {
  showGrid: boolean
  snapToGrid: boolean
  showMinimap: boolean
}

const defaultCanvasSettings: CanvasSettings = {
  showGrid: true,
  snapToGrid: false,
  showMinimap: true,
}

function readCanvasSettings(): CanvasSettings {
  try {
    const raw = localStorage.getItem(CANVAS_SETTINGS_STORAGE_KEY)

    if (raw === null) {
      return { ...defaultCanvasSettings }
    }

    const parsed: unknown = JSON.parse(raw)

    if (typeof parsed !== 'object' || parsed === null) {
      return { ...defaultCanvasSettings }
    }

    const candidate = parsed as Partial<Record<keyof CanvasSettings, unknown>>

    return {
      showGrid:
        typeof candidate.showGrid === 'boolean'
          ? candidate.showGrid
          : defaultCanvasSettings.showGrid,
      snapToGrid:
        typeof candidate.snapToGrid === 'boolean'
          ? candidate.snapToGrid
          : defaultCanvasSettings.snapToGrid,
      showMinimap:
        typeof candidate.showMinimap === 'boolean'
          ? candidate.showMinimap
          : defaultCanvasSettings.showMinimap,
    }
  } catch {
    return { ...defaultCanvasSettings }
  }
}

function persistCanvasSettings(settings: CanvasSettings): void {
  try {
    localStorage.setItem(CANVAS_SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Pengaturan tetap berlaku untuk sesi ini meski penyimpanan tidak tersedia.
  }
}

type UiStore = CanvasSettings & {
  theme: ThemeMode
  preview: PreviewTarget | null
  setShowGrid: (value: boolean) => void
  setSnapToGrid: (value: boolean) => void
  setShowMinimap: (value: boolean) => void
  setTheme: (mode: ThemeMode) => void
  openPreview: (target: PreviewTarget) => void
  closePreview: () => void
  setPreviewStep: (stepIndex: number) => void
}

export type PreviewTarget = {
  nodeId: string
  stepIndex: number | null
}

const initialCanvasSettings = readCanvasSettings()

export const useUiStore = create<UiStore>((set, get) => {
  const updateCanvasSettings = (patch: Partial<CanvasSettings>) => {
    set(patch)

    const state = get()
    persistCanvasSettings({
      showGrid: state.showGrid,
      snapToGrid: state.snapToGrid,
      showMinimap: state.showMinimap,
    })
  }

  return {
    ...initialCanvasSettings,
    theme: getStoredTheme(),
    preview: null,
    setShowGrid: (value) => updateCanvasSettings({ showGrid: value }),
    setSnapToGrid: (value) => updateCanvasSettings({ snapToGrid: value }),
    setShowMinimap: (value) => updateCanvasSettings({ showMinimap: value }),
    setTheme: (mode) => {
      applyTheme(mode)
      set({ theme: mode })
    },
    openPreview: (target) => set({ preview: target }),
    closePreview: () => set({ preview: null }),
    setPreviewStep: (stepIndex) => {
      const preview = get().preview

      if (preview !== null) {
        set({ preview: { ...preview, stepIndex } })
      }
    },
  }
})
