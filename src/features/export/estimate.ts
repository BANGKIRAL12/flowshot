import { getAssets, loadDoc } from '@/db/repo'
import type { AppNode, Asset, ProjectDoc } from '@/types/model'
import { QUALITY_PRESETS, type ExportQuality } from './compress'

export type ExportScope =
  | { kind: 'semua' }
  | { kind: 'folder'; folderId: string }
  | { kind: 'terpilih'; nodeIds: string[] }

export type ExportOptions = {
  scope: ExportScope
  quality: ExportQuality
  includeVideos: boolean
}

export type ExportEstimate = {
  bytes: number
  level: 'ok' | 'warn' | 'danger'
  assetCount: number
  videoCount: number
}

export type ExportProgress = {
  done: number
  total: number
  assetName?: string
}

export type ScopedDoc = {
  doc: ProjectDoc
  blockIds: Set<string>
  folderIds: Set<string>
}

export const WARN_BYTES = 20 * 1024 * 1024
export const DANGER_BYTES = 50 * 1024 * 1024

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  scope: { kind: 'semua' },
  quality: 'sedang',
  includeVideos: false,
}

function isBlockNode(node: AppNode): boolean {
  return node.type === 'single' || node.type === 'flow'
}

function isFolderNode(node: AppNode): boolean {
  return node.type === 'folder'
}

function scopedDoc(
  doc: ProjectDoc,
  blockIds: Set<string>,
  folderIds: Set<string>,
): ScopedDoc {
  const nodes = doc.nodes.filter(
    (node) =>
      (isBlockNode(node) && blockIds.has(node.id)) ||
      (isFolderNode(node) && folderIds.has(node.id)),
  )
  const edges = doc.edges.filter(
    (edge) => blockIds.has(edge.source) && blockIds.has(edge.target),
  )

  return {
    doc: { ...doc, nodes, edges },
    blockIds,
    folderIds,
  }
}

export function filterDocByScope(
  doc: ProjectDoc,
  scope: ExportScope,
): ScopedDoc {
  if (scope.kind === 'semua') {
    const blockIds = new Set(
      doc.nodes.filter(isBlockNode).map((node) => node.id),
    )
    const folderIds = new Set(
      doc.nodes.filter(isFolderNode).map((node) => node.id),
    )
    return { doc, blockIds, folderIds }
  }

  if (scope.kind === 'folder') {
    const folder = doc.nodes.find(
      (node) => node.type === 'folder' && node.id === scope.folderId,
    )
    const blockIds = new Set(
      doc.nodes
        .filter(
          (node) => isBlockNode(node) && node.parentId === scope.folderId,
        )
        .map((node) => node.id),
    )
    const folderIds = new Set<string>(
      folder === undefined ? [] : [folder.id],
    )
    return scopedDoc(doc, blockIds, folderIds)
  }

  const requested = new Set(scope.nodeIds)
  const blockIds = new Set(
    doc.nodes
      .filter((node) => isBlockNode(node) && requested.has(node.id))
      .map((node) => node.id),
  )
  const parentIds = new Set<string>()

  for (const node of doc.nodes) {
    if (
      isBlockNode(node) &&
      blockIds.has(node.id) &&
      node.parentId !== undefined
    ) {
      parentIds.add(node.parentId)
    }
  }

  const folderIds = new Set(
    doc.nodes
      .filter((node) => isFolderNode(node) && parentIds.has(node.id))
      .map((node) => node.id),
  )

  return scopedDoc(doc, blockIds, folderIds)
}

function resizedPixels(asset: Asset, maxSide: number): number {
  if (asset.width <= 0 || asset.height <= 0) {
    return 0
  }

  const scale = Math.min(1, maxSide / Math.max(asset.width, asset.height))
  const width = Math.max(1, Math.round(asset.width * scale))
  const height = Math.max(1, Math.round(asset.height * scale))
  return width * height
}

function estimateLevel(bytes: number): ExportEstimate['level'] {
  if (bytes >= DANGER_BYTES) {
    return 'danger'
  }

  if (bytes >= WARN_BYTES) {
    return 'warn'
  }

  return 'ok'
}

export async function estimateExportSize(
  projectId: string,
  options: ExportOptions,
): Promise<ExportEstimate> {
  const doc = await loadDoc(projectId)

  if (doc === undefined) {
    return { bytes: 0, level: 'ok', assetCount: 0, videoCount: 0 }
  }

  const { doc: scoped } = filterDocByScope(doc, options.scope)
  const assetIds = new Set<string>()

  for (const node of scoped.nodes) {
    if (node.type === 'single') {
      if (node.data.assetId !== null) {
        assetIds.add(node.data.assetId)
      }

      for (const frameId of node.data.frameAssetIds) {
        assetIds.add(frameId)
      }
    } else if (node.type === 'flow') {
      for (const step of node.data.steps) {
        assetIds.add(step.assetId)
      }
    }
  }

  const records =
    assetIds.size === 0 ? [] : await getAssets([...assetIds])
  const assetMap = new Map<string, Asset>()

  for (const record of records) {
    if (record !== undefined) {
      assetMap.set(record.id, record)
    }
  }

  const preset = QUALITY_PRESETS[options.quality]
  let bytes = 0
  let assetCount = 0
  let videoCount = 0

  for (const node of scoped.nodes) {
    if (node.type === 'single') {
      const asset =
        node.data.assetId === null
          ? undefined
          : assetMap.get(node.data.assetId)

      if (asset?.kind === 'video') {
        if (options.includeVideos) {
          bytes += asset.size
          assetCount += 1
          videoCount += 1
        }

        for (const frameId of node.data.frameAssetIds) {
          const frame = assetMap.get(frameId)

          if (frame !== undefined) {
            bytes +=
              resizedPixels(frame, preset.maxSide) * preset.bytesPerPixel
            assetCount += 1
          }
        }
      } else if (asset !== undefined) {
        bytes += resizedPixels(asset, preset.maxSide) * preset.bytesPerPixel
        assetCount += 1
      }
    } else if (node.type === 'flow') {
      for (const step of node.data.steps) {
        const asset = assetMap.get(step.assetId)

        if (asset !== undefined && asset.kind !== 'video') {
          bytes += resizedPixels(asset, preset.maxSide) * preset.bytesPerPixel
          assetCount += 1
        }
      }
    }
  }

  const rounded = Math.round(bytes)
  return {
    bytes: rounded,
    level: estimateLevel(rounded),
    assetCount,
    videoCount,
  }
}
