import { ArrowLeft, Layers } from 'lucide-react'

import { ThemeToggle } from '@/app/ThemeToggle'
import { strings } from '@/lib/strings'

type EditorPageProps = {
  projectId: string
}

export function EditorPage({ projectId }: EditorPageProps) {
  return (
    <div className="flex h-full flex-col bg-bg text-text">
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
        <ThemeToggle />
      </header>

      <main className="canvas-dots flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md rounded-[16px] border border-border bg-surface p-6 text-center shadow-sm">
          <h1 className="text-xl font-medium">{strings.editor.judul}</h1>
          <p className="mt-2 text-sm text-text-muted">{strings.editor.deskripsi}</p>
          <p className="mt-1 text-sm text-text-muted">{strings.editor.catatan}</p>
        </div>
      </main>
    </div>
  )
}
