import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react'
import { useEffect, useRef, useState } from 'react'

import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import type { AppEdge } from '@/types/model'
import { MAX_EDGE_LABEL_LENGTH } from '../constants'

export function FlowEdge({
  id,
  sourceX,
  sourceY,
  sourcePosition,
  targetX,
  targetY,
  targetPosition,
  data,
  selected,
}: EdgeProps<AppEdge>) {
  const updateEdgeLabel = useProjectStore((state) => state.updateEdgeLabel)
  const label = data?.label ?? ''
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(label)
  const inputRef = useRef<HTMLInputElement>(null)
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })
  const markerId = `flowshot-arrow-${id}`

  useEffect(() => {
    if (!editing) {
      return
    }

    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }, 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [editing])

  const startEdit = (event: {
    preventDefault: () => void
    stopPropagation: () => void
  }) => {
    event.preventDefault()
    event.stopPropagation()
    setDraft(label)
    setEditing(true)
  }

  const commit = () => {
    const next = draft.slice(0, MAX_EDGE_LABEL_LENGTH)

    if (next !== label) {
      updateEdgeLabel(id, next)
    }

    setEditing(false)
  }

  const cancel = () => {
    setDraft(label)
    setEditing(false)
  }

  return (
    <>
      <defs>
        <marker
          id={markerId}
          markerWidth="10"
          markerHeight="8"
          refX="9"
          refY="4"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path d="M0,0 L10,4 L0,8 Z" fill="var(--secondary)" />
        </marker>
      </defs>

      <BaseEdge
        path={edgePath}
        markerEnd={`url(#${markerId})`}
        interactionWidth={0}
        style={{
          stroke: 'var(--secondary)',
          strokeWidth: selected ? 3 : 2,
        }}
      />

      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        style={{ cursor: 'pointer' }}
        onDoubleClick={startEdit}
      />

      <EdgeLabelRenderer>
        <div
          className="nodrag nopan absolute"
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
          }}
        >
          {editing ? (
            <input
              ref={inputRef}
              type="text"
              value={draft}
              maxLength={MAX_EDGE_LABEL_LENGTH}
              aria-label={strings.edge.label}
              placeholder={strings.edge.labelPlaceholder}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onDoubleClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commit()
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  cancel()
                }
              }}
              className="w-[148px] rounded-full border border-primary bg-surface px-2.5 py-0.5 text-center font-mono text-[11px] text-text shadow-[0_2px_8px_rgba(120,80,20,.12)] outline-none"
            />
          ) : label !== '' ? (
            <button
              type="button"
              title={strings.edge.editHint}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  startEdit(event)
                }
              }}
              onDoubleClick={startEdit}
              className="block max-w-[220px] truncate rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] text-text shadow-[0_2px_8px_rgba(120,80,20,.12)]"
            >
              {label}
            </button>
          ) : null}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}
