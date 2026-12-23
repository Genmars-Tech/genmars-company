/*
 * Load a lazy chunk, and cope with a site update in between: a page opened
 * before a deploy still asks for the old file names, which no longer exist.
 * Try once more, then reload the page once so it picks up the new files.
 */
const KEY = 'genmars.chunk-reload'

export async function loadChunk<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load()
  } catch {
    try {
      return await load()
    } catch (err) {
      const last = Number(sessionStorage.getItem(KEY) || 0)
      if (Date.now() - last > 60_000) {
        sessionStorage.setItem(KEY, String(Date.now()))
        window.location.reload()
      }
      throw err
    }
  }
}
