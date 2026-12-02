import { Download, LoaderCircle } from 'lucide-react'
import { useState } from 'react'

import { Dialog } from '@/app/Dialog'
import { useToast } from '@/app/Toast'
import { getProject } from '@/db/repo'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import { buildHtmlExport } from './html'

type ExportDialogProps = {
  open: boolean
  onClose: () => void
}

function slugify(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug === '' ? 'flowshot' : slug
}

export function ExportDialog({ open, onClose }: ExportDialogProps) {
  const projectId = useProjectStore((state) => state.projectId)
  const { showToast } = useToast()
  const [busy, setBusy] = useState(false)

  const handleExport = async () => {
    if (projectId === null || busy) {
      return
    }

    setBusy(true)

    try {
      const [blob, project] = await Promise.all([
        buildHtmlExport(projectId),
        getProject(projectId),
      ])
      const name =
        project === undefined || project.name.trim() === ''
          ? strings.ekspor.tanpaNama
          : project.name
      const url = URL.createObjectURL(blob)

      try {
        const link = document.createElement('a')
        link.href = url
        link.download = `${slugify(name)}.html`
        document.body.appendChild(link)
        link.click()
        link.remove()
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }

      showToast(strings.ekspor.sukses, 'sukses')
      onClose()
    } catch {
      showToast(strings.ekspor.gagal, 'galat')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      title={strings.ekspor.judul}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[10px] border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text"
          >
            {strings.common.batal}
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={busy || projectId === null}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? (
              <LoaderCircle size={14} aria-hidden="true" className="animate-spin" />
            ) : (
              <Download size={14} aria-hidden="true" />
            )}
            {busy ? strings.ekspor.memproses : strings.ekspor.tombol}
          </button>
        </>
      }
    >
      <dl className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-xs font-medium text-text-muted">
            {strings.ekspor.format}
          </dt>
          <dd className="text-sm text-text">{strings.ekspor.formatHtml}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-xs font-medium text-text-muted">
            {strings.ekspor.cakupan}
          </dt>
          <dd className="text-sm text-text">{strings.ekspor.cakupanSemua}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-xs font-medium text-text-muted">
            {strings.ekspor.kualitas}
          </dt>
          <dd className="text-sm text-text">{strings.ekspor.kualitasSedang}</dd>
        </div>
      </dl>
    </Dialog>
  )
}
