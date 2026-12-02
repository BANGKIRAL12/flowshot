import type { NodeTypes } from '@xyflow/react'

import { FlowNode } from './FlowNode'
import { FolderNode } from './FolderNode'
import { SingleNode } from './SingleNode'

export const nodeTypes = {
  folder: FolderNode,
  single: SingleNode,
  flow: FlowNode,
} satisfies NodeTypes
