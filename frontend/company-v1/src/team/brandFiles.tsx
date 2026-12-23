import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from 'react'
import { authFetch } from '../auth/session'

// Brand files are served by the API to signed-in staff only, so they're fetched with the
// user's token and shown or saved from in-memory blobs rather than plain links.
const base = '/api/v1/team/brand/'
const fetchBrandFile = (path: string) => authFetch(base + path, { file: true })

function downloadError(status?: number) {
  if (status === 401 || status === 403) return 'Please sign in again to download this file.'
  if (status === 404) return 'This file isn’t on the server yet. The backend may need updating.'
  return 'The download was interrupted. Check your connection and try again.'
}

export function AuthImg({ path, ...rest }: { path: string } & ImgHTMLAttributes<HTMLImageElement>) {
  const [src, setSrc] = useState<string>()

  useEffect(() => {
    let url: string | undefined
    let cancelled = false
    fetchBrandFile(path)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (blob && !cancelled) {
          url = URL.createObjectURL(blob)
          setSrc(url)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [path])

  return src ? <img src={src} {...rest} /> : <span className="bk-img-loading" aria-hidden="true" />
}

export function DownloadLink({ path, className, children }: { path: string; className?: string; children: ReactNode }) {
  const [busy, setBusy] = useState(false)

  const download = async () => {
    setBusy(true)
    let status: number | undefined
    try {
      const res = await fetchBrandFile(`${path}?download=1`)
      status = res.status
      if (!res.ok) throw new Error(String(status))
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = path.split('/').pop() ?? 'download'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      window.alert(downloadError(status))
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" className={className ?? 'bk-file'} onClick={download} disabled={busy} aria-busy={busy}>
      {busy && typeof children === 'string' ? 'Downloading…' : children}
    </button>
  )
}

// Videos are several megabytes, so nothing is fetched until someone presses play.
export function AuthVideo({ path, poster, label }: { path: string; poster: string; label: string }) {
  const [src, setSrc] = useState<string>()
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')

  useEffect(() => {
    if (!src) return
    return () => URL.revokeObjectURL(src)
  }, [src])

  const play = async () => {
    setState('loading')
    try {
      const res = await fetchBrandFile(path)
      if (!res.ok) throw new Error(String(res.status))
      setSrc(URL.createObjectURL(await res.blob()))
      setState('idle')
    } catch {
      setState('error')
    }
  }

  if (src) return <video className="bk-video-media" src={src} controls autoPlay playsInline aria-label={label} />

  return (
    <button type="button" className="bk-video-play" onClick={play} disabled={state === 'loading'} aria-label={`Play ${label}`}>
      <AuthImg className="bk-video-media" path={poster} alt="" loading="lazy" />
      <span className="bk-video-badge" role="status">
        {state === 'loading' ? 'Loading…' : state === 'error' ? 'Couldn’t load. Try again' : 'Play'}
      </span>
    </button>
  )
}
