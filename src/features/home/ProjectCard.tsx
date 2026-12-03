import { Copy, Download, Layers, MoreVertical, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { formatDateTime } from '@/lib/format'
import { strings } from '@/lib/strings'
import type { Project } from '@/types/model'

import { dangerMenuItemClass, menuItemClass } from './ui'

type ProjectCardProps = {
  project: Project
  onRename: (project: Project) => void
  onDuplicate: (project: Project) => void
  onSaveZip: (project: Project) => void
  onDelete: (project: Project) => void
}

export function ProjectCard({
  project,
  onRename,
  onDuplicate,
  onSaveZip,
  onDelete,
}: ProjectCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) {
        return
      }

      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const displayName = project.name.trim().length > 0 ? project.name : strings.beranda.tanpaNama

  return (
    <article className="group relative rounded-[16px] border border-border bg-surface shadow-sm transition-shadow hover:shadow-md">
      <a
        href={`#/p/${encodeURIComponent(project.id)}`}
        aria-label={`${strings.beranda.buka}: ${displayName}`}
        className="block overflow-hidden rounded-[16px]"
      >
        <div className="flex h-32 items-center justify-center border-b border-border bg-surface-2">
          <Layers
            size={34}
            aria-hidden="true"
            className="text-text-muted transition-colors group-hover:text-primary"
          />
        </div>
        <div className="p-4 pr-12">
          <h3 title={displayName} className="truncate text-base font-medium text-text">
            {displayName}
          </h3>
          <p className="mt-1 text-xs text-text-muted">
            {strings.beranda.diubah} {formatDateTime(project.updatedAt)}
          </p>
        </div>
      </a>

      <div ref={menuRef} className="absolute right-2 top-2">
        <button
          type="button"
          aria-label={`${strings.beranda.menu}: ${displayName}`}
          title={`${strings.beranda.menu}: ${displayName}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="rounded-[8px] border border-border bg-surface p-1.5 text-text-muted shadow-sm transition-colors hover:text-text"
        >
          <MoreVertical size={16} aria-hidden="true" />
        </button>

        {menuOpen ? (
          <div
            role="menu"
            aria-label={`${strings.beranda.menu}: ${displayName}`}
            className="absolute right-0 top-full z-10 mt-1 w-44 rounded-[10px] border border-border bg-surface p-1 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                onRename(project)
              }}
              className={menuItemClass}
            >
              <Pencil size={14} aria-hidden="true" />
              {strings.beranda.gantiNama}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                onDuplicate(project)
              }}
              className={menuItemClass}
            >
              <Copy size={14} aria-hidden="true" />
              {strings.beranda.duplikat}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                onSaveZip(project)
              }}
              className={menuItemClass}
            >
              <Download size={14} aria-hidden="true" />
              {strings.beranda.simpanZip}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                onDelete(project)
              }}
              className={dangerMenuItemClass}
            >
              <Trash2 size={14} aria-hidden="true" />
              {strings.beranda.hapus}
            </button>
          </div>
        ) : null}
      </div>
    </article>
  )
}
