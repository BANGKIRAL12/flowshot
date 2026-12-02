import { X } from 'lucide-react'
import { useState, type ChangeEvent, type KeyboardEvent } from 'react'

import { strings } from '@/lib/strings'
import { MAX_TAG_LENGTH, MAX_TAGS } from './constants'

type TagListProps = {
  tags: string[]
  className?: string
}

export function TagList({ tags, className }: TagListProps) {
  if (tags.length === 0) {
    return null
  }

  return (
    <ul className={['flex flex-wrap gap-1', className ?? ''].join(' ')}>
      {tags.map((tag) => (
        <li
          key={tag}
          className="max-w-full truncate rounded-[4px] bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] leading-tight text-text-muted"
        >
          {tag}
        </li>
      ))}
    </ul>
  )
}

type TagInputProps = {
  tags: string[]
  onChange: (tags: string[]) => void
}

function sanitizeTag(value: string): string {
  return value.trim().slice(0, MAX_TAG_LENGTH)
}

function hasTag(tags: string[], candidate: string): boolean {
  const normalized = candidate.toLowerCase()
  return tags.some((tag) => tag.toLowerCase() === normalized)
}

function appendTag(tags: string[], raw: string): string[] {
  const value = sanitizeTag(raw)

  if (value === '' || tags.length >= MAX_TAGS || hasTag(tags, value)) {
    return tags
  }

  return [...tags, value]
}

export function TagInput({ tags, onChange }: TagInputProps) {
  const [draft, setDraft] = useState('')
  const full = tags.length >= MAX_TAGS

  const commit = (raw: string) => {
    const next = appendTag(tags, raw)

    if (next !== tags) {
      onChange(next)
    }

    setDraft('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      commit(draft)
      return
    }

    if (event.key === 'Backspace' && draft === '' && tags.length > 0) {
      event.preventDefault()
      onChange(tags.slice(0, -1))
    }
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value

    if (!value.includes(',')) {
      setDraft(value)
      return
    }

    const parts = value.split(',')
    const remainder = parts.pop() ?? ''
    let next = tags

    for (const part of parts) {
      next = appendTag(next, part)
    }

    if (next !== tags) {
      onChange(next)
    }

    setDraft(remainder.slice(0, MAX_TAG_LENGTH))
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{strings.tag.label}</span>
      <div className="flex flex-wrap items-center gap-1 rounded-[10px] border border-border bg-bg p-1.5 transition-colors focus-within:border-primary">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex max-w-full items-center gap-1 rounded-[6px] bg-surface-2 py-0.5 pl-1.5 pr-0.5 font-mono text-[11px] text-text"
          >
            <span className="max-w-[140px] truncate">{tag}</span>
            <button
              type="button"
              aria-label={strings.tag.hapus(tag)}
              title={strings.tag.hapus(tag)}
              onClick={() => onChange(tags.filter((current) => current !== tag))}
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-text-muted transition-colors hover:bg-border hover:text-text"
            >
              <X size={11} aria-hidden="true" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          maxLength={MAX_TAG_LENGTH}
          disabled={full}
          aria-label={strings.tag.label}
          placeholder={full ? '' : strings.tag.placeholder}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim() !== '') {
              commit(draft)
            }
          }}
          className="min-w-[80px] flex-1 bg-transparent px-1 py-0.5 text-sm text-text outline-none placeholder:text-text-muted disabled:cursor-not-allowed"
        />
      </div>
      <span className="text-[11px] text-text-muted">
        {full ? strings.tag.batas(tags.length) : strings.tag.petunjuk}
      </span>
    </div>
  )
}
