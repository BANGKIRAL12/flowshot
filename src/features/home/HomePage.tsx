import {
  AlertTriangle,
  FileArchive,
  FlaskConical,
  Layers,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'

import { ThemeToggle } from '@/app/ThemeToggle'
import { useToast } from '@/app/Toast'
import { navigate } from '@/app/router'
import {
  createProject,
  deleteProject,
  duplicateProject,
  listProjects,
  renameProject,
} from '@/db/repo'
import { buildProjectZip, importProjectZip, ZipImportError } from '@/features/export/zip'
import { downloadBlob, slugifyName } from '@/lib/download'
import { strings } from '@/lib/strings'
import type { Project } from '@/types/model'

import { DeleteProjectDialog } from './DeleteProjectDialog'
import { ProjectCard } from './ProjectCard'
import { ProjectNameDialog } from './ProjectNameDialog'
import { primaryButtonClass, secondaryButtonClass } from './ui'

type HomeStatus = 'memuat' | 'siap' | 'galat'

type NameDialogState = { mode: 'buat' } | { mode: 'ganti'; project: Project }

function normalizeProjectName(name: string): string {
  const trimmed = name.trim()
  return trimmed.length > 0 ? trimmed : strings.beranda.tanpaNama
}

function importErrorMessage(error: unknown): string {
  if (error instanceof ZipImportError) {
    switch (error.code) {
      case 'NO_MANIFEST':
        return strings.beranda.toast.imporTanpaManifest
      case 'NEWER_SCHEMA':
        return strings.beranda.toast.imporSkemaBaru
      case 'BAD_ZIP':
        return strings.beranda.toast.imporRusak
    }
  }

  return strings.beranda.toast.imporGagal
}

export function HomePage() {
  const { showToast } = useToast()
  const [projects, setProjects] = useState<Project[]>([])
  const [status, setStatus] = useState<HomeStatus>('memuat')
  const [nameDialog, setNameDialog] = useState<NameDialogState | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null)
  const [busy, setBusy] = useState(false)
  const importRef = useRef<HTMLInputElement>(null)

  const loadProjects = useCallback(
    async (mode: 'awal' | 'segarkan' = 'segarkan') => {
      if (mode === 'awal') {
        setStatus('memuat')
      }

      try {
        const items = await listProjects()
        setProjects(items)
        setStatus('siap')
      } catch {
        if (mode === 'awal') {
          setStatus('galat')
        }

        showToast(strings.beranda.toast.muatGagal, 'galat')
      }
    },
    [showToast],
  )

  useEffect(() => {
    void loadProjects('awal')
  }, [loadProjects])

  const handleNameSubmit = async (name: string) => {
    if (!nameDialog) {
      return
    }

    const mode = nameDialog.mode
    const projectId = nameDialog.mode === 'ganti' ? nameDialog.project.id : null
    const finalName = normalizeProjectName(name)

    setBusy(true)

    try {
      if (mode === 'buat') {
        const project = await createProject(finalName)
        setNameDialog(null)
        navigate(`/p/${project.id}`)
        return
      }

      if (projectId !== null) {
        await renameProject(projectId, finalName)
        const now = Date.now()
        setProjects((current) =>
          current
            .map((project) =>
              project.id === projectId ? { ...project, name: finalName, updatedAt: now } : project,
            )
            .sort((a, b) => b.updatedAt - a.updatedAt),
        )
        setNameDialog(null)
        await loadProjects()
      }
    } catch {
      showToast(
        mode === 'buat'
          ? strings.beranda.toast.buatGagal
          : strings.beranda.toast.gantiGagal,
        'galat',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleDuplicate = async (project: Project) => {
    setBusy(true)

    try {
      const duplicate = await duplicateProject(project.id)
      setProjects((current) => [duplicate, ...current])
      await loadProjects()
    } catch {
      showToast(strings.beranda.toast.duplikatGagal, 'galat')
    } finally {
      setBusy(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) {
      return
    }

    const projectId = deleteTarget.id
    setBusy(true)

    try {
      await deleteProject(projectId)
      setProjects((current) => current.filter((project) => project.id !== projectId))
      setDeleteTarget(null)
      await loadProjects()
    } catch {
      showToast(strings.beranda.toast.hapusGagal, 'galat')
    } finally {
      setBusy(false)
    }
  }

  const handleImportClick = () => {
    if (!busy) {
      importRef.current?.click()
    }
  }

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (file === undefined) {
      return
    }

    setBusy(true)

    try {
      const projectId = await importProjectZip(file)
      showToast(strings.beranda.toast.imporSukses, 'sukses')
      navigate(`/p/${projectId}`)
    } catch (error) {
      showToast(importErrorMessage(error), 'galat')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveZip = async (project: Project) => {
    setBusy(true)

    try {
      const blob = await buildProjectZip(project.id)
      const name =
        project.name.trim() === '' ? strings.beranda.tanpaNama : project.name
      downloadBlob(blob, `${slugifyName(name)}.zip`)
      showToast(strings.beranda.toast.simpanZipSukses, 'sukses')
    } catch {
      showToast(strings.beranda.toast.simpanZipGagal, 'galat')
    } finally {
      setBusy(false)
    }
  }

  const handleSeed = async () => {
    if (!import.meta.env.DEV) {
      return
    }

    setBusy(true)

    try {
      const { seedTestProject } = await import('@/dev/seedTestData')
      const project = await seedTestProject()
      navigate(`/p/${project.id}`)
    } catch {
      showToast(strings.dev.dataUjiGagal, 'galat')
    } finally {
      setBusy(false)
    }
  }

  const openCreateDialog = () => setNameDialog({ mode: 'buat' })
  const closeNameDialog = () => {
    if (!busy) {
      setNameDialog(null)
    }
  }
  const closeDeleteDialog = () => {
    if (!busy) {
      setDeleteTarget(null)
    }
  }

  return (
    <div className="min-h-full bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <a href="#/" className="flex items-center gap-2.5 rounded-[10px]">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-on-primary">
              <Layers size={18} aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-bold leading-tight">{strings.app.name}</span>
              <span className="block text-xs text-text-muted">{strings.app.tagline}</span>
            </span>
          </a>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeToggle />
            {import.meta.env.DEV ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSeed()}
                className={secondaryButtonClass}
              >
                <FlaskConical size={16} aria-hidden="true" />
                {strings.dev.dataUji}
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleImportClick}
              disabled={busy}
              aria-label={strings.beranda.imporZip}
              title={strings.beranda.imporZip}
              className={secondaryButtonClass}
            >
              <FileArchive size={16} aria-hidden="true" />
              {strings.beranda.impor}
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".zip,application/zip"
              onChange={(event) => void handleImportFile(event)}
              className="sr-only"
            />
            <button type="button" onClick={openCreateDialog} className={primaryButtonClass}>
              <Plus size={16} aria-hidden="true" />
              {strings.beranda.proyekBaru}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-6 pb-16 pt-8">
        <div className="mb-6">
          <h1 className="text-[28px] font-medium leading-tight">{strings.beranda.judul}</h1>
          <p className="mt-1 text-sm text-text-muted">{strings.beranda.deskripsi}</p>
        </div>

        {status === 'memuat' ? (
          <div role="status">
            <span className="sr-only">{strings.beranda.memuat}</span>
            <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="animate-pulse overflow-hidden rounded-[16px] border border-border bg-surface"
                >
                  <div className="h-32 border-b border-border bg-surface-2" />
                  <div className="space-y-2 p-4">
                    <div className="h-4 w-2/3 rounded bg-surface-2" />
                    <div className="h-3 w-1/2 rounded bg-surface-2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {status === 'galat' ? (
          <section className="rounded-[16px] border border-border bg-surface p-8 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
              <AlertTriangle size={22} aria-hidden="true" className="text-accent" />
            </span>
            <h2 className="mt-3 text-base font-medium">{strings.beranda.galatMuat.judul}</h2>
            <p className="mt-1 text-sm text-text-muted">{strings.beranda.galatMuat.deskripsi}</p>
            <button
              type="button"
              onClick={() => void loadProjects('awal')}
              className={`${secondaryButtonClass} mt-5`}
            >
              <RefreshCw size={16} aria-hidden="true" />
              {strings.beranda.galatMuat.aksi}
            </button>
          </section>
        ) : null}

        {status === 'siap' && projects.length === 0 ? (
          <section className="rounded-[16px] border border-dashed border-border bg-surface p-10 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-surface-2">
              <Layers size={28} aria-hidden="true" className="text-primary" />
            </span>
            <h2 className="mt-4 text-base font-medium">{strings.beranda.kosong.judul}</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-text-muted">
              {strings.beranda.kosong.deskripsi}
            </p>
            <button
              type="button"
              onClick={openCreateDialog}
              className={`${primaryButtonClass} mt-5`}
            >
              <Plus size={16} aria-hidden="true" />
              {strings.beranda.kosong.aksi}
            </button>
          </section>
        ) : null}

        {status === 'siap' && projects.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onRename={(item) => setNameDialog({ mode: 'ganti', project: item })}
                onDuplicate={(item) => void handleDuplicate(item)}
                onSaveZip={(item) => void handleSaveZip(item)}
                onDelete={(item) => setDeleteTarget(item)}
              />
            ))}
          </div>
        ) : null}
      </main>

      <ProjectNameDialog
        open={nameDialog !== null}
        mode={nameDialog?.mode ?? 'buat'}
        initialName={nameDialog?.mode === 'ganti' ? nameDialog.project.name : ''}
        busy={busy}
        onClose={closeNameDialog}
        onSubmit={handleNameSubmit}
      />

      <DeleteProjectDialog
        project={deleteTarget}
        busy={busy}
        onCancel={closeDeleteDialog}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
