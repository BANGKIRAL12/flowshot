import type { ReactFlowInstance } from '@xyflow/react'
import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'

import { Dialog } from '@/app/Dialog'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { AppEdge, AppNode } from '@/types/model'
import {
  buildSearchIndex,
  searchNodes,
  type SearchField,
  type SearchResult,
} from './match'

const FLY_DURATION_MS = 180

const fieldLabel: Record<SearchField, string> = {
  kode: strings.pencarian.field.kode,
  judul: strings.pencarian.field.judul,
  deskripsi: strings.pencarian.field.deskripsi,
  tag: strings.pencarian.field.tag,
  label: strings.pencarian.field.label,
}

type SearchDialogProps = {
  open: boolean
  onClose: () => void
  instance: ReactFlowInstance<AppNode, AppEdge> | null
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function nodeTitle(node: AppNode): string {
  return node.data.title.trim() === ''
    ? strings.pencarian.tanpaJudul
    : node.data.title
}

export function SearchDialog({ open, onClose, instance }: SearchDialogProps) {
  const nodes = useProjectStore((state) => state.nodes)
  const selectNode = useProjectStore((state) => state.selectNode)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const index = useMemo(() => (open ? buildSearchIndex(nodes) : []), [nodes, open])
  const results = useMemo(() => searchNodes(index, query), [index, query])

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
    }
  }, [open])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  const highlightedIndex =
    results.length === 0 ? -1 : Math.min(activeIndex, results.length - 1)

  const selectResult = (result: SearchResult) => {
    selectNode(result.node.id)

    if (instance !== null) {
      const internal = instance.getInternalNode(result.node.id)

      if (internal !== undefined) {
        const width = internal.measured.width ?? 0
        const height = internal.measured.height ?? 0
        const position = internal.internals.positionAbsolute
        const zoom = Math.max(useProjectStore.getState().viewport.zoom, 1)
        const duration = prefersReducedMotion() ? 0 : FLY_DURATION_MS

        void instance.setCenter(
          position.x + width / 2,
          position.y + height / 2,
          { zoom, duration },
        )
      }
    }

    onClose()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((current) =>
        results.length === 0 ? 0 : Math.min(current + 1, results.length - 1),
      )
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((current) => Math.max(current - 1, 0))
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      const target = results[highlightedIndex]

      if (target !== undefined) {
        selectResult(target)
      }
    }
  }

  const showEmpty = query.trim() !== '' && results.length === 0

  return (
    <Dialog
      open={open}
      title={strings.pencarian.judul}
      onClose={onClose}
      initialFocusRef={inputRef}
      panelClassName="max-w-xl"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 rounded-[12px] border border-border bg-bg px-3 py-2 transition-colors focus-within:border-primary">
          <Search size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            placeholder={strings.pencarian.placeholder}
            aria-label={strings.pencarian.placeholder}
            aria-controls="flowshot-search-results"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full bg-transparent text-base text-text outline-none placeholder:text-text-muted"
          />
        </div>

        {query.trim() === '' ? (
          <p className="px-1 py-2 text-xs text-text-muted">{strings.pencarian.petunjuk}</p>
        ) : showEmpty ? (
          <p role="status" className="px-1 py-2 text-xs text-text-muted">
            {strings.pencarian.kosong}
          </p>
        ) : (
          <ul
            id="flowshot-search-results"
            aria-label={strings.pencarian.wilayah}
            className="flex max-h-[50vh] flex-col gap-0.5 overflow-y-auto"
          >
            {results.map((result, resultIndex) => (
              <li key={result.node.id}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(resultIndex)}
                  onClick={() => selectResult(result)}
                  className={[
                    'flex w-full items-start gap-2 rounded-[10px] px-2.5 py-2 text-left transition-colors',
                    resultIndex === highlightedIndex
                      ? 'bg-surface-2'
                      : 'hover:bg-surface-2',
                  ].join(' ')}
                >
                  <span className="shrink-0 rounded-[4px] bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
                    {result.node.data.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-text">
                        {nodeTitle(result.node)}
                      </span>
                      <span className="shrink-0 rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] text-text-muted">
                        {fieldLabel[result.field]}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-text-muted">
                      {result.snippet}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  )
}
