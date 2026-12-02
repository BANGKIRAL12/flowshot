import { useCallback, useEffect, useRef } from 'react'

import { useToast } from '@/app/Toast'
import { saveDoc } from '@/db/repo'
import { strings } from '@/lib/strings'
import { isQuotaExceededError, shouldWarnLowQuota } from '@/lib/storage'
import { buildProjectDoc, useProjectStore } from '@/store/projectStore'

const AUTOSAVE_DELAY_MS = 800

export function useAutosave(projectId: string | null): void {
  const { showToast } = useToast()
  const storeProjectId = useProjectStore((state) => state.projectId)
  const loadStatus = useProjectStore((state) => state.loadStatus)
  const revision = useProjectStore((state) => state.revision)
  const activeProjectId = useRef(projectId)
  const savedRevision = useRef(0)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    activeProjectId.current = projectId
    savedRevision.current = 0
    saveQueue.current = Promise.resolve()
  }, [projectId])

  const persist = useCallback(() => {
    const run = async () => {
      const state = useProjectStore.getState()

      if (
        activeProjectId.current === null ||
        state.projectId !== activeProjectId.current ||
        state.loadStatus !== 'siap'
      ) {
        return
      }

      if (state.revision === savedRevision.current) {
        return
      }

      const revisionToSave = state.revision
      const doc = buildProjectDoc(state)

      if (doc === null) {
        return
      }

      useProjectStore.getState().setSaveStatus('menyimpan')

      try {
        await saveDoc(doc.projectId, doc)

        if (useProjectStore.getState().projectId !== doc.projectId) {
          return
        }

        savedRevision.current = revisionToSave

        const latest = useProjectStore.getState()

        if (latest.revision === revisionToSave) {
          latest.setSaveStatus('tersimpan')
        }

        void shouldWarnLowQuota().then((warn) => {
          if (warn) {
            showToast(strings.editor.toast.kuotaMenipis, 'galat')
          }
        })
      } catch (error) {
        const latest = useProjectStore.getState()

        if (latest.projectId !== doc.projectId) {
          return
        }

        latest.setSaveStatus('gagal')
        showToast(
          isQuotaExceededError(error)
            ? strings.editor.toast.penyimpananPenuh
            : strings.editor.toast.simpanGagal,
          'galat',
        )
      }
    }

    const next = saveQueue.current.then(run, run)
    saveQueue.current = next
    return next
  }, [showToast])

  useEffect(() => {
    if (
      projectId === null ||
      storeProjectId !== projectId ||
      loadStatus !== 'siap' ||
      revision === 0
    ) {
      return
    }

    const timer = setTimeout(() => {
      void persist()
    }, AUTOSAVE_DELAY_MS)

    return () => clearTimeout(timer)
  }, [projectId, storeProjectId, loadStatus, revision, persist])

  useEffect(() => {
    const flush = () => {
      void persist()
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flush()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pagehide', flush)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [persist])
}
