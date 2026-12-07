import type { Analysis, DeveloperScore, DimensionKey, GithubRepo, GithubUser, LanguageStat, ScoreDimension, TierInfo } from '../types'

export const palette = ['#7c6cf0', '#25b8a5', '#f3a64a', '#ed6d91', '#5595e8', '#8c70cf', '#7b899c']
export const formatNumber = (value: number) => new Intl.NumberFormat('en', { notation: value > 9999 ? 'compact' : 'standard' }).format(value)
export const relativeDate = (date: string) => {
  const days = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000))
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days} days ago`
  if (days < 365) return `${Math.floor(days / 30)} months ago`
  return `${Math.floor(days / 365)} years ago`
}
export const languageStats = (repos: GithubRepo[]): LanguageStat[] => {
  const counts: Record<string, number> = {}
  repos.forEach(repo => { if (repo.language) counts[repo.language] = (counts[repo.language] || 0) + 1 })
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([name, value], index) => ({ name, value, color: palette[index % palette.length] }))
}

/* ---------- Developer Intelligence Score ----------
 * A transparent 0-100 score built only from public GitHub data. Six dimensions, each 0-100,
 * combined with fixed weights. Counts that span orders of magnitude (stars, followers) use a
 * log scale so one viral repo does not drown out everything else.
 */
const WEIGHTS: Record<DimensionKey, number> = { impact: 30, activity: 15, community: 15, craft: 15, longevity: 15, diversity: 10 }
const LABELS: Record<DimensionKey, string> = {
  impact: 'Impact', activity: 'Activity', community: 'Community', craft: 'Craft', longevity: 'Experience', diversity: 'Versatility',
}
const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n))
const logScale = (value: number, cap: number, curve = 1.25) =>
  clamp(Math.pow(Math.log10(1 + Math.max(0, value)) / Math.log10(1 + cap), curve) * 100)
const daysSince = (date: string | null) => date ? Math.max(0, (Date.now() - new Date(date).getTime()) / 86400000) : Infinity

const STRENGTH: Record<DimensionKey, string> = {
  impact: 'Original projects earn real stars and forks.',
  activity: 'Actively shipping, with fresh pushes across several repositories.',
  community: 'A sizeable following signals genuine reach.',
  craft: 'Repositories are described, tagged and licensed.',
  longevity: 'A long track record on GitHub.',
  diversity: 'Works comfortably across a broad language toolkit.',
}
const GROWTH: Record<DimensionKey, string> = {
  impact: 'Give your best project a strong README and a demo to grow stars.',
  activity: 'Push small changes regularly to keep the profile fresh.',
  community: 'Share work publicly and engage with other maintainers.',
  craft: 'Add a description, topics and a license to your repositories.',
  longevity: 'Keep building; consistent history compounds over time.',
  diversity: 'Try another language or ecosystem to broaden your range.',
}

export function tierFor(total: number): TierInfo {
  if (total >= 80) return { label: 'Elite', blurb: 'Top-tier public footprint', color: '#f3a64a' }
  if (total >= 65) return { label: 'Expert', blurb: 'Strong, proven builder', color: '#7c6cf0' }
  if (total >= 45) return { label: 'Established', blurb: 'Solid and consistent contributor', color: '#25b8a5' }
  if (total >= 25) return { label: 'Rising', blurb: 'Momentum is building', color: '#5595e8' }
  return { label: 'Emerging', blurb: 'Early in the journey', color: '#7b899c' }
}

export function computeScore(user: GithubUser, repos: GithubRepo[]): DeveloperScore {
  const own = repos.filter(repo => !repo.fork)
  const stars = own.reduce((s, r) => s + r.stargazers_count, 0)
  const forks = own.reduce((s, r) => s + r.forks_count, 0)
  const years = daysSince(user.created_at) / 365

  // Impact: traction on original work (forks count double: someone built on it).
  const impact = logScale(stars + forks * 2, 50000)

  // Activity: how recently and how widely code is being pushed.
  const pushDays = own.map(r => daysSince(r.pushed_at || r.updated_at))
  const latest = pushDays.length ? Math.min(...pushDays) : Infinity
  const recent90 = pushDays.filter(d => d <= 90).length
  const recency = latest <= 14 ? 100 : latest <= 30 ? 85 : latest <= 90 ? 65 : latest <= 180 ? 40 : latest <= 365 ? 20 : 5
  const activity = pushDays.length ? clamp(recency * 0.6 + Math.min(1, recent90 / 6) * 40) : 0

  // Community: audience size.
  const community = logScale(user.followers, 20000)

  // Craft: documentation hygiene on active original repos.
  const live = own.filter(r => !r.archived)
  const craftBase = live.length || 1
  const pct = (fn: (r: GithubRepo) => boolean) => live.filter(fn).length / craftBase
  const described = pct(r => !!r.description?.trim()), tagged = pct(r => r.topics.length > 0)
  const licensed = pct(r => !!r.license), hosted = pct(r => !!r.homepage)
  const craft = live.length ? clamp((described * 40 + licensed * 25 + tagged * 20 + hosted * 15)) : 0

  // Versatility: breadth of languages across original work.
  const langCounts: Record<string, number> = {}
  own.forEach(r => { if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1 })
  const langNames = Object.keys(langCounts)
  const diversity = clamp(Math.min(1, langNames.length / 6) * 100)
  const topLang = langNames.sort((a, b) => langCounts[b] - langCounts[a])[0]
  const topShare = topLang ? Math.round((langCounts[topLang] / Math.max(1, own.filter(r => r.language).length)) * 100) : 0

  // Experience: tenure plus volume of original work.
  const longevity = clamp(Math.min(1, years / 10) * 60 + Math.min(1, own.length / 40) * 40)

  const raw: Record<DimensionKey, { value: number; detail: string }> = {
    impact: { value: impact, detail: `${stars.toLocaleString('en')} stars and ${forks.toLocaleString('en')} forks on original repositories` },
    activity: { value: activity, detail: pushDays.length ? `${recent90} original repo${recent90 === 1 ? '' : 's'} pushed in the last 90 days` : 'No original repositories yet' },
    community: { value: community, detail: `${user.followers.toLocaleString('en')} followers` },
    craft: { value: craft, detail: live.length ? `${Math.round(described * 100)}% described, ${Math.round(licensed * 100)}% licensed, ${Math.round(tagged * 100)}% tagged` : 'No active original repositories to assess' },
    longevity: { value: longevity, detail: `${years.toFixed(1)} years on GitHub, ${own.length} original repositories` },
    diversity: { value: diversity, detail: langNames.length ? `${langNames.length} language${langNames.length === 1 ? '' : 's'}, led by ${topLang} (${topShare}%)` : 'No language data' },
  }
  const dimensions: ScoreDimension[] = (Object.keys(WEIGHTS) as DimensionKey[]).map(key => ({
    key, label: LABELS[key], weight: WEIGHTS[key],
    value: Math.round(raw[key].value), points: (raw[key].value * WEIGHTS[key]) / 100, detail: raw[key].detail,
  }))
  const total = Math.round(dimensions.reduce((s, d) => s + d.points, 0))
  const ranked = [...dimensions].sort((a, b) => b.value - a.value)
  return {
    total, tier: tierFor(total), dimensions,
    strengths: ranked.filter(d => d.value >= 60).slice(0, 2).map(d => STRENGTH[d.key]),
    growth: [...ranked].reverse().filter(d => d.value < 60).slice(0, 2).map(d => GROWTH[d.key]),
  }
}

export function analyze(user: GithubUser, repos: GithubRepo[]): Analysis {
  return {
    user, repos, languages: languageStats(repos),
    totalStars: repos.reduce((s, r) => s + r.stargazers_count, 0),
    totalForks: repos.reduce((s, r) => s + r.forks_count, 0),
    activeRepos: repos.filter(r => !r.fork && daysSince(r.pushed_at || r.updated_at) <= 90).length,
    accountYears: Math.round((daysSince(user.created_at) / 365) * 10) / 10,
    score: computeScore(user, repos),
  }
}
