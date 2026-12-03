import JSZip from 'jszip'

import { getAssets, getProject, loadDoc } from '@/db/repo'
import type {
  AppEdge,
  AppNode,
  Asset,
  FlowNode,
  ProjectDoc,
  SingleNode,
} from '@/types/model'
import { compressImage, QUALITY_PRESETS } from './compress'
import {
  DEFAULT_EXPORT_OPTIONS,
  filterDocByScope,
  type ExportOptions,
  type ExportProgress,
} from './estimate'
import { buildExportOrder, type ExportOrder } from './order'

type MarkdownContext = {
  assetMap: Map<string, Asset>
  nodeById: Map<string, AppNode>
  outgoing: Map<string, AppEdge[]>
  incoming: Map<string, AppEdge[]>
  includedBlockIds: Set<string>
  includeVideos: boolean
  projectName: string
  exportedAt: Date
  scope: ExportOptions['scope']
  doc: ProjectDoc
}

type MediaEntry = {
  path: string
  asset: Asset
  kind: 'image' | 'video'
}

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
}

function displayTitle(title: string): string {
  return title.trim() === '' ? '(tanpa judul)' : title
}

function escapeMd(text: string): string {
  return text.replace(/[\\`*_[\]<>#|]/g, (char) => `\\${char}`)
}

function inline(text: string): string {
  return escapeMd(text).replace(/\r?\n+/g, ' ')
}

function mermaidText(text: string): string {
  return inline(text).replace(/"/g, '\\"')
}

function formatTimestamp(ts: number): string {
  const total = Math.max(0, ts)
  const minutes = Math.floor(total / 60)
  const seconds = Math.floor(total % 60)
  const tenths = Math.floor((total * 10) % 10)
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`
}

function sortFrames(frameIds: string[], assetMap: Map<string, Asset>): Asset[] {
  return frameIds
    .map((id) => assetMap.get(id))
    .filter((asset): asset is Asset => asset !== undefined)
    .sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))
}

function extensionForAsset(asset: Asset): string {
  const mime = asset.mime.toLowerCase().split(';')[0].trim()
  const known = EXTENSION_BY_MIME[mime]

  if (known !== undefined) {
    return known
  }

  const extension = asset.name.split('.').pop()?.toLowerCase()

  if (extension !== undefined && /^[a-z0-9]+$/.test(extension)) {
    return extension
  }

  return 'bin'
}

function collectAssetIds(order: ExportOrder): string[] {
  const ids = new Set<string>()

  for (const { node } of order.topological) {
    if (node.type === 'single') {
      if (node.data.assetId !== null) {
        ids.add(node.data.assetId)
      }

      for (const frameId of node.data.frameAssetIds) {
        ids.add(frameId)
      }
    } else {
      for (const step of node.data.steps) {
        ids.add(step.assetId)
      }
    }
  }

  return [...ids]
}

async function loadAssetMap(order: ExportOrder): Promise<Map<string, Asset>> {
  const ids = collectAssetIds(order)

  if (ids.length === 0) {
    return new Map()
  }

  const records = await getAssets(ids)
  const map = new Map<string, Asset>()

  for (const record of records) {
    if (record !== undefined) {
      map.set(record.id, record)
    }
  }

  return map
}

function collectMediaEntries(
  order: ExportOrder,
  assetMap: Map<string, Asset>,
  includeVideos: boolean,
): MediaEntry[] {
  const entries: MediaEntry[] = []

  for (const { node } of order.topological) {
    if (node.type === 'single') {
      const asset =
        node.data.assetId === null
          ? undefined
          : assetMap.get(node.data.assetId)
      const isVideo =
        node.data.mediaKind === 'video' || asset?.kind === 'video'

      if (isVideo) {
        const frames = sortFrames(node.data.frameAssetIds, assetMap)

        frames.forEach((frame, index) => {
          entries.push({
            path: `frames/${node.data.code}.f${index + 1}.jpg`,
            asset: frame,
            kind: 'image',
          })
        })

        if (includeVideos && asset !== undefined) {
          entries.push({
            path: `videos/${node.data.code}.${extensionForAsset(asset)}`,
            asset,
            kind: 'video',
          })
        }
      } else if (asset !== undefined) {
        entries.push({
          path: `images/${node.data.code}.jpg`,
          asset,
          kind: 'image',
        })
      }
    } else {
      for (const step of node.data.steps) {
        const asset = assetMap.get(step.assetId)

        if (asset !== undefined && asset.kind !== 'video') {
          entries.push({
            path: `images/${step.code}.jpg`,
            asset,
            kind: 'image',
          })
        }
      }
    }
  }

  return entries
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted === true) {
    throw new DOMException('Ekspor dibatalkan.', 'AbortError')
  }
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0)
  })
}

async function buildMediaBlobs(
  entries: MediaEntry[],
  preset: { maxSide: number; quality: number },
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
): Promise<Map<string, Blob>> {
  const blobs = new Map<string, Blob>()
  let done = 0

  for (const entry of entries) {
    throwIfAborted(signal)

    let blob: Blob

    if (entry.kind === 'video') {
      blob = entry.asset.blob
    } else {
      const compressed = await compressImage(
        entry.asset.blob,
        preset.maxSide,
        preset.quality,
        signal,
      )
      blob = compressed.blob
    }

    throwIfAborted(signal)
    blobs.set(entry.path, blob)
    done += 1
    onProgress?.({ done, total: entries.length, assetName: entry.asset.name })
    await yieldToUi()
  }

  return blobs
}

function edgeTargetText(edge: AppEdge, context: MarkdownContext): string {
  const target = context.nodeById.get(edge.target)
  const code = target?.data.code ?? '?'
  const title = target === undefined ? '' : displayTitle(target.data.title)
  const label = edge.data.label.trim()
  const suffix = label === '' ? '' : ` [${inline(label)}]`
  return `${inline(code)} ${inline(title)}${suffix}`
}

function edgeSourceText(edge: AppEdge, context: MarkdownContext): string {
  const source = context.nodeById.get(edge.source)
  const code = source?.data.code ?? '?'
  const title = source === undefined ? '' : displayTitle(source.data.title)
  const label = edge.data.label.trim()
  const suffix = label === '' ? '' : ` [${inline(label)}]`
  return `${inline(code)} ${inline(title)}${suffix}`
}

function renderConnections(nodeId: string, context: MarkdownContext): string[] {
  const outgoing = context.outgoing.get(nodeId) ?? []
  const incoming = context.incoming.get(nodeId) ?? []
  const outgoingInside = outgoing.filter((edge) =>
    context.includedBlockIds.has(edge.target),
  )
  const outgoingOutside = outgoing.filter(
    (edge) => !context.includedBlockIds.has(edge.target),
  )
  const incomingInside = incoming.filter((edge) =>
    context.includedBlockIds.has(edge.source),
  )
  const incomingOutside = incoming.filter(
    (edge) => !context.includedBlockIds.has(edge.source),
  )
  const lines: string[] = []
  const keluar =
    outgoingInside.length === 0
      ? '—'
      : outgoingInside
          .map((edge) => `→ ${edgeTargetText(edge, context)}`)
          .join('; ')
  const masuk =
    incomingInside.length === 0
      ? '—'
      : incomingInside
          .map((edge) => `${edgeSourceText(edge, context)} →`)
          .join('; ')

  lines.push(`**Masuk dari:** ${masuk}`)
  lines.push(`**Keluar:** ${keluar}`)

  if (outgoingOutside.length > 0) {
    lines.push(
      `**Rujukan keluar cakupan:** ${outgoingOutside
        .map((edge) => `→ ${edgeTargetText(edge, context)}`)
        .join('; ')}`,
    )
  }

  if (incomingOutside.length > 0) {
    lines.push(
      `**Rujukan masuk dari luar cakupan:** ${incomingOutside
        .map((edge) => `${edgeSourceText(edge, context)} →`)
        .join('; ')}`,
    )
  }

  return lines
}

function renderSingle(node: SingleNode, context: MarkdownContext): string[] {
  const out: string[] = []
  const asset =
    node.data.assetId === null ? undefined : context.assetMap.get(node.data.assetId)
  const isVideo = node.data.mediaKind === 'video' || asset?.kind === 'video'

  if (isVideo) {
    const frames = sortFrames(node.data.frameAssetIds, context.assetMap)

    if (frames.length === 0) {
      out.push('_(tanpa media)_')
    } else {
      frames.forEach((frame, index) => {
        const frameCode = `${node.data.code}.f${index + 1}`
        const caption = `${frameCode} — (${formatTimestamp(frame.ts ?? 0)})`
        out.push(`![${inline(caption)}](frames/${frameCode}.jpg)`)
        out.push(`_${inline(caption)}_`)
      })
    }

    if (asset !== undefined) {
      const duration =
        asset.duration === undefined ? '' : ` (${formatTimestamp(asset.duration)})`
      out.push(`Video: ${inline(asset.name)}${inline(duration)}`)

      if (context.includeVideos) {
        out.push(
          `[Video asli: ${inline(asset.name)}](videos/${node.data.code}.${extensionForAsset(asset)})`,
        )
      } else {
        out.push(
          '_Video asli tidak disertakan; frame kunci selalu disertakan._',
        )
      }
    }
  } else if (asset !== undefined) {
    const figureCode = `${node.data.code}.1`
    const caption = `${figureCode} — ${displayTitle(node.data.title)}`
    out.push(`![${inline(caption)}](images/${node.data.code}.jpg)`)
    out.push(`_${inline(caption)}_`)
  } else {
    out.push('_(tanpa media)_')
  }

  return out
}

function renderFlow(node: FlowNode, context: MarkdownContext): string[] {
  const out: string[] = []

  if (node.data.steps.length === 0) {
    out.push('_(tanpa media)_')
    return out
  }

  node.data.steps.forEach((step, index) => {
    const asset = context.assetMap.get(step.assetId)
    const label = step.label.trim() === '' ? '(tanpa label)' : step.label.trim()

    if (asset === undefined || asset.kind === 'video') {
      out.push(`${index + 1}. ${inline(step.code)} _(tanpa media)_`)
      return
    }

    const caption = `${step.code} — ${label}`
    out.push(`${index + 1}. ![${inline(caption)}](images/${step.code}.jpg)`)
    out.push(`   _${inline(caption)}_`)
  })

  return out
}

function qualityLabel(preset: { maxSide: number; quality: number }): string {
  const quality = preset.quality.toFixed(2).replace('.', ',')
  return `sisi maks ${preset.maxSide} px, JPEG ${quality}`
}

function scopeLabel(
  scope: ExportOptions['scope'],
  doc: ProjectDoc,
  blockIds: Set<string>,
): string {
  if (scope.kind === 'semua') {
    return 'Semua block'
  }

  if (scope.kind === 'folder') {
    const folder = doc.nodes.find(
      (node) => node.type === 'folder' && node.id === scope.folderId,
    )

    if (folder === undefined) {
      return 'Folder'
    }

    return `Folder ${folder.data.code} · ${displayTitle(folder.data.title)}`
  }

  return `Block terpilih (${blockIds.size} block)`
}

function renderFlowData(
  context: MarkdownContext,
  order: ExportOrder,
  edges: AppEdge[],
): unknown {
  return {
    proyek: {
      nama: context.projectName,
      tanggalEkspor: context.exportedAt.toISOString(),
    },
    folders: order.folders.map((folder, index) => ({
      code: folder.data.code,
      title: displayTitle(folder.data.title),
      description: folder.data.description,
      order: index + 1,
    })),
    blocks: order.topological.map((block) => {
      const node = block.node
      const isFlow = node.type === 'flow'
      const isVideo =
        node.type === 'single' &&
        (node.data.mediaKind === 'video' ||
          context.assetMap.get(node.data.assetId ?? '')?.kind === 'video')
      const frames = isVideo
        ? sortFrames(node.data.frameAssetIds, context.assetMap).map(
            (frame, index) => ({
              code: `${node.data.code}.f${index + 1}`,
              ts: frame.ts ?? 0,
            }),
          )
        : []

      return {
        code: node.data.code,
        type: node.type,
        title: displayTitle(node.data.title),
        description: node.data.description,
        tags: node.data.tags,
        folder: block.folder?.data.code ?? null,
        order: block.order,
        steps: isFlow
          ? node.data.steps.map((step) => ({
              code: step.code,
              label: step.label,
            }))
          : [],
        frames,
      }
    }),
    edges: edges.map((edge) => {
      const source = order.topological.find(
        (block) => block.node.id === edge.source,
      )
      const target = order.topological.find(
        (block) => block.node.id === edge.target,
      )
      return {
        from: source?.node.data.code ?? '',
        to: target?.node.data.code ?? '',
        label: edge.data.label,
      }
    }),
  }
}

function renderMarkdown(
  context: MarkdownContext,
  order: ExportOrder,
  edges: AppEdge[],
  preset: { maxSide: number; quality: number },
  imageCount: number,
): string {
  const out: string[] = []
  const blockCount = order.topological.length

  out.push(`# ${inline(context.projectName)}`, '')
  out.push(
    `Diekspor ${inline(context.exportedAt.toLocaleString('id-ID'))} · ${order.folders.length} folder · ${blockCount} block · ${imageCount} gambar · ${edges.length} panah`,
    '',
  )
  out.push(
    `Kualitas gambar: ${inline(qualityLabel(preset))} · Cakupan: ${inline(scopeLabel(context.scope, context.doc, context.includedBlockIds))} · Video asli: ${context.includeVideos ? 'disertakan' : 'tidak disertakan'}`,
    '',
  )

  out.push('## Cara membaca untuk AI', '')
  out.push(
    '1. **F1, F2, …** adalah kode folder; **B01, B02, …** adalah kode block (layar).',
  )
  out.push(
    '2. **B01.1** adalah gambar atau langkah di dalam block; **B03.f1** adalah frame kunci video di dalam block.',
  )
  out.push(
    '3. **Masuk dari** mencantumkan panah yang menuju block; **Keluar** mencantumkan panah dari block itu.',
  )
  out.push(
    '4. Urutan baca mengikuti Peta Navigasi (urutan topologis alur), lalu Daftar Isi dan isi per folder.',
  )
  out.push(
    '5. Semua gambar adalah screenshot aplikasi referensi yang disusun pengguna; gunakan ID tetap saat merujuk layar.',
    '',
  )

  out.push('## Peta navigasi', '')

  if (edges.length === 0) {
    out.push('Tidak ada panah antar-block.', '')
  } else {
    for (const edge of edges) {
      const source = order.topological.find(
        (block) => block.node.id === edge.source,
      )
      const target = order.topological.find(
        (block) => block.node.id === edge.target,
      )
      const sourceCode = source?.node.data.code ?? '?'
      const targetCode = target?.node.data.code ?? '?'
      const sourceTitle =
        source === undefined ? '' : displayTitle(source.node.data.title)
      const targetTitle =
        target === undefined ? '' : displayTitle(target.node.data.title)
      const label = edge.data.label.trim()
      const suffix = label === '' ? '' : ` [${inline(label)}]`
      out.push(
        `- ${inline(sourceCode)} ${inline(sourceTitle)} → ${inline(targetCode)} ${inline(targetTitle)}${suffix}`,
      )
    }

    out.push('')
  }

  const mermaid: string[] = ['```mermaid', 'graph LR']

  for (const { node } of order.topological) {
    const code = node.data.code
    const title = displayTitle(node.data.title)
    mermaid.push(`  ${code}["${mermaidText(`${code} ${title}`)}"]`)
  }

  for (const edge of edges) {
    const source = order.topological.find(
      (block) => block.node.id === edge.source,
    )
    const target = order.topological.find(
      (block) => block.node.id === edge.target,
    )

    if (source === undefined || target === undefined) {
      continue
    }

    const label = edge.data.label.trim()

    if (label === '') {
      mermaid.push(`  ${source.node.data.code} --> ${target.node.data.code}`)
    } else {
      mermaid.push(
        `  ${source.node.data.code} -->|"${mermaidText(label)}"| ${target.node.data.code}`,
      )
    }
  }

  mermaid.push('```')
  out.push(...mermaid, '')

  out.push('## Daftar isi', '')

  for (const group of order.groups) {
    if (group.folder === null) {
      out.push('- [Tanpa folder](#tanpa-folder)')

      for (const block of group.blocks) {
        const code = block.node.data.code
        const title = displayTitle(block.node.data.title)
        out.push(`  - [${inline(code)} · ${inline(title)}](#${code})`)
      }

      continue
    }

    const folderCode = group.folder.data.code
    const folderTitle = displayTitle(group.folder.data.title)
    out.push(
      `- [${inline(folderCode)} · ${inline(folderTitle)}](#${folderCode})`,
    )

    for (const block of group.blocks) {
      const code = block.node.data.code
      const title = displayTitle(block.node.data.title)
      out.push(`  - [${inline(code)} · ${inline(title)}](#${code})`)
    }
  }

  out.push('')

  for (const group of order.groups) {
    const anchor = group.folder === null ? 'tanpa-folder' : group.folder.data.code
    out.push(`<a id="${anchor}"></a>`, '')

    if (group.folder === null) {
      out.push('## Tanpa folder', '')
    } else {
      const folderCode = group.folder.data.code
      const folderTitle = displayTitle(group.folder.data.title)
      out.push(`## ${inline(folderCode)} · ${inline(folderTitle)}`, '')

      if (group.folder.data.description.trim() !== '') {
        out.push(escapeMd(group.folder.data.description), '')
      }
    }

    for (const block of group.blocks) {
      const node = block.node
      const code = node.data.code
      const title = displayTitle(node.data.title)
      const tags = node.data.tags
      out.push(`<a id="${code}"></a>`, '')
      out.push(`### ${inline(code)} · ${inline(title)}`, '')
      out.push(
        `**Tipe:** ${node.type === 'single' ? 'Block Tunggal' : 'Block Flow'}`,
      )
      out.push(
        `**Tag:** ${tags.length === 0 ? '—' : tags.map((tag) => inline(tag)).join(', ')}`,
        '',
      )

      if (node.data.description.trim() !== '') {
        out.push(escapeMd(node.data.description), '')
      }

      out.push(
        ...(node.type === 'single'
          ? renderSingle(node, context)
          : renderFlow(node, context)),
        '',
      )
      out.push(...renderConnections(node.id, context), '')
    }
  }

  return out.join('\n')
}

export async function buildMarkdownZip(
  projectId: string,
  options: ExportOptions = DEFAULT_EXPORT_OPTIONS,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  throwIfAborted(signal)
  const [project, doc] = await Promise.all([
    getProject(projectId),
    loadDoc(projectId),
  ])

  if (project === undefined || doc === undefined) {
    throw new Error('Proyek tidak ditemukan.')
  }

  throwIfAborted(signal)

  const projectName = project.name.trim() === '' ? '(tanpa nama)' : project.name
  const scoped = filterDocByScope(doc, options.scope)
  const order = buildExportOrder(scoped.doc)
  const assetMap = await loadAssetMap(order)
  throwIfAborted(signal)

  const nodeById = new Map<string, AppNode>(
    doc.nodes.map((node) => [node.id, node]),
  )
  const edges = doc.edges.filter(
    (edge) => nodeById.has(edge.source) && nodeById.has(edge.target),
  )
  const scopedEdges = edges.filter(
    (edge) =>
      scoped.blockIds.has(edge.source) && scoped.blockIds.has(edge.target),
  )
  const outgoing = new Map<string, AppEdge[]>()
  const incoming = new Map<string, AppEdge[]>()

  for (const edge of edges) {
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge])
    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge])
  }

  const preset = QUALITY_PRESETS[options.quality]
  const entries = collectMediaEntries(order, assetMap, options.includeVideos)
  const mediaBlobs = await buildMediaBlobs(
    entries,
    preset,
    onProgress,
    signal,
  )
  throwIfAborted(signal)

  const context: MarkdownContext = {
    assetMap,
    nodeById,
    outgoing,
    incoming,
    includedBlockIds: scoped.blockIds,
    includeVideos: options.includeVideos,
    projectName,
    exportedAt: new Date(),
    scope: options.scope,
    doc,
  }
  const imageCount = entries.filter((entry) => entry.kind === 'image').length
  const markdown = renderMarkdown(
    context,
    order,
    scopedEdges,
    preset,
    imageCount,
  )
  const flowData = renderFlowData(context, order, scopedEdges)
  const zip = new JSZip()

  zip.file('flow.md', markdown)
  zip.file('flow.json', JSON.stringify(flowData, null, 2))

  for (const entry of entries) {
    const blob = mediaBlobs.get(entry.path)

    if (blob !== undefined) {
      zip.file(entry.path, blob, { compression: 'STORE' })
    }
  }

  return zip.generateAsync({ type: 'blob' })
}
