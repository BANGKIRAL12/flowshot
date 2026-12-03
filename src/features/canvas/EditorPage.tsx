import { AlertTriangle, ArrowLeft, Download, Layers, Monitor } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { ThemeToggle } from '@/app/ThemeToggle'
import { useToast } from '@/app/Toast'
import { getProject } from '@/db/repo'
import { buildProjectZip } from '@/features/export/zip'
import { downloadBlob, slugifyName } from '@/lib/download'
import { strings } from '@/lib/strings'
import { shouldWarnLowQuota } from '@/lib/storage'
import { useProjectStore } from '@/store/projectStore'
import { CanvasView } from './CanvasView'
import { useAutosave } from './useAutosave'

type EditorPageProps = {
  projectId: string
}

function AutosaveController({ projectId }: { projectId: string }) {
  useAutosave(projectId)
  return null
}

function EditorSkeleton() {
  return (
    <div
      role="status"
      className="canvas-dots relative h-full w-full overflow-hidden p-6"
    >
      <span className="sr-only">{strings.editor.memuat}</span>
      <div
        aria-hidden="true"
        className="absolute inset-0 flex flex-col items-center justify-center gap-6"
      >
        <div className="h-12 w-72 max-w-full animate-pulse rounded-[24px] border border-border bg-surface" />
        <div className="flex flex-wrap justify-center gap-6">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="w-[240px] max-w-[45vw] animate-pulse rounded-[16px] border border-border bg-surface p-3"
            >
              <div className="h-32 rounded-[8px] bg-surface-2" />
              <div className="mt-3 h-4 w-2/3 rounded bg-surface-2" />
              <div className="mt-2 h-3 w-1/2 rounded bg-surface-2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function EditorPage({ projectId }: EditorPageProps) {
  const { showToast } = useToast()
  const hydrate = useProjectStore((state) => state.hydrate)
  const storeProjectId = useProjectStore((state) => state.projectId)
  const loadStatus = useProjectStore((state) => state.loadStatus)
  const hydratedProjectId = useRef<string | null>(null)
  const [savingZip, setSavingZip] = useState(false)

  const ready = loadStatus === 'siap' && storeProjectId === projectId
  const failed = loadStatus === 'galat' && storeProjectId === projectId

  const handleSaveZip = async () => {
    if (savingZip) {
      return
    }

    setSavingZip(true)

    try {
      const [blob, project] = await Promise.all([
        buildProjectZip(projectId),
        getProject(projectId),
      ])
      const name =
        project === undefined || project.name.trim() === ''
          ? strings.ekspor.tanpaNama
          : project.name
      downloadBlob(blob, `${slugifyName(name)}.zip`)
      showToast(strings.editor.toast.simpanZipSukses, 'sukses')
    } catch {
      showToast(strings.editor.toast.simpanZipGagal, 'galat')
    } finally {
      setSavingZip(false)
    }
  }

  useEffect(() => {
    if (hydratedProjectId.current === projectId) {
      return
    }

    hydratedProjectId.current = projectId
    void hydrate(projectId)
  }, [hydrate, projectId])

  useEffect(() => {
    if (typeof navigator.storage?.persist === 'function') {
      void navigator.storage.persist().catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    if (failed) {
      showToast(strings.editor.toast.muatGagal, 'galat')
    }
  }, [failed, showToast])

  useEffect(() => {
    if (!ready) {
      return
    }

    void shouldWarnLowQuota().then((warn) => {
      if (warn) {
        showToast(strings.editor.toast.kuotaMenipis, 'galat')
      }
    })
  }, [ready, showToast])

  return (
    <div className="flex h-full flex-col bg-bg text-text">
      <AutosaveController projectId={projectId} />
      <header className="flex items-center justify-between gap-4 border-b border-border bg-surface px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <a
            href="#/"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            {strings.common.kembaliKeBeranda}
          </a>
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary text-on-primary">
            <Layers size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{strings.editor.judul}</p>
            <p className="truncate font-mono text-xs text-text-muted">
              {strings.editor.labelIdProyek}: {projectId}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSaveZip()}
            disabled={!ready || savingZip}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download size={14} aria-hidden="true" />
            {savingZip ? strings.editor.menyimpanZip : strings.editor.simpanZip}
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        <div className="hidden h-full md:block">
          {ready ? (
            <CanvasView />
          ) : failed ? (
            <div className="canvas-dots flex h-full items-center justify-center p-6">
              <div className="w-full max-w-md rounded-[16px] border border-border bg-surface p-6 text-center shadow-sm">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
                  <AlertTriangle size={22} aria-hidden="true" className="text-accent" />
                </span>
                <h1 className="mt-3 text-xl font-medium">{strings.editor.galat.judul}</h1>
                <p className="mt-2 text-sm text-text-muted">
                  {strings.editor.galat.deskripsi}
                </p>
                <button
                  type="button"
                  onClick={() => void hydrate(projectId)}
                  className="mt-4 rounded-[10px] bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
                >
                  {strings.editor.galat.aksi}
                </button>
              </div>
            </div>
          ) : (
            <EditorSkeleton />
          )}
        </div>

        <div className="flex h-full items-center justify-center p-6 md:hidden">
          <div className="w-full max-w-sm rounded-[16px] border border-border bg-surface p-6 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
              <Monitor size={22} aria-hidden="true" className="text-primary" />
            </span>
            <h1 className="mt-3 text-xl font-medium">{strings.editor.layarKecil.judul}</h1>
            <p className="mt-2 text-sm text-text-muted">
              {strings.editor.layarKecil.deskripsi}
            </p>
            <a
              href="#/"
              className="mt-4 inline-flex items-center justify-center rounded-[10px] border border-border bg-surface-2 px-4 py-2 text-sm font-medium text-text transition-colors hover:border-primary"
            >
              {strings.common.kembaliKeBeranda}
            </a>
          </div>
        </div>
      </main>
    </div>
  )
}
