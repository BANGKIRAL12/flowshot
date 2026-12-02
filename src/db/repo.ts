import { db } from '@/db/db'
import { createUuid } from '@/lib/ids'
import { strings } from '@/lib/strings'
import {
  PROJECT_SCHEMA_VERSION,
  type AppNode,
  type Asset,
  type AssetInput,
  type FlowData,
  type Project,
  type ProjectDoc,
  type SingleData,
} from '@/types/model'

function createEmptyDoc(projectId: string): ProjectDoc {
  return {
    projectId,
    nodes: [],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    counters: { folder: 0, block: 0 },
  }
}

function remapSingleData(data: SingleData, assetIds: ReadonlyMap<string, string>): SingleData {
  return {
    ...data,
    assetId:
      data.assetId === null ? null : (assetIds.get(data.assetId) ?? data.assetId),
    frameAssetIds: data.frameAssetIds.map((assetId) => assetIds.get(assetId) ?? assetId),
  }
}

function remapFlowData(data: FlowData, assetIds: ReadonlyMap<string, string>): FlowData {
  return {
    ...data,
    steps: data.steps.map((step) => ({
      ...step,
      assetId: assetIds.get(step.assetId) ?? step.assetId,
    })),
  }
}

function cloneNode(node: AppNode, assetIds: ReadonlyMap<string, string>): AppNode {
  switch (node.type) {
    case 'folder':
      return { ...node, data: { ...node.data, tags: [...node.data.tags] } }
    case 'single':
      return { ...node, data: remapSingleData(node.data, assetIds) }
    case 'flow':
      return { ...node, data: remapFlowData(node.data, assetIds) }
  }
}

function collectReferencedAssetIds(nodes: AppNode[], referenced: Set<string>): void {
  for (const node of nodes) {
    if (node.type === 'single') {
      if (node.data.assetId !== null) {
        referenced.add(node.data.assetId)
      }

      for (const assetId of node.data.frameAssetIds) {
        referenced.add(assetId)
      }
    } else if (node.type === 'flow') {
      for (const step of node.data.steps) {
        referenced.add(step.assetId)
      }
    }
  }
}

export async function createProject(name: string): Promise<Project> {
  const now = Date.now()
  const project: Project = {
    id: createUuid(),
    name,
    createdAt: now,
    updatedAt: now,
    schemaVersion: PROJECT_SCHEMA_VERSION,
  }

  await db.transaction('rw', db.projects, db.docs, async () => {
    await db.projects.add(project)
    await db.docs.add(createEmptyDoc(project.id))
  })

  return project
}

export function listProjects(): Promise<Project[]> {
  return db.projects.orderBy('updatedAt').reverse().toArray()
}

export function getProject(projectId: string): Promise<Project | undefined> {
  return db.projects.get(projectId)
}

export function getAssets(assetIds: readonly string[]): Promise<(Asset | undefined)[]> {
  return db.assets.bulkGet([...assetIds])
}

export async function renameProject(projectId: string, name: string): Promise<void> {
  await db.projects.update(projectId, { name, updatedAt: Date.now() })
}

export async function duplicateProject(projectId: string): Promise<Project> {
  return db.transaction('rw', db.projects, db.docs, db.assets, async () => {
    const project = await db.projects.get(projectId)

    if (!project) {
      throw new Error(strings.proyek.tidakDitemukan)
    }

    const sourceDoc = (await db.docs.get(projectId)) ?? createEmptyDoc(projectId)
    const sourceAssets = await db.assets.where('projectId').equals(projectId).toArray()

    const now = Date.now()
    const newProjectId = createUuid()
    const assetIds = new Map<string, string>()

    const newAssets: Asset[] = sourceAssets.map((asset) => {
      const id = createUuid()
      assetIds.set(asset.id, id)
      return { ...asset, id, projectId: newProjectId }
    })

    for (const asset of newAssets) {
      const parentId = asset.parentAssetId

      if (parentId !== undefined) {
        const mappedParentId = assetIds.get(parentId)

        if (mappedParentId !== undefined) {
          asset.parentAssetId = mappedParentId
        }
      }
    }

    const newProject: Project = {
      ...project,
      id: newProjectId,
      name: `${project.name}${strings.proyek.salinanSuffix}`,
      createdAt: now,
      updatedAt: now,
      coverAssetId:
        project.coverAssetId === undefined
          ? undefined
          : (assetIds.get(project.coverAssetId) ?? project.coverAssetId),
      schemaVersion: PROJECT_SCHEMA_VERSION,
    }

    const newDoc: ProjectDoc = {
      projectId: newProjectId,
      nodes: sourceDoc.nodes.map((node) => cloneNode(node, assetIds)),
      edges: sourceDoc.edges.map((edge) => ({ ...edge, data: { ...edge.data } })),
      viewport: { ...sourceDoc.viewport },
      counters: { ...sourceDoc.counters },
    }

    await db.projects.add(newProject)
    await db.docs.add(newDoc)

    if (newAssets.length > 0) {
      await db.assets.bulkAdd(newAssets)
    }

    return newProject
  })
}

export async function deleteProject(projectId: string): Promise<void> {
  await db.transaction('rw', db.projects, db.docs, db.assets, async () => {
    await db.docs.delete(projectId)
    await db.assets.where('projectId').equals(projectId).delete()
    await db.projects.delete(projectId)
  })
}

export async function saveDoc(projectId: string, doc: ProjectDoc): Promise<void> {
  await db.transaction('rw', db.docs, db.projects, async () => {
    await db.docs.put({ ...doc, projectId })
    await db.projects.update(projectId, { updatedAt: Date.now() })
  })
}

export function loadDoc(projectId: string): Promise<ProjectDoc | undefined> {
  return db.docs.get(projectId)
}

export async function addAsset(projectId: string, asset: AssetInput): Promise<Asset> {
  const record: Asset = {
    ...asset,
    id: asset.id ?? createUuid(),
    projectId,
  }

  await db.assets.add(record)
  return record
}

export function getAsset(assetId: string): Promise<Asset | undefined> {
  return db.assets.get(assetId)
}

export async function gcOrphanAssets(projectId: string): Promise<string[]> {
  return db.transaction('rw', db.projects, db.docs, db.assets, async () => {
    const doc = await db.docs.get(projectId)
    const project = await db.projects.get(projectId)
    const referenced = new Set<string>()

    if (doc) {
      collectReferencedAssetIds(doc.nodes, referenced)
    }

    if (project?.coverAssetId !== undefined) {
      referenced.add(project.coverAssetId)
    }

    const assets = await db.assets.where('projectId').equals(projectId).toArray()

    for (const asset of assets) {
      if (asset.parentAssetId !== undefined && referenced.has(asset.parentAssetId)) {
        referenced.add(asset.id)
      }
    }

    const orphanIds = assets
      .filter((asset) => !referenced.has(asset.id))
      .map((asset) => asset.id)

    if (orphanIds.length > 0) {
      await db.assets.bulkDelete(orphanIds)
    }

    return orphanIds
  })
}
