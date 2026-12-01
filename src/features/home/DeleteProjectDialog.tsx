import { useRef } from 'react'

import { Dialog } from '@/app/Dialog'
import { strings } from '@/lib/strings'
import type { Project } from '@/types/model'

import { dangerButtonClass, secondaryButtonClass } from './ui'

type DeleteProjectDialogProps = {
  project: Project | null
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteProjectDialog({
  project,
  busy,
  onCancel,
  onConfirm,
}: DeleteProjectDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const displayName =
    project && project.name.trim().length > 0 ? project.name : strings.beranda.tanpaNama

  return (
    <Dialog
      open={project !== null}
      title={strings.beranda.dialogHapus.judul}
      onClose={onCancel}
      initialFocusRef={cancelRef}
      footer={
        <>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={secondaryButtonClass}
          >
            {strings.common.batal}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={dangerButtonClass}
          >
            {busy ? strings.common.menghapus : strings.beranda.dialogHapus.aksi}
          </button>
        </>
      }
    >
      <p>
        <span className="font-medium text-text">{displayName}</span>{' '}
        {strings.beranda.dialogHapus.pesan}
      </p>
    </Dialog>
  )
}
