export interface GithubUser {
  login: string; name: string | null; avatar_url: string; bio: string | null;
  html_url: string; location: string | null; company: string | null; blog: string | null;
  public_repos: number; followers: number; following: number; created_at: string;
}
export interface GithubRepo {
  id: number; name: string; description: string | null; html_url: string;
  stargazers_count: number; forks_count: number; language: string | null;
  updated_at: string; pushed_at: string | null; topics: string[]; fork: boolean; private: boolean;
  archived: boolean; homepage: string | null; license: { spdx_id: string | null; name: string } | null;
}
export interface LanguageStat { name: string; value: number; color: string }

export type DimensionKey = 'impact' | 'community' | 'activity' | 'craft' | 'diversity' | 'longevity'
export interface ScoreDimension {
  key: DimensionKey; label: string; weight: number
  value: number   // 0-100 raw dimension strength
  points: number  // weighted contribution to the total
  detail: string  // human-readable evidence
}
export interface TierInfo { label: string; blurb: string; color: string }
export interface DeveloperScore {
  total: number; tier: TierInfo; dimensions: ScoreDimension[]
  strengths: string[]; growth: string[]
}
export interface Analysis {
  user: GithubUser; repos: GithubRepo[]; languages: LanguageStat[]
  totalStars: number; totalForks: number; activeRepos: number; accountYears: number
  score: DeveloperScore
}
