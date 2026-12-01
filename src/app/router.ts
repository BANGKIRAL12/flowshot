import { useEffect, useState } from 'react'

export type Route =
  | { name: 'beranda' }
  | { name: 'editor'; projectId: string }
  | { name: 'tidak-ditemukan'; path: string }

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/'
  const editorMatch = /^\/p\/([^/?#]+)\/?$/.exec(path)

  if (path === '/' || path === '') {
    return { name: 'beranda' }
  }

  if (editorMatch) {
    try {
      return { name: 'editor', projectId: decodeURIComponent(editorMatch[1]) }
    } catch {
      return { name: 'tidak-ditemukan', path }
    }
  }

  return { name: 'tidak-ditemukan', path }
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))

  useEffect(() => {
    const handleChange = () => {
      setRoute(parseRoute(window.location.hash))
    }

    window.addEventListener('hashchange', handleChange)
    return () => window.removeEventListener('hashchange', handleChange)
  }, [])

  return route
}

export function navigate(path: string) {
  window.location.hash = path
}
