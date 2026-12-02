import type { XYPosition } from '@xyflow/react'
import { useCallback } from 'react'

import { useToast } from '@/app/Toast'
import { IMPORT_GAP, SINGLE_NODE_WIDTH } from '@/features/canvas/constants'
import { strings } from '@/lib/strings'
import { isQuotaExceededError } from '@/lib/storage'
import { useProjectStore } from '@/store/projectStore'
import type { Asset, SingleMediaKind } from '@/types/model'
import { ImportError, importImage } from './image'
import { importVideo, isVideoFile } from './video'

export type ImageImportTarget = {
  position: XYPosition
  nodeId?: string
  replace?: boolean
}

type ImportedMedia = {
  asset: Asset
  mediaKind: SingleMediaKind
  frameAssetIds: string[]
}

function sortFrameAssetIds(frames: Asset[]): string[] {
  return [...frames]
    .sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))
    .map((frame) => frame.id)
}

export function useImageImport(): (files: File[], target: ImageImportTarget) => Promise<void> {
  const { showToast } = useToast()

  return useCallback(
    async (files, target) => {
      const projectId = useProjectStore.getState().projectId

      if (projectId === null || files.length === 0) {
        return
      }

      const state = useProjectStore.getState()
      const targetNode =
        target.nodeId === undefined
          ? undefined
          : state.nodes.find((node) => node.id === target.nodeId)
      const filesForImport = files.filter((file) => {
        if (targetNode?.type === 'flow' && isVideoFile(file)) {
          showToast(strings.impor.videoHanyaBlockTunggal, 'galat')
          return false
        }

        return true
      })

      if (filesForImport.length === 0) {
        return
      }

      const imported: ImportedMedia[] = []

      for (const file of filesForImport) {
        try {
          if (isVideoFile(file)) {
            const result = await importVideo(file, projectId)
            imported.push({
              asset: result.asset,
              mediaKind: 'video',
              frameAssetIds: sortFrameAssetIds(result.frames),
            })
          } else {
            const asset = await importImage(file, projectId)
            imported.push({ asset, mediaKind: 'image', frameAssetIds: [] })
          }
        } catch (error) {
          if (isQuotaExceededError(error)) {
            useProjectStore.getState().setSaveStatus('gagal')
            showToast(strings.editor.toast.penyimpananPenuh, 'galat')
          } else if (error instanceof ImportError) {
            if (error.code === 'UNSUPPORTED') {
              showToast(strings.impor.formatTidakDidukung, 'galat')
            } else if (error.code === 'TOO_LARGE') {
              showToast(strings.impor.terlaluBesar(error.fileName), 'galat')
            } else if (error.code === 'VIDEO_TOO_LARGE') {
              showToast(strings.impor.videoTerlaluBesar(error.fileName), 'galat')
            } else if (error.code === 'VIDEO_DECODE_FAILED') {
              showToast(strings.impor.videoTidakDapatDibaca, 'galat')
            } else {
              showToast(strings.impor.gagalDibaca(error.fileName), 'galat')
            }
          } else {
            showToast(strings.impor.gagalImpor(file.name), 'galat')
          }
        }
      }

      if (imported.length === 0) {
        return
      }

      if (targetNode !== undefined && targetNode.type === 'flow') {
        useProjectStore
          .getState()
          .addFlowSteps(
            targetNode.id,
            imported.map((item) => item.asset.id),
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
            assetId: first.asset.id,
            mediaKind: first.mediaKind,
            frameAssetIds: first.frameAssetIds,
          })
          remaining = rest
        }

        start = {
          x: targetNode.position.x + SINGLE_NODE_WIDTH + IMPORT_GAP,
          y: targetNode.position.y,
        }
      }

      remaining.forEach((item, index) => {
        useProjectStore.getState().addSingleNode(
          {
            x: start.x + index * (SINGLE_NODE_WIDTH + IMPORT_GAP),
            y: start.y,
          },
          {
            assetId: item.asset.id,
            mediaKind: item.mediaKind,
            frameAssetIds: item.frameAssetIds,
          },
        )
      })
    },
    [showToast],
  )
}
