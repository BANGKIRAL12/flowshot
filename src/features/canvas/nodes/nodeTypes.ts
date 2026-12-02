import type { NodeTypes } from '@xyflow/react'

import { FlowNode } from './FlowNode'
import { SingleNode } from './SingleNode'

export const nodeTypes = {
  single: SingleNode,
  flow: FlowNode,
} satisfies NodeTypes
