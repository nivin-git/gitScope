import type { GithubRepo, GithubUser } from '../types'

const API = 'https://api.github.com'
export interface RawProfile { user: GithubUser; repos: GithubRepo[] }

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (response.status === 404) throw new Error('We couldn’t find that GitHub user. Check the username and try again.')
  if (response.status === 403 || response.status === 429) throw new Error('GitHub API rate limit reached. Please wait a minute and try again.')
  if (!response.ok) throw new Error(`GitHub request failed (${response.status}). Please try again.`)
  return response.json() as Promise<T>
}

// Unauthenticated GitHub requests are limited to 60/hour, so lookups are cached for the session
// (re-opening a profile or re-running a comparison is free) and in-flight lookups are shared.
const cache = new Map<string, Promise<RawProfile>>()

export function getProfile(username: string): Promise<RawProfile> {
  const key = username.toLowerCase()
  const hit = cache.get(key)
  if (hit) return hit
  const pending = Promise.all([
    request<GithubUser>(`/users/${encodeURIComponent(username)}`),
    request<GithubRepo[]>(`/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`),
  ]).then(([user, repos]) => ({ user, repos: repos.filter(repo => !repo.private) }))
  cache.set(key, pending)
  pending.catch(() => cache.delete(key)) // never cache failures
  return pending
}
