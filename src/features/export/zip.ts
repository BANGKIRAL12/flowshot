import JSZip from 'jszip'

import { db } from '@/db/db'
import { getProject, loadDoc } from '@/db/repo'
import { createUuid } from '@/lib/ids'
import { strings } from '@/lib/strings'
import {
  PROJECT_SCHEMA_VERSION,
  type AppNode,
  type Asset,
  type AssetKind,
  type FlowData,
  type Project,
  type ProjectDoc,
  type SingleData,
} from '@/types/model'

type AssetManifest = {
  id: string
  kind: AssetKind
  mime: string
  name: string
  size: number
  width: number
  height: number
  duration?: number
  ts?: number
  parentAssetId?: string
  file: string
  thumbFile?: string
}

type ProjectManifest = {
  schemaVersion: number
  project: Project
  doc: ProjectDoc
  assets: AssetManifest[]
}

export type ZipImportErrorCode = 'BAD_ZIP' | 'NO_MANIFEST' | 'NEWER_SCHEMA'

export class ZipImportError extends Error {
  readonly code: ZipImportErrorCode

  constructor(code: ZipImportErrorCode, message: string) {
    super(message)
    this.name = 'ZipImportError'
    this.code = code
  }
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

const ASSET_KINDS = new Set<AssetKind>(['image', 'video', 'frame'])

function extensionFromMime(mime: string, fallbackName?: string): string {
  const normalized = mime.toLowerCase().split(';')[0].trim()
  const known = EXTENSION_BY_MIME[normalized]

  if (known !== undefined) {
    return known
  }

  const extension = fallbackName?.split('.').pop()?.toLowerCase()

  if (extension !== undefined && /^[a-z0-9]+$/.test(extension)) {
    return extension
  }

  return 'bin'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isAssetManifest(value: unknown): value is AssetManifest {
  if (!isRecord(value)) {
    return false
  }

  return (
    typeof value.id === 'string' &&
    typeof value.kind === 'string' &&
    ASSET_KINDS.has(value.kind as AssetKind) &&
    typeof value.mime === 'string' &&
    typeof value.name === 'string' &&
    typeof value.size === 'number' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number' &&
    typeof value.file === 'string'
  )
}

function parseManifest(text: string): ProjectManifest {
  let parsed: unknown

  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ZipImportError(
      'BAD_ZIP',
      strings.beranda.toast.imporRusak,
    )
  }

  if (!isRecord(parsed)) {
    throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
  }

  if (typeof parsed.schemaVersion !== 'number') {
    throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
  }

  if (parsed.schemaVersion > PROJECT_SCHEMA_VERSION) {
    throw new ZipImportError(
      'NEWER_SCHEMA',
      strings.beranda.toast.imporSkemaBaru,
    )
  }

  if (
    !isRecord(parsed.project) ||
    !isRecord(parsed.doc) ||
    !Array.isArray(parsed.assets)
  ) {
    throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
  }

  if (
    !Array.isArray(parsed.doc.nodes) ||
    !Array.isArray(parsed.doc.edges)
  ) {
    throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
  }

  const assets: AssetManifest[] = []

  for (const item of parsed.assets) {
    if (!isAssetManifest(item)) {
      throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
    }

    assets.push(item)
  }

  return {
    schemaVersion: parsed.schemaVersion,
    project: parsed.project as unknown as Project,
    doc: parsed.doc as unknown as ProjectDoc,
    assets,
  }
}

function remapSingleData(
  data: SingleData,
  assetIds: ReadonlyMap<string, string>,
): SingleData {
  return {
    ...data,
    tags: [...(data.tags ?? [])],
    assetId:
      data.assetId === null
        ? null
        : (assetIds.get(data.assetId) ?? data.assetId),
    frameAssetIds: (data.frameAssetIds ?? []).map(
      (assetId) => assetIds.get(assetId) ?? assetId,
    ),
  }
}

function remapFlowData(
  data: FlowData,
  assetIds: ReadonlyMap<string, string>,
): FlowData {
  return {
    ...data,
    tags: [...(data.tags ?? [])],
    steps: (data.steps ?? []).map((step) => ({
      ...step,
      assetId: assetIds.get(step.assetId) ?? step.assetId,
    })),
  }
}

function remapNode(
  node: AppNode,
  assetIds: ReadonlyMap<string, string>,
): AppNode {
  switch (node.type) {
    case 'folder':
      return {
        ...node,
        data: { ...node.data, tags: [...(node.data.tags ?? [])] },
      }
    case 'single':
      return { ...node, data: remapSingleData(node.data, assetIds) }
    case 'flow':
      return { ...node, data: remapFlowData(node.data, assetIds) }
  }
}

export async function buildProjectZip(projectId: string): Promise<Blob> {
  const [project, doc] = await Promise.all([
    getProject(projectId),
    loadDoc(projectId),
  ])

  if (project === undefined || doc === undefined) {
    throw new Error(strings.proyek.tidakDitemukan)
  }

  const assets = await db.assets.where('projectId').equals(projectId).toArray()
  const zip = new JSZip()
  const manifestAssets: AssetManifest[] = assets.map((asset) => {
    const file = `media/${asset.id}.${extensionFromMime(asset.mime, asset.name)}`
    zip.file(file, asset.blob, { compression: 'STORE' })

    const manifest: AssetManifest = {
      id: asset.id,
      kind: asset.kind,
      mime: asset.mime,
      name: asset.name,
      size: asset.size,
      width: asset.width,
      height: asset.height,
      file,
    }

    if (asset.duration !== undefined) {
      manifest.duration = asset.duration
    }

    if (asset.ts !== undefined) {
      manifest.ts = asset.ts
    }

    if (asset.parentAssetId !== undefined) {
      manifest.parentAssetId = asset.parentAssetId
    }

    if (asset.thumb !== undefined) {
      const thumbFile = `thumbs/${asset.id}.${extensionFromMime(asset.thumb.type || 'image/webp')}`
      zip.file(thumbFile, asset.thumb, { compression: 'STORE' })
      manifest.thumbFile = thumbFile
    }

    return manifest
  })

  const manifest: ProjectManifest = {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    project,
    doc,
    assets: manifestAssets,
  }

  zip.file('project.json', JSON.stringify(manifest))
  return zip.generateAsync({ type: 'blob' })
}

export async function importProjectZip(file: File): Promise<string> {
  let zip: JSZip

  try {
    zip = await JSZip.loadAsync(file)
  } catch {
    throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
  }

  const manifestFile = zip.file('project.json')

  if (manifestFile === null) {
    throw new ZipImportError(
      'NO_MANIFEST',
      strings.beranda.toast.imporTanpaManifest,
    )
  }

  let manifestText: string

  try {
    manifestText = await manifestFile.async('string')
  } catch {
    throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
  }

  const manifest = parseManifest(manifestText)
  const newProjectId = createUuid()
  const assetIdMap = new Map<string, string>()

  for (const asset of manifest.assets) {
    assetIdMap.set(asset.id, createUuid())
  }

  const newAssets: Asset[] = []

  for (const item of manifest.assets) {
    const entry = zip.file(item.file)

    if (entry === null) {
      throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
    }

    let blob: Blob

    try {
      blob = await entry.async('blob')
    } catch {
      throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
    }

    const newId = assetIdMap.get(item.id)

    if (newId === undefined) {
      throw new ZipImportError('BAD_ZIP', strings.beranda.toast.imporRusak)
    }

    const asset: Asset = {
      id: newId,
      projectId: newProjectId,
      kind: item.kind,
      mime: item.mime,
      name: item.name,
      size: item.size,
      width: item.width,
      height: item.height,
      blob,
    }

    if (item.duration !== undefined) {
      asset.duration = item.duration
    }

    if (item.ts !== undefined) {
      asset.ts = item.ts
    }

    if (item.parentAssetId !== undefined) {
      const mappedParent = assetIdMap.get(item.parentAssetId)

      if (mappedParent !== undefined) {
        asset.parentAssetId = mappedParent
      }
    }

    if (item.thumbFile !== undefined) {
      const thumbEntry = zip.file(item.thumbFile)

      if (thumbEntry !== null) {
        try {
          asset.thumb = await thumbEntry.async('blob')
        } catch {
          // Thumbnail opsional; abaikan bila rusak.
        }
      }
    }

    newAssets.push(asset)
  }

  const now = Date.now()
  const sourceName =
    typeof manifest.project.name === 'string'
      ? manifest.project.name.trim()
      : ''
  const newProject: Project = {
    ...manifest.project,
    id: newProjectId,
    name: sourceName === '' ? strings.beranda.tanpaNama : sourceName,
    createdAt: now,
    updatedAt: now,
    schemaVersion: PROJECT_SCHEMA_VERSION,
  }

  newProject.coverAssetId =
    manifest.project.coverAssetId === undefined
      ? undefined
      : (assetIdMap.get(manifest.project.coverAssetId) ?? undefined)

  const newDoc: ProjectDoc = {
    projectId: newProjectId,
    nodes: manifest.doc.nodes.map((node) =>
      remapNode(node, assetIdMap),
    ),
    edges: manifest.doc.edges.map((edge) => ({
      ...edge,
      data: { label: edge.data?.label ?? '' },
    })),
    viewport:
      manifest.doc.viewport ?? { x: 0, y: 0, zoom: 1 },
    counters:
      manifest.doc.counters ?? { folder: 0, block: 0 },
  }

  await db.transaction('rw', db.projects, db.docs, db.assets, async () => {
    await db.projects.add(newProject)
    await db.docs.add(newDoc)

    if (newAssets.length > 0) {
      await db.assets.bulkAdd(newAssets)
    }
  })

  return newProjectId
}
