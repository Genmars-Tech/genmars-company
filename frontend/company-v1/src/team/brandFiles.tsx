import { useEffect, useRef, useState, type ImgHTMLAttributes, type ReactNode } from 'react'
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

/** The file as an in-memory URL, once it has arrived. Waits while `enabled` is false. */
function useBrandImage(path: string, enabled = true) {
  const [src, setSrc] = useState<string>()

  useEffect(() => {
    if (!enabled) return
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
  }, [path, enabled])

  return src
}

export function AuthImg({ path, loading, ...rest }: { path: string } & ImgHTMLAttributes<HTMLImageElement>) {
  const placeholder = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(loading !== 'lazy')
  const src = useBrandImage(path, near)

  // The browser's own lazy loading can't help here because we fetch the file ourselves.
  useEffect(() => {
    if (near || !placeholder.current) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '300px' })
    observer.observe(placeholder.current)
    return () => observer.disconnect()
  }, [near])

  return src ? <img src={src} {...rest} /> : <span ref={placeholder} className="bk-img-loading" aria-hidden="true" />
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

// Nothing is fetched until someone presses play. The video then streams from a short-lived signed
// link, so it starts once the first part arrives instead of after the whole file.
export function AuthVideo({ path, poster, label }: { path: string; poster: string; label: string }) {
  const [src, setSrc] = useState<string>()
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const posterSrc = useBrandImage(poster)

  const play = async () => {
    setState('loading')
    try {
      const res = await authFetch(`/api/v1/team/brand-link/${path}`)
      if (!res.ok) throw new Error(String(res.status))
      const { url } = (await res.json()) as { url: string }
      // the link only works on the server that signed it
      setSrc(new URL(url, res.url).href)
      setState('idle')
    } catch {
      setState('error')
    }
  }

  const failed = () => {
    setSrc(undefined)
    setState('error')
  }

  if (src) {
    return (
      <video
        className="bk-video-media"
        src={src}
        poster={posterSrc}
        controls
        autoPlay
        playsInline
        aria-label={label}
        onPlay={(e) => pauseOthers(e.currentTarget)}
        onError={failed}
      />
    )
  }

  return (
    <button type="button" className="bk-video-play" onClick={play} disabled={state === 'loading'} aria-label={`Play ${label}`}>
      {posterSrc ? <img className="bk-video-media" src={posterSrc} alt="" /> : <span className="bk-img-loading" aria-hidden="true" />}
      <span className="bk-video-badge" role="status">
        {state === 'loading' ? 'Loading…' : state === 'error' ? 'Couldn’t load. Try again' : 'Play'}
      </span>
    </button>
  )
}

// Two soundtracks at once is noise, and they'd compete for the same connection.
function pauseOthers(current: HTMLVideoElement) {
  document.querySelectorAll<HTMLVideoElement>('video.bk-video-media').forEach((v) => {
    if (v !== current) v.pause()
  })
}
