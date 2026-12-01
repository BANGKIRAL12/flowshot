import { ArrowRight, Layers } from 'lucide-react'

import { ThemeToggle } from '@/app/ThemeToggle'
import { strings } from '@/lib/strings'

export function HomePage() {
  return (
    <div className="min-h-full bg-bg text-text">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-on-primary">
            <Layers size={18} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-bold leading-tight">{strings.app.name}</p>
            <p className="text-xs text-text-muted">{strings.app.tagline}</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <main className="mx-auto w-full max-w-5xl px-6 pb-16 pt-8">
        <section className="rounded-[16px] border border-border bg-surface p-8 shadow-sm">
          <p className="mb-2 font-mono text-xs uppercase tracking-wide text-text-muted">
            Placeholder
          </p>
          <h1 className="text-xl font-medium">{strings.beranda.judul}</h1>
          <p className="mt-2 text-sm text-text-muted">{strings.beranda.deskripsi}</p>
          <p className="mt-1 text-sm text-text-muted">{strings.beranda.catatan}</p>
          <a
            href="#/p/abc"
            className="mt-6 inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-opacity hover:opacity-90"
          >
            {strings.beranda.bukaContoh}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </section>
      </main>
    </div>
  )
}
