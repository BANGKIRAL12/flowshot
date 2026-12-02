import { Dialog } from '@/app/Dialog'
import { ThemeToggle } from '@/app/ThemeToggle'
import { strings } from '@/lib/strings'
import { useUiStore } from '@/store/uiStore'

type SettingsDialogProps = {
  open: boolean
  onClose: () => void
}

type ToggleRowProps = {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}

function ToggleRow({ label, checked, onChange }: ToggleRowProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-[10px] border border-border bg-surface-2 px-3 py-2.5 text-sm text-text">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 cursor-pointer accent-primary"
      />
    </label>
  )
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const showGrid = useUiStore((state) => state.showGrid)
  const snapToGrid = useUiStore((state) => state.snapToGrid)
  const showMinimap = useUiStore((state) => state.showMinimap)
  const setShowGrid = useUiStore((state) => state.setShowGrid)
  const setSnapToGrid = useUiStore((state) => state.setSnapToGrid)
  const setShowMinimap = useUiStore((state) => state.setShowMinimap)

  return (
    <Dialog
      open={open}
      title={strings.pengaturan.judul}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-[10px] bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-opacity hover:opacity-90"
        >
          {strings.pengaturan.tutup}
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-text-muted">
            {strings.pengaturan.tema}
          </span>
          <ThemeToggle />
        </div>

        <div className="flex flex-col gap-2">
          <ToggleRow
            label={strings.pengaturan.tampilGrid}
            checked={showGrid}
            onChange={setShowGrid}
          />
          <ToggleRow
            label={strings.pengaturan.snap}
            checked={snapToGrid}
            onChange={setSnapToGrid}
          />
          <ToggleRow
            label={strings.pengaturan.tampilMinimap}
            checked={showMinimap}
            onChange={setShowMinimap}
          />
        </div>
      </div>
    </Dialog>
  )
}
