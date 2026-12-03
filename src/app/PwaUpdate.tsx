import { useCallback, useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

import { useToast } from '@/app/Toast'
import { strings } from '@/lib/strings'

export function PwaUpdate() {
  const { showToast } = useToast()
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  const muatUlang = useCallback(() => {
    void updateServiceWorker(true)
  }, [updateServiceWorker])

  useEffect(() => {
    if (!needRefresh) {
      return
    }

    showToast(strings.pwa.versiBaru, 'info', {
      label: strings.pwa.muatUlang,
      onClick: muatUlang,
    })
  }, [needRefresh, showToast, muatUlang])

  return null
}
