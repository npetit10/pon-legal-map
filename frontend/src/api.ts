import { useEffect, useState } from 'react'

export async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`/api${path}`)
  if (!response.ok) throw new Error(`API returned ${response.status} for ${path}`)
  return (await response.json()) as T
}

type Result<T> = { path: string; data?: T; error?: string }

/** Fetch a path from the API. Pass null to fetch nothing. */
export function useApi<T>(path: string | null) {
  const [result, setResult] = useState<Result<T> | null>(null)

  useEffect(() => {
    if (path === null) return
    // If the path changes (or the component leaves) before the answer arrives,
    // ignore that answer instead of showing stale data.
    let cancelled = false
    getJson<T>(path).then(
      (data) => {
        if (!cancelled) setResult({ path, data })
      },
      (err: Error) => {
        if (!cancelled) setResult({ path, error: err.message })
      },
    )
    return () => {
      cancelled = true
    }
  }, [path])

  const current = path !== null && result?.path === path ? result : null
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: path !== null && current === null,
  }
}
