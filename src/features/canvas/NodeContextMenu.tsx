import { ChevronLeft, Copy, FolderInput, FolderMinus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { FolderNode } from '@/types/model'

type NodeContextMenuProps = {
  x: number
  y: number
  nodeIds: string[]
  onClose: () => void
}

const itemClass =
  'flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-xs text-text transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent'

function MenuItem({
  icon,
  label,
  onClick,
  disabled = false,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={itemClass}
    >
      <span className="shrink-0 text-text-muted">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  )
}

export function NodeContextMenu({ x, y, nodeIds, onClose }: NodeContextMenuProps) {
  const nodes = useProjectStore((state) => state.nodes)
  const duplicateNodes = useProjectStore((state) => state.duplicateNodes)
  const deleteNodes = useProjectStore((state) => state.deleteNodes)
  const moveNodesToFolder = useProjectStore((state) => state.moveNodesToFolder)
  const menuRef = useRef<HTMLDivElement>(null)
  const [showFolders, setShowFolders] = useState(false)

  const folders = nodes
    .filter((node): node is FolderNode => node.type === 'folder')
    .slice()
    .sort(
      (a, b) =>
        a.position.x - b.position.x ||
        a.position.y - b.position.y ||
        a.data.code.localeCompare(b.data.code),
    )

  const inFolder = nodes.some(
    (node) => nodeIds.includes(node.id) && node.parentId !== undefined,
  )
  const hasFolders = folders.length > 0
  const left = Math.max(8, Math.min(x, window.innerWidth - 240))
  const top = Math.max(8, Math.min(y, window.innerHeight - 220))

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const menu = menuRef.current

      if (menu !== null && event.target instanceof Node && menu.contains(event.target)) {
        return
      }

      onClose()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    const handleDismiss = () => onClose()

    window.addEventListener('pointerdown', handlePointerDown, true)
    window.addEventListener('keydown', handleKeyDown, true)
    window.addEventListener('resize', handleDismiss)
    window.addEventListener('scroll', handleDismiss, true)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true)
      window.removeEventListener('keydown', handleKeyDown, true)
      window.removeEventListener('resize', handleDismiss)
      window.removeEventListener('scroll', handleDismiss, true)
    }
  }, [onClose])

  const run = (action: () => void) => {
    action()
    onClose()
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={strings.menuBlok.judul}
      style={{ left, top }}
      className="fixed z-[60] w-[224px] rounded-[12px] border border-border bg-surface p-1 shadow-lg"
    >
      {showFolders ? (
        <>
          <button
            type="button"
            onClick={() => setShowFolders(false)}
            className={[itemClass, 'font-medium'].join(' ')}
          >
            <ChevronLeft size={14} aria-hidden="true" />
            {strings.menuBlok.kembali}
          </button>
          <div className="my-1 h-px bg-border" role="separator" />
          {hasFolders ? (
            <div className="max-h-[180px] overflow-y-auto">
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  role="menuitem"
                  onClick={() => run(() => moveNodesToFolder(nodeIds, folder.id))}
                  className={itemClass}
                >
                  <span className="shrink-0 font-mono text-[10px] text-text-muted">
                    {folder.data.code}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {folder.data.title.trim() === ''
                      ? strings.panelFolder.tanpaJudul
                      : folder.data.title}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="px-2.5 py-2 text-xs text-text-muted">
              {strings.menuBlok.tanpaFolder}
            </p>
          )}
        </>
      ) : (
        <>
          <MenuItem
            icon={<Copy size={14} aria-hidden="true" />}
            label={strings.menuBlok.duplikat}
            onClick={() => run(() => duplicateNodes(nodeIds))}
          />
          <MenuItem
            icon={<Trash2 size={14} aria-hidden="true" />}
            label={strings.menuBlok.hapus}
            onClick={() => run(() => deleteNodes(nodeIds))}
          />
          <div className="my-1 h-px bg-border" role="separator" />
          <MenuItem
            icon={<FolderInput size={14} aria-hidden="true" />}
            label={strings.menuBlok.masukkanFolder}
            disabled={!hasFolders}
            onClick={() => setShowFolders(true)}
          />
          <MenuItem
            icon={<FolderMinus size={14} aria-hidden="true" />}
            label={strings.menuBlok.keluarkanFolder}
            disabled={!inFolder}
            onClick={() => run(() => moveNodesToFolder(nodeIds, null))}
          />
        </>
      )}
    </div>,
    document.body,
  )
}
