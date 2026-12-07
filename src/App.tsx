import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Activity, ArrowDownUp, ArrowUpRight, BookOpen, BriefcaseBusiness, CalendarDays,
  Check, ChevronDown, Code2, ExternalLink, Github, Globe2, LayoutDashboard, Gauge, Scale,
  MapPin, Menu, Search, SlidersHorizontal, Sparkles, Star, Users, X, GitFork, Share2,
  Clock3, Command, LoaderCircle, AlertCircle, Sun, Moon
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getProfile } from './services/githubApi'
import { analyze, formatNumber, palette, relativeDate } from './lib/analysis'
import type { Analysis } from './types'
import ScoreCard from './components/ScoreCard'
import CompareView from './components/CompareView'
import ShareModal from './components/ShareModal'
import { AnimatedNumber } from './components/ui'

type View = 'overview' | 'compare'
const SUGGESTIONS = ['torvalds', 'gaearon', 'sindresorhus', 'tj', 'yyx990803']
const params = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
const START_USER = (params.get('user') || 'torvalds').trim()
const START_VS = (params.get('vs') || '').trim()

export default function App() {
  const [username, setUsername] = useState(START_USER)
  const [query, setQuery] = useState(START_USER)
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sort, setSort] = useState<'updated' | 'stars'>('updated')
  const [filter, setFilter] = useState('All repositories')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [view, setView] = useState<View>(START_VS ? 'compare' : 'overview')
  const [pair, setPair] = useState<[string, string]>([START_VS ? START_USER : '', START_VS])
  const [shareOpen, setShareOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const [darkMode, setDarkMode] = useState(() => {
    try { return localStorage.getItem('gitscope-theme') === 'dark' } catch { return false }
  })

  useEffect(() => {
    try { localStorage.setItem('gitscope-theme', darkMode ? 'dark' : 'light') } catch { /* Storage may be unavailable */ }
  }, [darkMode])

  // Keep the address bar shareable: ?user=name (and &vs=other while comparing)
  useEffect(() => {
    try {
      const next = new URLSearchParams()
      next.set('user', view === 'compare' && pair[0] ? pair[0] : username)
      if (view === 'compare' && pair[1]) next.set('vs', pair[1])
      window.history.replaceState(null, '', `${window.location.pathname}?${next.toString()}`)
    } catch { /* history may be unavailable */ }
  }, [username, view, pair])

  // Press "/" anywhere to jump to search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.key !== '/' || e.metaKey || e.ctrlKey || el?.closest('input, textarea, select, [contenteditable]')) return
      e.preventDefault(); setView('overview'); window.setTimeout(() => searchRef.current?.focus(), 0)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const loadUser = async (name: string) => {
    const clean = name.trim().replace(/^@/, '')
    if (!clean) { setError('Enter a GitHub username to get started.'); return }
    setLoading(true); setError(''); setQuery(clean)
    try {
      const result = await getProfile(clean)
      setAnalysis(analyze(result.user, result.repos)); setUsername(result.user.login); setQuery(result.user.login)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setAnalysis(null)
    } finally { setLoading(false) }
  }
  useEffect(() => { void loadUser(START_USER) }, [])

  const user = analysis?.user ?? null
  const repos = analysis?.repos ?? []
  const stats = analysis?.languages ?? []
  const visibleRepos = useMemo(() => {
    let list = [...repos]
    if (filter === 'Starred projects') list = list.filter(repo => repo.stargazers_count > 0)
    if (filter === 'Forked projects') list = list.filter(repo => repo.fork)
    return list.sort((a, b) => sort === 'stars'
      ? b.stargazers_count - a.stargazers_count
      : new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 8)
  }, [repos, sort, filter])

  const submit = (event: FormEvent) => { event.preventDefault(); void loadUser(query) }
  const joined = user ? new Date(user.created_at).toLocaleDateString('en', { month: 'short', year: 'numeric' }) : ''
  const topLanguage = stats[0]?.name || '—'

  const goTo = (id?: string) => {
    setView('overview'); setMobileOpen(false)
    window.setTimeout(() => id ? document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) : window.scrollTo({ top: 0, behavior: 'smooth' }), 40)
  }
  const openCompare = (first?: string) => {
    setPair(current => [first || current[0] || user?.login || '', current[1]])
    setView('compare'); setMobileOpen(false); window.scrollTo({ top: 0 })
  }

  return <div className={`app-shell${darkMode ? ' dark-mode' : ''}`} data-theme={darkMode ? 'dark' : 'light'}>
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Github size={21} /></div><span>Git<span className="brand-accent">Scope</span></span><button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="nav-list" aria-label="Primary">
        <button className={`nav-item${view === 'overview' ? ' active' : ''}`} onClick={() => goTo()}><LayoutDashboard size={18}/> Overview</button>
        <button className="nav-item" onClick={() => goTo('intelligence')}><Gauge size={18}/> Intelligence <span className="nav-badge">New</span></button>
        <button className={`nav-item${view === 'compare' ? ' active' : ''}`} onClick={() => openCompare()}><Scale size={18}/> Compare <span className="nav-badge">New</span></button>
        <button className="nav-item" onClick={() => goTo('repositories')}><BookOpen size={18}/> Repositories</button>
        <button className="nav-item" onClick={() => goTo('languages')}><Code2 size={18}/> Languages</button>
        <button className="nav-item" onClick={() => goTo('activity')}><Activity size={18}/> Activity</button>
      </nav>
      <div className="sidebar-divider"/>
      <div className="workspace-label">DISCOVER</div>
      <a className="nav-item" href="https://github.com/explore" target="_blank" rel="noreferrer"><Sparkles size={18}/> Explore GitHub <ExternalLink size={13} className="nav-external"/></a>
      <div className="sidebar-bottom">
        <div className="tip-card"><div className="tip-icon"><Command size={17}/></div><strong>Developer tip</strong><p>Press <kbd>/</kbd> anywhere to search a username, or compare two developers head to head.</p></div>
        <div className="sidebar-user"><div className="mini-avatar">GS</div><div><strong>GitScope Explorer</strong><span>Personal workspace</span></div><ChevronDown size={15}/></div>
      </div>
    </aside>
    {mobileOpen && <div className="scrim" onClick={() => setMobileOpen(false)}/>}

    <main className="main-area">
      <header className="topbar">
        <button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={21}/></button>
        <div className="breadcrumb">Workspace <span>/</span> <strong>{view === 'compare' ? 'Compare developers' : 'Profile overview'}</strong></div>
        <div className="topbar-right"><span className="live-dot"/> <span className="live-label">GitHub API connected</span><button className="theme-toggle" type="button" onClick={() => setDarkMode(value => !value)} aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>{darkMode ? <Sun size={17}/> : <Moon size={17}/>}<span>{darkMode ? 'Light' : 'Dark'}</span></button><div className="top-avatar">GS</div></div>
      </header>

      <div className="content">
        <section className="page-heading">
          <div><div className="eyebrow">DEVELOPER INSIGHTS <span className="eyebrow-line"/></div><h1>{view === 'compare' ? 'Developer Comparison' : 'GitHub Profile Explorer'}</h1><p className="page-subtitle">{view === 'compare' ? 'Put two developers head to head across impact, activity and community.' : 'Discover developer profiles, projects and open-source activity.'}</p></div>
          <div className="heading-note"><span className="note-icon"><Sparkles size={15}/></span> Live public GitHub data</div>
        </section>

        {view === 'compare' ? <CompareView pair={pair} onPairChange={setPair} dark={darkMode}/> : <>
        <form className="search-panel" onSubmit={submit}>
          <div className="search-symbol"><Search size={20}/></div>
          <div className="search-field"><label htmlFor="username">GITHUB USERNAME</label><input id="username" ref={searchRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Try a username, e.g. torvalds" autoComplete="off" spellCheck={false}/></div>
          <kbd className="search-hint" aria-hidden="true">/</kbd>
          <button className="search-button" type="submit" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17}/> : <Search size={17}/>} {loading ? 'Searching' : 'Explore profile'}</button>
        </form>
        <div className="suggestion-row" aria-label="Suggested developers"><span>Try</span>{SUGGESTIONS.map(name => <button key={name} type="button" className={name === username ? 'on' : ''} onClick={() => { setQuery(name); void loadUser(name) }}>@{name}</button>)}</div>

        {error && <div className="error-banner"><AlertCircle size={18}/><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={16}/></button></div>}

        {loading && !user ? <ProfileSkeleton/> : user && analysis && <div className={loading ? 'is-loading' : undefined} key={user.login}>
          <section className="profile-card" id="overview">
            <div className="profile-main">
              <img className="profile-avatar" src={user.avatar_url} alt={`${user.login} avatar`}/>
              <div className="profile-copy"><div className="profile-name-row"><h2>{user.name || user.login}</h2><span className="verified"><Check size={12}/> Public profile</span><span className="score-pill" style={{ '--tier': analysis.score.tier.color } as React.CSSProperties}><Gauge size={12}/> {analysis.score.total} · {analysis.score.tier.label}</span></div><a className="handle" href={user.html_url} target="_blank" rel="noreferrer">@{user.login} <ArrowUpRight size={14}/></a><p className="bio">{user.bio || 'No bio has been added to this profile yet.'}</p><div className="profile-meta">{user.location && <span><MapPin size={14}/>{user.location}</span>}{user.company && <span><BriefcaseBusiness size={14}/>{user.company}</span>}{user.blog && <a href={user.blog.startsWith('http') ? user.blog : `https://${user.blog}`} target="_blank" rel="noreferrer"><Globe2 size={14}/>{user.blog.replace(/^https?:\/\//, '')}</a>}<span><CalendarDays size={14}/>Joined {joined}</span></div></div>
            </div>
            <div className="profile-actions">
              <button className="share-button" type="button" onClick={() => setShareOpen(true)}><Share2 size={15}/> Share profile</button>
              <button className="github-button" type="button" onClick={() => openCompare(user.login)}><Scale size={15}/> Compare</button>
              <a className="github-button" href={user.html_url} target="_blank" rel="noreferrer"><Github size={15}/> GitHub <ExternalLink size={12}/></a>
            </div>
          </section>

          <section className="stats-grid">
            <StatCard icon={<BookOpen size={18}/>} label="Public repositories" value={user.public_repos} detail="Public projects" tone="purple"/>
            <StatCard icon={<Star size={18}/>} label="Total stars" value={analysis.totalStars} detail="Across public repos" tone="amber"/>
            <StatCard icon={<GitFork size={18}/>} label="Total forks" value={analysis.totalForks} detail="Community forks" tone="teal"/>
            <StatCard icon={<Users size={18}/>} label="Followers" value={user.followers} detail={`${formatNumber(user.following)} following`} tone="pink"/>
          </section>

          <ScoreCard analysis={analysis} dark={darkMode} onShare={() => setShareOpen(true)}/>

          <section className="dashboard-grid">
            <div className="panel language-panel" id="languages">
              <div className="panel-heading"><div><h3>Language distribution</h3><p>Most used languages across repositories</p></div><span className="panel-icon"><Code2 size={17}/></span></div>
              {stats.length ? <><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={stats} layout="vertical" margin={{top: 4, right: 14, left: 0, bottom: 0}} barCategoryGap={12}><CartesianGrid horizontal={false} stroke={darkMode ? '#30384a' : '#edf0f5'}/><XAxis type="number" hide/><YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={82} tick={{fill: darkMode ? '#aab4c8' : '#65718a',fontSize:12,fontWeight:600}}/><Tooltip cursor={{fill: darkMode ? '#252d3d' : '#f6f7fb'}} contentStyle={{background: darkMode ? '#1c2432' : '#fff',border: darkMode ? '1px solid #354055' : '1px solid #e9ecf3',borderRadius:10,color: darkMode ? '#e7ebf4' : '#303349',fontSize:12}}/><Bar dataKey="value" radius={[0,6,6,0]} barSize={13}>{stats.map(entry => <Cell key={entry.name} fill={entry.color}/>)}</Bar></BarChart></ResponsiveContainer></div><div className="language-legend">{stats.slice(0,4).map(item => <span key={item.name}><i style={{background:item.color}}/>{item.name}<b>{item.value}</b></span>)}</div></> : <EmptyState text="No language data available for this profile."/>}
            </div>
            <div className="panel summary-panel" id="activity">
              <div className="panel-heading"><div><h3>Profile snapshot</h3><p>A quick look at this developer</p></div><span className="panel-icon"><Activity size={17}/></span></div>
              <div className="snapshot-highlight"><div className="snapshot-icon"><Code2 size={19}/></div><div><span>Top language</span><strong>{topLanguage}</strong></div><span className="snapshot-tag">Most used</span></div>
              <div className="snapshot-row"><span><BookOpen size={15}/> Public projects</span><strong>{formatNumber(user.public_repos)}</strong></div>
              <div className="snapshot-row"><span><Users size={15}/> Community</span><strong>{formatNumber(user.followers)} followers</strong></div>
              <div className="snapshot-row"><span><Activity size={15}/> Active repos (90 days)</span><strong>{analysis.activeRepos}</strong></div>
              <div className="snapshot-row"><span><Clock3 size={15}/> Member since</span><strong>{joined}</strong></div>
              <div className="snapshot-footer"><span className="live-dot"/> Updated with live GitHub data</div>
            </div>
          </section>

          <section className="panel repositories-panel" id="repositories">
            <div className="repo-heading"><div><div className="title-with-count"><h3>Repositories</h3><span className="count-pill">{repos.length}</span></div><p>Explore the latest public projects from @{user.login}</p></div><div className="repo-controls"><label className="select-wrap"><SlidersHorizontal size={14}/><select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter repositories"><option>All repositories</option><option>Starred projects</option><option>Forked projects</option></select><ChevronDown size={13}/></label><button className="sort-button" onClick={() => setSort(sort === 'updated' ? 'stars' : 'updated')}><ArrowDownUp size={14}/>{sort === 'updated' ? 'Recently updated' : 'Most stars'}</button></div></div>
            {visibleRepos.length ? <div className="repo-grid">{visibleRepos.map(repo => <article className="repo-card" key={repo.id}><div className="repo-card-top"><div className="repo-icon"><BookOpen size={17}/></div><a href={repo.html_url} target="_blank" rel="noreferrer" className="repo-link">{repo.name}<ArrowUpRight size={14}/></a><span className="public-pill">Public</span></div><p className="repo-description">{repo.description || 'No description provided for this repository.'}</p>{repo.topics.length > 0 && <div className="topic-list">{repo.topics.slice(0,3).map(topic => <span key={topic}>{topic}</span>)}</div>}<div className="repo-footer"><div className="repo-metrics">{repo.language && <span className="repo-language"><i style={{background:palette[(stats.findIndex(s=>s.name===repo.language)+palette.length)%palette.length]}}/>{repo.language}</span>}<span><Star size={13}/>{formatNumber(repo.stargazers_count)}</span><span><GitFork size={13}/>{formatNumber(repo.forks_count)}</span></div><span className="updated">{relativeDate(repo.updated_at)}</span></div></article>)}</div> : <EmptyState text="No repositories match this filter."/>}
            <div className="repo-bottom"><span>Showing {visibleRepos.length} of {repos.length} repositories</span><a href={`${user.html_url}?tab=repositories`} target="_blank" rel="noreferrer">View all on GitHub <ArrowUpRight size={14}/></a></div>
          </section>
        </div>}
        </>}
        <footer className="footer"><span>© 2026 GitScope Explorer</span><span>Built with React · TypeScript · GitHub REST API</span><a href="https://docs.github.com/en/rest" target="_blank" rel="noreferrer">API documentation <ExternalLink size={12}/></a></footer>
      </div>
    </main>
    {shareOpen && analysis && <ShareModal analysis={analysis} onClose={() => setShareOpen(false)}/>}
  </div>
}

function StatCard({icon,label,value,detail,tone}:{icon:React.ReactNode;label:string;value:number;detail:string;tone:string}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value"><AnimatedNumber value={value} format={formatNumber}/></div><div className="stat-detail">{detail}</div></div>
}
function EmptyState({text}:{text:string}) { return <div className="empty-state"><Code2 size={22}/><span>{text}</span></div> }
function ProfileSkeleton() {
  return <div className="skeleton-wrap" aria-busy="true" aria-label="Loading GitHub profile">
    <div className="skeleton profile-skeleton"><i className="sk-avatar"/><div><i className="sk-line w40"/><i className="sk-line w25"/><i className="sk-line w70"/></div></div>
    <div className="stats-grid">{[0,1,2,3].map(n => <div className="skeleton stat-skeleton" key={n}><i className="sk-line w25"/><i className="sk-line w40 tall"/></div>)}</div>
    <div className="skeleton panel-skeleton"/>
  </div>
}
