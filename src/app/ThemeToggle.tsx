import { Monitor, Moon, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { strings } from '@/lib/strings'

import { applyTheme, getStoredTheme, type ThemeMode } from './theme'

type ThemeOption = {
  value: ThemeMode
  label: string
  Icon: LucideIcon
}

const options: readonly ThemeOption[] = [
  { value: 'light', label: strings.tema.terang, Icon: Sun },
  { value: 'dark', label: strings.tema.gelap, Icon: Moon },
  { value: 'system', label: strings.tema.ikutiSistem, Icon: Monitor },
]

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(getStoredTheme)

  useEffect(() => {
    applyTheme(mode)

    if (mode !== 'system') {
      return
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = () => {
      applyTheme('system')
    }

    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [mode])

  return (
    <div
      role="group"
      aria-label={strings.tema.label}
      className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-surface-2 p-[3px]"
    >
      {options.map(({ value, label, Icon }) => {
        const active = mode === value

        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            title={label}
            onClick={() => setMode(value)}
            className={[
              'inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors',
              active ? 'bg-surface text-text shadow-sm' : 'text-text-muted hover:text-text',
            ].join(' ')}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
