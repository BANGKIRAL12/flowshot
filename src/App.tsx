import { NotFoundPage } from '@/app/NotFoundPage'
import { PwaUpdate } from '@/app/PwaUpdate'
import { ToastProvider } from '@/app/Toast'
import { useHashRoute } from '@/app/router'
import { EditorPage } from '@/features/canvas/EditorPage'
import { HomePage } from '@/features/home/HomePage'

export default function App() {
  const route = useHashRoute()

  return (
    <ToastProvider>
      <PwaUpdate />
      {route.name === 'beranda' ? <HomePage /> : null}
      {route.name === 'editor' ? <EditorPage projectId={route.projectId} /> : null}
      {route.name === 'tidak-ditemukan' ? <NotFoundPage /> : null}
    </ToastProvider>
  )
}
