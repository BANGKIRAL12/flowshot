import type { XYPosition } from '@xyflow/react'
import { useCallback } from 'react'

import { useToast } from '@/app/Toast'
import { IMPORT_GAP, SINGLE_NODE_WIDTH } from '@/features/canvas/constants'
import { strings } from '@/lib/strings'
import { useProjectStore } from '@/store/projectStore'
import { ImportError, importImage } from './image'

export type ImageImportTarget = {
  position: XYPosition
  nodeId?: string
  replace?: boolean
}

export function useImageImport(): (files: File[], target: ImageImportTarget) => Promise<void> {
  const { showToast } = useToast()

  return useCallback(
    async (files, target) => {
      const projectId = useProjectStore.getState().projectId

      if (projectId === null || files.length === 0) {
        return
      }

      const imported = []

      for (const file of files) {
        try {
          imported.push(await importImage(file, projectId))
        } catch (error) {
          if (error instanceof ImportError) {
            if (error.code === 'UNSUPPORTED') {
              showToast(strings.impor.formatTidakDidukung, 'galat')
            } else if (error.code === 'TOO_LARGE') {
              showToast(strings.impor.terlaluBesar(file.name), 'galat')
            } else {
              showToast(strings.impor.gagalDibaca(file.name), 'galat')
            }
          } else {
            showToast(strings.impor.gagalImpor(file.name), 'galat')
          }
        }
      }

      if (imported.length === 0) {
        return
      }

      const state = useProjectStore.getState()
      const targetNode =
        target.nodeId === undefined
          ? undefined
          : state.nodes.find((node) => node.id === target.nodeId)

      if (targetNode !== undefined && targetNode.type === 'flow') {
        useProjectStore
          .getState()
          .addFlowSteps(
            targetNode.id,
            imported.map((asset) => asset.id),
          )
        return
      }

      let remaining = imported
      let start = target.position

      if (targetNode !== undefined && targetNode.type === 'single') {
        const isReplace = target.replace === true
        const isEmpty = targetNode.data.assetId === null

        if ((isReplace || isEmpty) && remaining.length > 0) {
          const [first, ...rest] = remaining
          useProjectStore.getState().updateSingleData(targetNode.id, {
            assetId: first.id,
            mediaKind: 'image',
            frameAssetIds: [],
          })
          remaining = rest
        }

        start = {
          x: targetNode.position.x + SINGLE_NODE_WIDTH + IMPORT_GAP,
          y: targetNode.position.y,
        }
      }

      remaining.forEach((asset, index) => {
        useProjectStore.getState().addSingleNode(
          {
            x: start.x + index * (SINGLE_NODE_WIDTH + IMPORT_GAP),
            y: start.y,
          },
          { assetId: asset.id, mediaKind: 'image' },
        )
      })
    },
    [showToast],
  )
}
