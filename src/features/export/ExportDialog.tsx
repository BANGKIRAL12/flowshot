import {
  AlertTriangle,
  CheckCircle2,
  Download,
  LoaderCircle,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Dialog } from '@/app/Dialog'
import { useToast } from '@/app/Toast'
import { getProject } from '@/db/repo'
import { formatBytes } from '@/lib/format'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { ExportQuality } from './compress'
import {
  estimateExportSize,
  type ExportEstimate,
  type ExportOptions,
  type ExportProgress,
} from './estimate'
import { buildHtmlExport } from './html'

type ExportDialogProps = {
  open: boolean
  onClose: () => void
}

type ScopeKind = 'semua' | 'folder' | 'terpilih'
type FormatKind = 'html' | 'markdown'

function slugify(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug === '' ? 'flowshot' : slug
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

const secondaryButtonClass =
  'rounded-[10px] border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text'
const primaryButtonClass =
  'inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40'

export function ExportDialog({ open, onClose }: ExportDialogProps) {
  const projectId = useProjectStore((state) => state.projectId)
  const nodes = useProjectStore((state) => state.nodes)
  const { showToast } = useToast()

  const [format, setFormat] = useState<FormatKind>('html')
  const [scopeKind, setScopeKind] = useState<ScopeKind>('semua')
  const [folderId, setFolderId] = useState('')
  const [quality, setQuality] = useState<ExportQuality>('sedang')
  const [includeVideos, setIncludeVideos] = useState(false)
  const [estimate, setEstimate] = useState<ExportEstimate | null>(null)
  const [estimating, setEstimating] = useState(false)
  const [progress, setProgress] = useState<ExportProgress | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const estimateToken = useRef(0)

  const folders = useMemo(
    () => nodes.filter((node) => node.type === 'folder'),
    [nodes],
  )
  const selectedIds = useMemo(
    () =>
      nodes
        .filter((node) => node.type !== 'folder' && node.selected)
        .map((node) => node.id),
    [nodes],
  )

  useEffect(() => {
    if (!open) {
      return
    }

    if (
      scopeKind === 'folder' &&
      !folders.some((folder) => folder.id === folderId)
    ) {
      setFolderId(folders[0]?.id ?? '')
    }
  }, [open, scopeKind, folderId, folders])

  useEffect(() => {
    if (open && scopeKind === 'terpilih' && selectedIds.length === 0) {
      setScopeKind('semua')
    }
  }, [open, scopeKind, selectedIds.length])

  const options = useMemo<ExportOptions>(() => {
    const scope =
      scopeKind === 'semua'
        ? { kind: 'semua' as const }
        : scopeKind === 'folder'
          ? { kind: 'folder' as const, folderId }
          : { kind: 'terpilih' as const, nodeIds: selectedIds }

    return { scope, quality, includeVideos }
  }, [scopeKind, folderId, quality, includeVideos, selectedIds])

  useEffect(() => {
    if (!open || projectId === null) {
      return
    }

    const token = estimateToken.current + 1
    estimateToken.current = token
    setEstimating(true)

    void estimateExportSize(projectId, options)
      .then((result) => {
        if (estimateToken.current !== token) {
          return
        }

        setEstimate(result)
        setEstimating(false)
      })
      .catch(() => {
        if (estimateToken.current !== token) {
          return
        }

        setEstimate(null)
        setEstimating(false)
      })

    return () => {
      if (estimateToken.current === token) {
        estimateToken.current += 1
      }
    }
  }, [open, projectId, options])

  useEffect(() => {
    if (estimate?.level !== 'danger') {
      setConfirming(false)
    }
  }, [estimate])

  const runExport = async () => {
    if (projectId === null || busy) {
      return
    }

    setConfirming(false)
    setBusy(true)
    setProgress(null)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const [blob, project] = await Promise.all([
        buildHtmlExport(projectId, options, setProgress, controller.signal),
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
    } catch (error) {
      if (isAbortError(error)) {
        showToast(strings.ekspor.dibatalkan, 'info')
      } else {
        showToast(strings.ekspor.gagal, 'galat')
      }
    } finally {
      abortRef.current = null
      setBusy(false)
      setProgress(null)
    }
  }

  const handleDialogClose = () => {
    if (busy) {
      abortRef.current?.abort()
      return
    }

    onClose()
  }

  const handleExportClick = () => {
    if (estimate?.level === 'danger') {
      setConfirming(true)
      return
    }

    void runExport()
  }

  const canExport =
    projectId !== null &&
    !busy &&
    !estimating &&
    (scopeKind !== 'folder' || folderId !== '') &&
    (scopeKind !== 'terpilih' || selectedIds.length > 0)

  const progressPercent =
    progress === null || progress.total === 0
      ? 0
      : Math.round((progress.done / progress.total) * 100)

  const estimateColor =
    estimate?.level === 'danger'
      ? 'text-accent'
      : estimate?.level === 'warn'
        ? 'text-primary'
        : 'text-secondary'

  const EstimateIcon =
    estimate?.level === 'danger' || estimate?.level === 'warn'
      ? AlertTriangle
      : CheckCircle2

  return (
    <Dialog
      open={open}
      title={strings.ekspor.judul}
      onClose={handleDialogClose}
      footer={
        busy ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className={secondaryButtonClass}
          >
            {strings.ekspor.batalkanEkspor}
          </button>
        ) : confirming ? (
          <>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={secondaryButtonClass}
            >
              {strings.ekspor.kembali}
            </button>
            <button
              type="button"
              onClick={() => void runExport()}
              className={primaryButtonClass}
            >
              <Download size={14} aria-hidden="true" />
              {strings.ekspor.konfirmasiAksi}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              className={secondaryButtonClass}
            >
              {strings.common.batal}
            </button>
            <button
              type="button"
              onClick={handleExportClick}
              disabled={!canExport}
              className={primaryButtonClass}
            >
              {estimating ? (
                <LoaderCircle size={14} aria-hidden="true" className="animate-spin" />
              ) : (
                <Download size={14} aria-hidden="true" />
              )}
              {strings.ekspor.tombol}
            </button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <fieldset disabled={busy} className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-medium text-text-muted">
            {strings.ekspor.format}
          </legend>
          <label className="flex items-center gap-2 text-sm text-text">
            <input
              type="radio"
              name="export-format"
              checked={format === 'html'}
              onChange={() => setFormat('html')}
              disabled={busy}
            />
            <span>{strings.ekspor.formatHtml}</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-text-muted opacity-60">
            <input
              type="radio"
              name="export-format"
              checked={format === 'markdown'}
              onChange={() => setFormat('markdown')}
              disabled
            />
            <span>{strings.ekspor.formatMarkdown}</span>
            <span className="text-xs">({strings.ekspor.formatMarkdownSegera})</span>
          </label>
        </fieldset>

        <fieldset disabled={busy} className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-medium text-text-muted">
            {strings.ekspor.cakupan}
          </legend>
          <label className="flex items-center gap-2 text-sm text-text">
            <input
              type="radio"
              name="export-scope"
              checked={scopeKind === 'semua'}
              onChange={() => setScopeKind('semua')}
              disabled={busy}
            />
            <span>{strings.ekspor.cakupanSemua}</span>
          </label>
          <label
            className={[
              'flex items-center gap-2 text-sm',
              folders.length === 0 ? 'text-text-muted opacity-60' : 'text-text',
            ].join(' ')}
          >
            <input
              type="radio"
              name="export-scope"
              checked={scopeKind === 'folder'}
              onChange={() => setScopeKind('folder')}
              disabled={busy || folders.length === 0}
            />
            <span>{strings.ekspor.cakupanFolder}</span>
          </label>
          {scopeKind === 'folder' ? (
            <select
              value={folderId}
              onChange={(event) => setFolderId(event.target.value)}
              disabled={busy || folders.length === 0}
              aria-label={strings.ekspor.pilihFolder}
              className="ml-6 rounded-[10px] border border-border bg-surface-2 px-2.5 py-1.5 text-sm text-text disabled:opacity-60"
            >
              {folders.length === 0 ? (
                <option value="">{strings.ekspor.tidakAdaFolder}</option>
              ) : (
                folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.data.code} ·{' '}
                    {folder.data.title.trim() === ''
                      ? strings.panelFolder.tanpaJudul
                      : folder.data.title}
                  </option>
                ))
              )}
            </select>
          ) : null}
          <label
            className={[
              'flex items-center gap-2 text-sm',
              selectedIds.length === 0
                ? 'text-text-muted opacity-60'
                : 'text-text',
            ].join(' ')}
          >
            <input
              type="radio"
              name="export-scope"
              checked={scopeKind === 'terpilih'}
              onChange={() => setScopeKind('terpilih')}
              disabled={busy || selectedIds.length === 0}
            />
            <span>{strings.ekspor.cakupanTerpilih}</span>
            <span className="text-xs text-text-muted">
              (
              {selectedIds.length === 0
                ? strings.ekspor.tidakAdaTerpilih
                : strings.ekspor.terpilihCount(selectedIds.length)}
              )
            </span>
          </label>
        </fieldset>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-text-muted">
            {strings.ekspor.kualitas}
          </span>
          <select
            value={quality}
            onChange={(event) =>
              setQuality(event.target.value as ExportQuality)
            }
            disabled={busy}
            className="rounded-[10px] border border-border bg-surface-2 px-3 py-2 text-sm text-text disabled:opacity-60"
          >
            <option value="rendah">{strings.ekspor.kualitasRendah}</option>
            <option value="sedang">{strings.ekspor.kualitasSedang}</option>
            <option value="tinggi">{strings.ekspor.kualitasTinggi}</option>
          </select>
        </label>

        <label className="flex items-start gap-2 text-sm text-text">
          <input
            type="checkbox"
            checked={includeVideos}
            onChange={(event) => setIncludeVideos(event.target.checked)}
            disabled={busy}
            className="mt-0.5"
          />
          <span>
            <span className="block font-medium">{strings.ekspor.sertakanVideo}</span>
            <span className="block text-xs text-text-muted">
              {strings.ekspor.sertakanVideoPetunjuk}
            </span>
          </span>
        </label>

        <div className="rounded-[12px] border border-border bg-surface-2 px-3 py-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-text-muted">
              {strings.ekspor.estimasi}
            </span>
            <span
              className={[
                'inline-flex items-center gap-1.5 text-sm font-medium',
                estimating ? 'text-text-muted' : estimateColor,
              ].join(' ')}
            >
              {estimating ? (
                <LoaderCircle size={14} aria-hidden="true" className="animate-spin" />
              ) : estimate === null ? null : (
                <EstimateIcon size={14} aria-hidden="true" />
              )}
              {estimating
                ? strings.ekspor.estimasiMenghitung
                : estimate === null
                  ? '—'
                  : formatBytes(estimate.bytes)}
            </span>
          </div>
          {estimate !== null ? (
            <p className="mt-1 text-xs text-text-muted">
              {strings.ekspor.estimasiKeterangan(estimate.assetCount)}
            </p>
          ) : null}
          {estimate?.level === 'warn' ? (
            <p className="mt-1 text-xs text-primary">
              {strings.ekspor.estimasiWarn}
            </p>
          ) : null}
          {estimate?.level === 'danger' ? (
            <p className="mt-1 text-xs text-accent">
              {strings.ekspor.estimasiDanger}
            </p>
          ) : null}
        </div>

        {busy ? (
          <div className="rounded-[12px] border border-border bg-surface-2 px-3 py-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-text">
                {strings.ekspor.memproses}
              </span>
              <span className="text-text-muted">
                {progress === null
                  ? strings.ekspor.menyiapkan
                  : strings.ekspor.progres(progress.done, progress.total)}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            {progress?.assetName ? (
              <p className="mt-1 truncate text-xs text-text-muted">
                {progress.assetName}
              </p>
            ) : null}
          </div>
        ) : null}

        {confirming ? (
          <div className="rounded-[12px] border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent">
            <p className="font-medium">{strings.ekspor.konfirmasiJudul}</p>
            <p className="mt-1">{strings.ekspor.konfirmasiPesan}</p>
          </div>
        ) : null}
      </div>
    </Dialog>
  )
}
