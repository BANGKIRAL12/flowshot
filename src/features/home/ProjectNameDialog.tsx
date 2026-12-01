import { useEffect, useId, useRef, useState } from 'react'

import { Dialog } from '@/app/Dialog'
import { strings } from '@/lib/strings'

import { primaryButtonClass, secondaryButtonClass } from './ui'

type ProjectNameDialogProps = {
  open: boolean
  mode: 'buat' | 'ganti'
  initialName: string
  busy: boolean
  onClose: () => void
  onSubmit: (name: string) => void
}

export function ProjectNameDialog({
  open,
  mode,
  initialName,
  busy,
  onClose,
  onSubmit,
}: ProjectNameDialogProps) {
  const inputId = useId()
  const formId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(initialName)

  useEffect(() => {
    if (open) {
      setName(initialName)
    }
  }, [open, initialName])

  const title =
    mode === 'buat' ? strings.beranda.dialogNama.buatJudul : strings.beranda.dialogNama.gantiJudul
  const submitLabel =
    mode === 'buat' ? strings.beranda.dialogNama.buat : strings.common.simpan

  return (
    <Dialog
      open={open}
      title={title}
      onClose={onClose}
      initialFocusRef={inputRef}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={secondaryButtonClass}
          >
            {strings.common.batal}
          </button>
          <button type="submit" form={formId} disabled={busy} className={primaryButtonClass}>
            {busy ? strings.common.menyimpan : submitLabel}
          </button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault()

          if (!busy) {
            onSubmit(name)
          }
        }}
        className="space-y-2"
      >
        <label htmlFor={inputId} className="block text-xs font-medium text-text">
          {strings.beranda.dialogNama.label}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          value={name}
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
          placeholder={strings.beranda.dialogNama.placeholder}
          className="w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text transition-colors placeholder:text-text-muted focus-visible:border-primary"
        />
        <p className="text-xs text-text-muted">{strings.beranda.dialogNama.petunjuk}</p>
      </form>
    </Dialog>
  )
}
