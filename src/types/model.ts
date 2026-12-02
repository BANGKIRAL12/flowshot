import type { Edge, Node } from '@xyflow/react'

export const PROJECT_SCHEMA_VERSION = 1

export type Tag = string

export type BaseData = {
  code: string
  title: string
  description: string
  tags: Tag[]
}

export type FolderData = BaseData

export type SingleMediaKind = 'image' | 'video'

export type SingleData = BaseData & {
  mediaKind: SingleMediaKind | null
  assetId: string | null
  frameAssetIds: string[]
}

export type FlowStep = {
  id: string
  code: string
  assetId: string
  label: string
}

export type FlowData = BaseData & {
  steps: FlowStep[]
}

export type FolderNode = Node<FolderData, 'folder'> & { type: 'folder' }
export type SingleNode = Node<SingleData, 'single'> & { type: 'single' }
export type FlowNode = Node<FlowData, 'flow'> & { type: 'flow' }

export type AppNode = FolderNode | SingleNode | FlowNode

export type EdgeData = {
  label: string
}

export type AppEdge = Edge<EdgeData> & {
  data: EdgeData
  sourceHandle: string | null
  targetHandle: string | null
}

export type DocViewport = {
  x: number
  y: number
  zoom: number
}

export type DocCounters = {
  folder: number
  block: number
}

export type ProjectDoc = {
  projectId: string
  nodes: AppNode[]
  edges: AppEdge[]
  viewport: DocViewport
  counters: DocCounters
}

export type AssetKind = 'image' | 'video' | 'frame'

export type AssetId = string

export type Asset = {
  id: AssetId
  projectId: string
  kind: AssetKind
  mime: string
  name: string
  size: number
  width: number
  height: number
  duration?: number
  ts?: number
  parentAssetId?: string
  blob: Blob
  thumb?: Blob
}

export type AssetInput = Omit<Asset, 'id' | 'projectId'> & { id?: string }

export type Project = {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  coverAssetId?: string
  schemaVersion: number
}
