import { getAssets, getProject, loadDoc } from '@/db/repo'
import { escapeHtml } from '@/lib/escapeHtml'
import type {
  AppEdge,
  AppNode,
  Asset,
  FlowNode,
  FolderNode,
  ProjectDoc,
  SingleNode,
} from '@/types/model'
import {
  blobToDataUrl,
  compressImage,
  QUALITY_PRESETS,
} from './compress'
import {
  DEFAULT_EXPORT_OPTIONS,
  filterDocByScope,
  type ExportOptions,
  type ExportProgress,
} from './estimate'
import {
  buildExportOrder,
  type ExportBlock,
  type ExportGroup,
  type ExportOrder,
} from './order'

type BuildContext = {
  nodeById: Map<string, AppNode>
  assetMap: Map<string, Asset>
  outgoing: Map<string, AppEdge[]>
  incoming: Map<string, AppEdge[]>
  dataUriCache: Map<string, string>
  includedBlockIds: Set<string>
  includeVideos: boolean
  signal?: AbortSignal
}

const STYLE = `
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0 auto;max-width:960px;padding:32px 20px 64px;color:#292524;background:#faf7f2;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-size:15px;line-height:1.55}
h1,h2,h3{line-height:1.25}
h1{font-size:28px;margin:0 0 8px}
h2{font-size:20px;margin:32px 0 12px;padding-top:8px;border-top:1px solid #e7dfd3}
h3{font-size:16px;margin:0 0 8px}
header{margin-bottom:24px}
.ringkasan,.meta{color:#78716c;font-size:13px;margin:4px 0}
section[id],nav[id]{scroll-margin-top:16px}
#daftar-isi ul{margin:4px 0;padding-left:20px}
#daftar-isi a{color:#0f766e;text-decoration:none}
#daftar-isi a:hover{text-decoration:underline}
#peta-navigasi ul{padding-left:20px}
#peta-navigasi li{font-family:ui-monospace,"SFMono-Regular",Consolas,monospace;font-size:13px;margin:2px 0}
pre.mermaid{overflow:auto;padding:12px 14px;border:1px solid #e7dfd3;border-radius:10px;background:#fff;font-family:ui-monospace,"SFMono-Regular",Consolas,monospace;font-size:12px}
article{border:1px solid #e7dfd3;border-radius:14px;background:#fff;padding:16px;margin:0 0 16px}
.deskripsi{color:#57534e;margin:0 0 12px;white-space:pre-wrap}
.tags{color:#78716c;font-size:12px;margin:0 0 12px}
figure{margin:0 0 12px}
img{display:block;max-width:100%;height:auto;border:1px solid #e7dfd3;border-radius:8px;background:#fff}
video{display:block;max-width:100%;height:auto;margin:0 0 12px;border:1px solid #e7dfd3;border-radius:8px;background:#000}
figcaption{color:#78716c;font-size:12px;font-family:ui-monospace,"SFMono-Regular",Consolas,monospace;margin-top:6px}
ol.langkah{list-style:none;margin:0;padding:0}
ol.langkah li{margin:0 0 8px}
.lalu{display:block;color:#0f766e;font-size:12px;margin:2px 0 8px;font-family:ui-monospace,"SFMono-Regular",Consolas,monospace}
.masuk,.keluar{font-size:13px;margin:6px 0 0;color:#44403c}
.masuk{color:#0f766e}
.tanpa-media{color:#a8a29e;font-style:italic;margin:0 0 12px}
.catatan{color:#78716c;font-size:12px;margin:0 0 12px}
.lalu-ke{color:#78716c}
@media print{body{background:#fff;max-width:none;padding:0}article{break-inside:avoid}pre.mermaid{border-color:#ccc}}
`.trim()

function displayTitle(title: string): string {
  return title.trim() === '' ? '(tanpa judul)' : title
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

function countImages(order: ExportOrder, assetMap: Map<string, Asset>): number {
  let count = 0

  for (const { node } of order.topological) {
    if (node.type === 'single') {
      const asset =
        node.data.assetId === null ? undefined : assetMap.get(node.data.assetId)

      if (asset?.kind === 'video') {
        count += sortFrames(node.data.frameAssetIds, assetMap).length
      } else if (asset !== undefined) {
        count += 1
      }
    } else {
      count += node.data.steps.filter((step) => assetMap.has(step.assetId)).length
    }
  }

  return count
}

function imageDataUri(context: BuildContext, asset: Asset): string {
  const cached = context.dataUriCache.get(asset.id)

  if (cached === undefined) {
    throw new Error('Aset belum siap diekspor.')
  }

  return cached
}

function figureHtml(
  context: BuildContext,
  id: string,
  alt: string,
  caption: string,
  asset: Asset,
): string {
  const src = imageDataUri(context, asset)
  return `<figure id="${escapeHtml(id)}"><img alt="${escapeHtml(alt)}" src="${src}"><figcaption>${escapeHtml(caption)}</figcaption></figure>`
}

function edgeTargetText(edge: AppEdge, context: BuildContext): string {
  const target = context.nodeById.get(edge.target)
  const code = target?.data.code ?? '?'
  const title = target === undefined ? '' : displayTitle(target.data.title)
  const label = edge.data.label.trim()
  const suffix = label === '' ? '' : ` “${escapeHtml(label)}”`
  return `${escapeHtml(code)} ${escapeHtml(title)}${suffix}`
}

function edgeSourceText(edge: AppEdge, context: BuildContext): string {
  const source = context.nodeById.get(edge.source)
  const code = source?.data.code ?? '?'
  const title = source === undefined ? '' : displayTitle(source.data.title)
  const label = edge.data.label.trim()
  const suffix = label === '' ? '' : ` “${escapeHtml(label)}”`
  return `${escapeHtml(code)} ${escapeHtml(title)}${suffix}`
}

function renderConnections(nodeId: string, context: BuildContext): string {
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
  const references: string[] = []

  if (outgoingOutside.length > 0) {
    references.push(
      `Rujukan keluar cakupan: ${outgoingOutside
        .map((edge) => `→ ${edgeTargetText(edge, context)}`)
        .join('; ')}`,
    )
  }

  if (incomingOutside.length > 0) {
    references.push(
      `Rujukan masuk dari luar cakupan: ${incomingOutside
        .map((edge) => `${edgeSourceText(edge, context)} →`)
        .join('; ')}`,
    )
  }

  const referenceHtml =
    references.length === 0
      ? ''
      : `<p class="catatan">${references.join('<br>')}</p>`

  return `<p class="masuk">Masuk dari: ${masuk}</p><p class="keluar">Keluar: ${keluar}</p>${referenceHtml}`
}

function renderSingle(block: ExportBlock, context: BuildContext): string {
  const node = block.node as SingleNode
  const code = node.data.code
  const title = displayTitle(node.data.title)
  const tags = node.data.tags.join(',')
  const out: string[] = []

  out.push(
    `<article id="${escapeHtml(code)}" data-type="single" data-tags="${escapeHtml(tags)}">`,
  )
  out.push(`<h3>${escapeHtml(code)} · ${escapeHtml(title)}</h3>`)
  out.push(`<p class="deskripsi">${escapeHtml(node.data.description)}</p>`)

  const asset =
    node.data.assetId === null ? undefined : context.assetMap.get(node.data.assetId)
  const isVideo = node.data.mediaKind === 'video' || asset?.kind === 'video'

  if (isVideo === true) {
    const frames = sortFrames(node.data.frameAssetIds, context.assetMap)

    if (frames.length === 0) {
      out.push('<p class="tanpa-media">(tanpa media)</p>')
    } else {
      for (let index = 0; index < frames.length; index += 1) {
        const frame = frames[index]

        if (frame === undefined) {
          continue
        }

        const frameCode = `${code}.f${index + 1}`
        out.push(
          figureHtml(
            context,
            frameCode,
            `${frameCode} ${title}`,
            `${frameCode} — (${formatTimestamp(frame.ts ?? 0)})`,
            frame,
          ),
        )
      }
    }

    if (asset !== undefined) {
      const duration =
        asset.duration === undefined ? '' : ` (${formatTimestamp(asset.duration)})`
      const videoNote =
        context.includeVideos ? '' : ' — video asli tidak disertakan'
      out.push(
        `<p class="catatan">Video: ${escapeHtml(asset.name)}${escapeHtml(duration)}${escapeHtml(videoNote)}</p>`,
      )

      if (context.includeVideos) {
        out.push(
          `<video controls preload="metadata" src="${imageDataUri(context, asset)}"></video>`,
        )
      }
    }
  } else if (asset !== undefined) {
    const figureCode = `${code}.1`
    out.push(
      figureHtml(
        context,
        figureCode,
        `${figureCode} ${title}`,
        `${figureCode} — ${title}`,
        asset,
      ),
    )
  } else {
    out.push('<p class="tanpa-media">(tanpa media)</p>')
  }

  out.push(renderConnections(node.id, context))
  out.push('</article>')
  return out.join('')
}

function renderFlow(block: ExportBlock, context: BuildContext): string {
  const node = block.node as FlowNode
  const code = node.data.code
  const title = displayTitle(node.data.title)
  const tags = node.data.tags.join(',')
  const out: string[] = []

  out.push(
    `<article id="${escapeHtml(code)}" data-type="flow" data-tags="${escapeHtml(tags)}">`,
  )
  out.push(`<h3>${escapeHtml(code)} · ${escapeHtml(title)}</h3>`)
  out.push(`<p class="deskripsi">${escapeHtml(node.data.description)}</p>`)

  if (node.data.steps.length === 0) {
    out.push('<p class="tanpa-media">(tanpa media)</p>')
  } else {
    out.push('<ol class="langkah">')

    for (let index = 0; index < node.data.steps.length; index += 1) {
      const step = node.data.steps[index]

      if (step === undefined) {
        continue
      }

      const asset = context.assetMap.get(step.assetId)
      const label = step.label.trim() === '' ? '(tanpa label)' : step.label.trim()
      out.push('<li>')

      if (asset === undefined) {
        out.push(
          `<p class="tanpa-media">${escapeHtml(step.code)} (tanpa media)</p>`,
        )
      } else {
        out.push(
          figureHtml(
            context,
            step.code,
            `${step.code} ${title}`,
            `${step.code} — ${label}`,
            asset,
          ),
        )
      }

      if (index < node.data.steps.length - 1) {
        out.push('<span class="lalu" aria-hidden="true">lalu →</span>')
      }

      out.push('</li>')
    }

    out.push('</ol>')
  }

  out.push(renderConnections(node.id, context))
  out.push('</article>')
  return out.join('')
}

function renderGroupStart(group: ExportGroup): string {
  if (group.folder === null) {
    return '<section id="tanpa-folder" data-type="folder"><h2>Tanpa folder</h2>'
  }

  const folder: FolderNode = group.folder
  const code = folder.data.code
  const title = displayTitle(folder.data.title)

  return [
    `<section id="${escapeHtml(code)}" data-type="folder">`,
    `<h2>${escapeHtml(code)} · ${escapeHtml(title)}</h2>`,
    `<p class="deskripsi">${escapeHtml(folder.data.description)}</p>`,
  ].join('')
}

function renderTableOfContents(order: ExportOrder): string {
  const out: string[] = ['<nav id="daftar-isi"><h2>Daftar isi</h2><ul>']

  for (const group of order.groups) {
    if (group.folder === null) {
      out.push('<li><a href="#tanpa-folder">Tanpa folder</a><ul>')

      for (const block of group.blocks) {
        const code = block.node.data.code
        const title = displayTitle(block.node.data.title)
        out.push(
          `<li><a href="#${escapeHtml(code)}">${escapeHtml(code)} · ${escapeHtml(title)}</a></li>`,
        )
      }

      out.push('</ul></li>')
      continue
    }

    const code = group.folder.data.code
    const title = displayTitle(group.folder.data.title)
    out.push(
      `<li><a href="#${escapeHtml(code)}">${escapeHtml(code)} · ${escapeHtml(title)}</a>`,
    )

    if (group.blocks.length > 0) {
      out.push('<ul>')

      for (const block of group.blocks) {
        const blockCode = block.node.data.code
        const blockTitle = displayTitle(block.node.data.title)
        out.push(
          `<li><a href="#${escapeHtml(blockCode)}">${escapeHtml(blockCode)} · ${escapeHtml(blockTitle)}</a></li>`,
        )
      }

      out.push('</ul>')
    }

    out.push('</li>')
  }

  out.push('</ul></nav>')
  return out.join('')
}

function renderNavigation(order: ExportOrder, edges: AppEdge[]): string {
  const out: string[] = ['<section id="peta-navigasi"><h2>Peta navigasi</h2>']

  if (edges.length === 0) {
    out.push('<p>Tidak ada panah antar-block.</p>')
  } else {
    out.push('<ul>')

    for (const edge of edges) {
      const source = order.topological.find((block) => block.node.id === edge.source)
      const target = order.topological.find((block) => block.node.id === edge.target)
      const sourceCode = source?.node.data.code ?? '?'
      const targetCode = target?.node.data.code ?? '?'
      const sourceTitle =
        source === undefined ? '' : displayTitle(source.node.data.title)
      const targetTitle =
        target === undefined ? '' : displayTitle(target.node.data.title)
      const label = edge.data.label.trim()
      const suffix = label === '' ? '' : ` [${escapeHtml(label)}]`
      out.push(
        `<li>${escapeHtml(sourceCode)} ${escapeHtml(sourceTitle)} → ${escapeHtml(targetCode)} ${escapeHtml(targetTitle)}${suffix}</li>`,
      )
    }

    out.push('</ul>')
  }

  const mermaid: string[] = ['graph LR']

  for (const { node } of order.topological) {
    const code = node.data.code
    const title = displayTitle(node.data.title)
    mermaid.push(`  ${code}["${escapeHtml(`${code} ${title}`)}"]`)
  }

  for (const edge of edges) {
    const source = order.topological.find((block) => block.node.id === edge.source)
    const target = order.topological.find((block) => block.node.id === edge.target)

    if (source === undefined || target === undefined) {
      continue
    }

    const label = edge.data.label.trim()

    if (label === '') {
      mermaid.push(`  ${source.node.data.code} --> ${target.node.data.code}`)
    } else {
      mermaid.push(
        `  ${source.node.data.code} -->|"${escapeHtml(label)}"| ${target.node.data.code}`,
      )
    }
  }

  out.push(`<pre class="mermaid">${mermaid.join('\n')}</pre>`)
  out.push('</section>')
  return out.join('')
}

function serializeJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (char) => {
    switch (char) {
      case '<':
        return '\\u003c'
      case '>':
        return '\\u003e'
      case '&':
        return '\\u0026'
      case '\u2028':
        return '\\u2028'
      case '\u2029':
        return '\\u2029'
      default:
        return char
    }
  })
}

function renderFlowData(
  projectName: string,
  exportedAt: Date,
  order: ExportOrder,
  assetMap: Map<string, Asset>,
  edges: AppEdge[],
): string {
  const data = {
    proyek: {
      nama: projectName,
      tanggalEkspor: exportedAt.toISOString(),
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
      const frames =
        node.type === 'single' && node.data.mediaKind === 'video'
          ? sortFrames(node.data.frameAssetIds, assetMap).map((frame, index) => ({
              code: `${node.data.code}.f${index + 1}`,
              ts: frame.ts ?? 0,
            }))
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
      const source = order.topological.find((block) => block.node.id === edge.source)
      const target = order.topological.find((block) => block.node.id === edge.target)
      return {
        from: source?.node.data.code ?? '',
        to: target?.node.data.code ?? '',
        label: edge.data.label,
      }
    }),
  }

  return serializeJson(data)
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

function collectEmbedAssets(
  order: ExportOrder,
  assetMap: Map<string, Asset>,
  includeVideos: boolean,
): Asset[] {
  const ids = new Set<string>()

  for (const { node } of order.topological) {
    if (node.type === 'single') {
      const asset =
        node.data.assetId === null
          ? undefined
          : assetMap.get(node.data.assetId)

      if (asset?.kind === 'video') {
        if (includeVideos) {
          ids.add(asset.id)
        }

        for (const frameId of node.data.frameAssetIds) {
          ids.add(frameId)
        }
      } else if (asset !== undefined) {
        ids.add(asset.id)
      }
    } else {
      for (const step of node.data.steps) {
        const asset = assetMap.get(step.assetId)

        if (asset !== undefined && asset.kind !== 'video') {
          ids.add(step.assetId)
        }
      }
    }
  }

  return [...ids]
    .map((id) => assetMap.get(id))
    .filter((asset): asset is Asset => asset !== undefined)
}

async function preprocessAssets(
  assets: Asset[],
  preset: { maxSide: number; quality: number },
  context: BuildContext,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
): Promise<void> {
  let done = 0

  for (const asset of assets) {
    throwIfAborted(signal)

    let uri: string

    if (asset.kind === 'video') {
      uri = await blobToDataUrl(asset.blob)
    } else {
      const compressed = await compressImage(
        asset.blob,
        preset.maxSide,
        preset.quality,
        signal,
      )
      uri = await blobToDataUrl(compressed.blob)
    }

    throwIfAborted(signal)
    context.dataUriCache.set(asset.id, uri)
    done += 1
    onProgress?.({ done, total: assets.length, assetName: asset.name })
    await yieldToUi()
  }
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

export async function buildHtmlExport(
  projectId: string,
  options: ExportOptions = DEFAULT_EXPORT_OPTIONS,
  onProgress?: (progress: ExportProgress) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  throwIfAborted(signal)
  const [project, doc] = await Promise.all([getProject(projectId), loadDoc(projectId)])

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
    (edge) => scoped.blockIds.has(edge.source) && scoped.blockIds.has(edge.target),
  )
  const outgoing = new Map<string, AppEdge[]>()
  const incoming = new Map<string, AppEdge[]>()

  for (const edge of edges) {
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge])
    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge])
  }

  const preset = QUALITY_PRESETS[options.quality]
  const context: BuildContext = {
    nodeById,
    assetMap,
    outgoing,
    incoming,
    dataUriCache: new Map(),
    includedBlockIds: scoped.blockIds,
    includeVideos: options.includeVideos,
    signal,
  }

  await preprocessAssets(
    collectEmbedAssets(order, assetMap, options.includeVideos),
    preset,
    context,
    onProgress,
    signal,
  )
  throwIfAborted(signal)

  const exportedAt = new Date()
  const imageCount = countImages(order, assetMap)
  const folderCount = order.folders.length
  const blockCount = order.topological.length
  const parts: BlobPart[] = []

  parts.push('<!doctype html><html lang="id"><head><meta charset="utf-8">')
  parts.push(
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
  )
  parts.push(`<meta name="generator" content="FlowShot">`)
  parts.push(`<title>FlowShot — ${escapeHtml(projectName)}</title>`)
  parts.push(`<style>${STYLE}</style></head><body>`)
  parts.push(
    `<header><h1>${escapeHtml(projectName)}</h1>` +
      `<p class="ringkasan">Diekspor ${escapeHtml(exportedAt.toLocaleString('id-ID'))} · ${folderCount} folder · ${blockCount} block · ${imageCount} gambar · ${scopedEdges.length} panah</p>` +
      `<p class="meta">Kualitas gambar: ${escapeHtml(qualityLabel(preset))} · Cakupan: ${escapeHtml(scopeLabel(options.scope, doc, scoped.blockIds))} · Video asli: ${options.includeVideos ? 'disertakan' : 'tidak disertakan'}</p>` +
      '</header>',
  )
  parts.push(
    '<section id="cara-baca"><h2>Cara membaca untuk AI</h2><ol>' +
      '<li><strong>F1, F2, …</strong> adalah kode folder; <strong>B01, B02, …</strong> adalah kode block (layar).</li>' +
      '<li><strong>B01.1</strong> adalah gambar atau langkah di dalam block; <strong>B03.f1</strong> adalah frame kunci video di dalam block.</li>' +
      '<li><strong>Masuk dari</strong> mencantumkan panah yang menuju block; <strong>Keluar</strong> mencantumkan panah dari block itu.</li>' +
      '<li>Urutan baca mengikuti Peta Navigasi (urutan topologis alur), lalu Daftar Isi dan isi per folder.</li>' +
      '<li>Semua gambar adalah screenshot aplikasi referensi yang disusun pengguna; gunakan ID tetap saat merujuk layar.</li>' +
      '</ol></section>',
  )
  parts.push(renderNavigation(order, scopedEdges))
  parts.push(renderTableOfContents(order))

  for (const group of order.groups) {
    throwIfAborted(signal)
    parts.push(renderGroupStart(group))

    for (const block of group.blocks) {
      throwIfAborted(signal)
      parts.push(
        block.node.type === 'single'
          ? renderSingle(block, context)
          : renderFlow(block, context),
      )
    }

    parts.push('</section>')
  }

  parts.push(
    `<script type="application/json" id="flow-data">${renderFlowData(projectName, exportedAt, order, assetMap, scopedEdges)}</script>`,
  )
  parts.push('</body></html>')

  return new Blob(parts, { type: 'text/html;charset=utf-8' })
}
