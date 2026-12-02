import type {
  AppNode,
  FlowNode,
  FolderNode,
  ProjectDoc,
  SingleNode,
} from '@/types/model'

export type ExportBlockNode = SingleNode | FlowNode

export type ExportBlock = {
  node: ExportBlockNode
  folder: FolderNode | null
  order: number
}

export type ExportGroup = {
  folder: FolderNode | null
  blocks: ExportBlock[]
}

export type ExportOrder = {
  folders: FolderNode[]
  groups: ExportGroup[]
  topological: ExportBlock[]
}

function isBlockNode(node: AppNode): node is ExportBlockNode {
  return node.type === 'single' || node.type === 'flow'
}

function isFolderNode(node: AppNode): node is FolderNode {
  return node.type === 'folder'
}

function comparePosition(a: AppNode, b: AppNode): number {
  if (a.position.x !== b.position.x) {
    return a.position.x - b.position.x
  }

  if (a.position.y !== b.position.y) {
    return a.position.y - b.position.y
  }

  return a.data.code.localeCompare(b.data.code)
}

function absolutePosition(
  node: AppNode,
  folders: ReadonlyMap<string, FolderNode>,
): { x: number; y: number } {
  const folder =
    node.parentId === undefined ? undefined : folders.get(node.parentId)

  if (folder === undefined) {
    return { x: node.position.x, y: node.position.y }
  }

  return {
    x: node.position.x + folder.position.x,
    y: node.position.y + folder.position.y,
  }
}

function compareAbsolutePosition(
  a: AppNode,
  b: AppNode,
  folders: ReadonlyMap<string, FolderNode>,
): number {
  const left = absolutePosition(a, folders)
  const right = absolutePosition(b, folders)

  if (left.x !== right.x) {
    return left.x - right.x
  }

  if (left.y !== right.y) {
    return left.y - right.y
  }

  return a.data.code.localeCompare(b.data.code)
}

export function buildExportOrder(doc: ProjectDoc): ExportOrder {
  const folderNodes = doc.nodes.filter(isFolderNode).sort(comparePosition)
  const folderMap = new Map(folderNodes.map((folder) => [folder.id, folder]))
  const blocks = doc.nodes.filter(isBlockNode)
  const blockMap = new Map(blocks.map((block) => [block.id, block]))

  const indegree = new Map<string, number>()
  const outgoing = new Map<string, string[]>()
  const seenPairs = new Set<string>()

  for (const block of blocks) {
    indegree.set(block.id, 0)
    outgoing.set(block.id, [])
  }

  for (const edge of doc.edges) {
    if (edge.source === edge.target) {
      continue
    }

    if (!blockMap.has(edge.source) || !blockMap.has(edge.target)) {
      continue
    }

    const pair = `${edge.source}\u0000${edge.target}`

    if (seenPairs.has(pair)) {
      continue
    }

    seenPairs.add(pair)
    outgoing.get(edge.source)?.push(edge.target)
    indegree.set(edge.target, (indegree.get(edge.target) ?? 0) + 1)
  }

  const ready = blocks
    .filter((block) => (indegree.get(block.id) ?? 0) === 0)
    .sort((a, b) => compareAbsolutePosition(a, b, folderMap))
  const sorted: ExportBlockNode[] = []
  const visited = new Set<string>()

  while (ready.length > 0) {
    const node = ready.shift()

    if (node === undefined) {
      break
    }

    if (visited.has(node.id)) {
      continue
    }

    visited.add(node.id)
    sorted.push(node)

    for (const targetId of outgoing.get(node.id) ?? []) {
      const remaining = (indegree.get(targetId) ?? 0) - 1
      indegree.set(targetId, remaining)

      if (remaining === 0 && !visited.has(targetId)) {
        const target = blockMap.get(targetId)

        if (target !== undefined) {
          ready.push(target)
        }
      }
    }

    ready.sort((a, b) => compareAbsolutePosition(a, b, folderMap))
  }

  const remaining = blocks
    .filter((block) => !visited.has(block.id))
    .sort((a, b) => compareAbsolutePosition(a, b, folderMap))
  sorted.push(...remaining)

  const groups: ExportGroup[] = folderNodes.map((folder) => ({
    folder,
    blocks: [],
  }))
  const groupByFolder = new Map<string, ExportGroup>()

  for (const group of groups) {
    if (group.folder !== null) {
      groupByFolder.set(group.folder.id, group)
    }
  }

  const noFolder: ExportBlock[] = []
  const topological: ExportBlock[] = []

  sorted.forEach((node, index) => {
    const folder =
      node.parentId === undefined ? undefined : folderMap.get(node.parentId)
    const block: ExportBlock = {
      node,
      folder: folder ?? null,
      order: index + 1,
    }

    topological.push(block)

    if (folder === undefined) {
      noFolder.push(block)
    } else {
      groupByFolder.get(folder.id)?.blocks.push(block)
    }
  })

  if (noFolder.length > 0) {
    groups.push({ folder: null, blocks: noFolder })
  }

  return { folders: folderNodes, groups, topological }
}
