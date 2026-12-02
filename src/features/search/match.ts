import type { AppNode } from '@/types/model'

export type SearchField = 'kode' | 'judul' | 'deskripsi' | 'tag' | 'label'

type IndexedField = {
  field: SearchField
  text: string
  normalized: string
}

export type SearchEntry = {
  node: AppNode
  fields: IndexedField[]
}

export type SearchResult = {
  node: AppNode
  field: SearchField
  snippet: string
}

const FIELD_PRIORITY: Record<SearchField, number> = {
  kode: 0,
  judul: 1,
  tag: 2,
  label: 3,
  deskripsi: 4,
}

const SNIPPET_MAX_LENGTH = 140

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function truncate(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, ' ')

  return trimmed.length > SNIPPET_MAX_LENGTH
    ? `${trimmed.slice(0, SNIPPET_MAX_LENGTH - 1)}…`
    : trimmed
}

function makeSnippet(node: AppNode, field: SearchField, text: string): string {
  if (field === 'deskripsi') {
    return truncate(text)
  }

  if (field === 'label') {
    return truncate(`Langkah: ${text}`)
  }

  if (field === 'tag') {
    return truncate(`#${text}`)
  }

  const stepLabels =
    node.type === 'flow'
      ? node.data.steps
          .map((step) => step.label)
          .filter((label) => label !== '')
          .join(' · ')
      : ''

  const fallback = [
    node.data.title,
    node.data.description,
    node.data.tags.join(' · '),
    stepLabels,
  ].find((value) => value.trim() !== '')

  return truncate(fallback ?? node.data.code)
}

export function buildSearchIndex(nodes: AppNode[]): SearchEntry[] {
  return nodes
    .filter((node) => node.type !== 'folder')
    .map((node) => {
      const fields: IndexedField[] = [
        { field: 'kode', text: node.data.code, normalized: normalizeSearch(node.data.code) },
        { field: 'judul', text: node.data.title, normalized: normalizeSearch(node.data.title) },
        {
          field: 'deskripsi',
          text: node.data.description,
          normalized: normalizeSearch(node.data.description),
        },
        ...node.data.tags.map<IndexedField>((tag) => ({
          field: 'tag',
          text: tag,
          normalized: normalizeSearch(tag),
        })),
      ]

      if (node.type === 'flow') {
        for (const step of node.data.steps) {
          if (step.label.trim() !== '') {
            fields.push({
              field: 'label',
              text: step.label,
              normalized: normalizeSearch(step.label),
            })
          }
        }
      }

      return { node, fields }
    })
}

type RankedResult = {
  result: SearchResult
  rank: number
  x: number
  y: number
}

export function searchNodes(
  index: SearchEntry[],
  query: string,
  limit = 20,
): SearchResult[] {
  const needle = normalizeSearch(query.trim())

  if (needle === '') {
    return []
  }

  const ranked: RankedResult[] = []

  for (const entry of index) {
    let bestField: SearchField | null = null
    let bestText = ''
    let bestRank = Number.POSITIVE_INFINITY

    for (const field of entry.fields) {
      const at = field.normalized.indexOf(needle)

      if (at === -1) {
        continue
      }

      const rank = FIELD_PRIORITY[field.field] * 100000 + at

      if (rank < bestRank) {
        bestRank = rank
        bestField = field.field
        bestText = field.text
      }
    }

    if (bestField === null) {
      continue
    }

    ranked.push({
      result: {
        node: entry.node,
        field: bestField,
        snippet: makeSnippet(entry.node, bestField, bestText),
      },
      rank: bestRank,
      x: entry.node.position.x,
      y: entry.node.position.y,
    })
  }

  ranked.sort((a, b) => a.rank - b.rank || a.x - b.x || a.y - b.y)

  return ranked.slice(0, limit).map((entry) => entry.result)
}
