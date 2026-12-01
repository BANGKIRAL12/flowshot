import { ArrowLeft } from 'lucide-react'

import { strings } from '@/lib/strings'

import { ThemeToggle } from './ThemeToggle'

export function NotFoundPage() {
  return (
    <div className="flex min-h-full flex-col bg-bg text-text">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-5">
        <p className="text-sm font-bold">{strings.app.name}</p>
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-6 pb-16">
        <div className="w-full max-w-md rounded-[16px] border border-border bg-surface p-8 text-center shadow-sm">
          <h1 className="text-xl font-medium">{strings.tidakDitemukan.judul}</h1>
          <p className="mt-2 text-sm text-text-muted">{strings.tidakDitemukan.deskripsi}</p>
          <a
            href="#/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {strings.tidakDitemukan.aksi}
          </a>
        </div>
      </main>
    </div>
  )
}
