import { useEffect, useRef, useState, type FormEvent } from 'react'
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { AlertCircle, ArrowLeftRight, Crown, LoaderCircle, Scale, Swords, X } from 'lucide-react'
import type { Analysis } from '../types'
import { analyze, formatNumber } from '../lib/analysis'
import { getProfile } from '../services/githubApi'
import { ScoreRing } from './ui'

const COLOR_A = '#7c6cf0', COLOR_B = '#25b8a5'
const DUELS: [string, string][] = [['torvalds', 'gaearon'], ['sindresorhus', 'tj'], ['yyx990803', 'gaearon']]

interface Metric { label: string; a: number; b: number; format?: (n: number) => string }

function VersusRow({ metric }: { metric: Metric }) {
  const { a, b, label, format = (n: number) => formatNumber(n) } = metric
  const max = Math.max(a, b, 1)
  const winner = a === b ? '' : a > b ? 'a' : 'b'
  return <div className={`versus-row ${winner ? `lead-${winner}` : 'tie'}`}>
    <span className="versus-value a">{format(a)}</span>
    <div className="versus-bars" role="img" aria-label={`${label}: ${format(a)} versus ${format(b)}`}>
      <div className="bar-side a"><i style={{ width: `${(a / max) * 100}%` }}/></div>
      <em>{label}</em>
      <div className="bar-side b"><i style={{ width: `${(b / max) * 100}%` }}/></div>
    </div>
    <span className="versus-value b">{format(b)}</span>
  </div>
}

function Contender({ side, analysis, leads }: { side: 'a' | 'b'; analysis: Analysis; leads: boolean }) {
  const { user, score } = analysis
  return <article className={`contender ${side}${leads ? ' leads' : ''}`}>
    {leads && <span className="lead-badge"><Crown size={12}/> Leads</span>}
    <img src={user.avatar_url} alt={`${user.login} avatar`} className="contender-avatar"/>
    <div className="contender-info">
      <h3>{user.name || user.login}</h3>
      <a href={user.html_url} target="_blank" rel="noreferrer">@{user.login}</a>
      <div className="tier-chip small" style={{ '--tier': score.tier.color } as React.CSSProperties}><i/>{score.tier.label}</div>
    </div>
    <ScoreRing score={score.total} size={96} label="score" accent={side === 'a' ? COLOR_A : COLOR_B}/>
  </article>
}

export default function CompareView({ pair, onPairChange, dark }: { pair: [string, string]; onPairChange: (pair: [string, string]) => void; dark: boolean }) {
  const [inputA, setInputA] = useState(pair[0])
  const [inputB, setInputB] = useState(pair[1])
  const [a, setA] = useState<Analysis | null>(null)
  const [b, setB] = useState<Analysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(0)

  const run = async (nameA: string, nameB: string) => {
    const x = nameA.trim().replace(/^@/, ''), y = nameB.trim().replace(/^@/, '')
    if (!x || !y) { setError('Enter two GitHub usernames to compare.'); return }
    if (x.toLowerCase() === y.toLowerCase()) { setError('Pick two different developers to compare.'); return }
    const id = ++request.current
    setLoading(true); setError(''); onPairChange([x, y])
    const load = (name: string) => getProfile(name).catch(err => { throw new Error(`${name}: ${err instanceof Error ? err.message : 'request failed'}`) })
    try {
      const [ra, rb] = await Promise.all([load(x), load(y)])
      if (id !== request.current) return
      setA(analyze(ra.user, ra.repos)); setB(analyze(rb.user, rb.repos))
      setInputA(ra.user.login); setInputB(rb.user.login)
    } catch (err) {
      if (id !== request.current) return
      setError(err instanceof Error ? err.message : 'Something went wrong.'); setA(null); setB(null)
    } finally { if (id === request.current) setLoading(false) }
  }

  useEffect(() => { if (pair[0] && pair[1]) void run(pair[0], pair[1]) /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [])
  const submit = (e: FormEvent) => { e.preventDefault(); void run(inputA, inputB) }
  const swap = () => { setInputA(inputB); setInputB(inputA); if (a && b) { setA(b); setB(a); onPairChange([inputB, inputA]) } }

  const dimMetrics: Metric[] = a && b ? a.score.dimensions.map((d, i) => ({ label: d.label, a: d.value, b: b.score.dimensions[i].value, format: (n: number) => String(n) })) : []
  const rawMetrics: Metric[] = a && b ? [
    { label: 'Total stars', a: a.totalStars, b: b.totalStars }, { label: 'Total forks', a: a.totalForks, b: b.totalForks },
    { label: 'Followers', a: a.user.followers, b: b.user.followers }, { label: 'Public repos', a: a.user.public_repos, b: b.user.public_repos },
    { label: 'Active repos (90d)', a: a.activeRepos, b: b.activeRepos }, { label: 'Years on GitHub', a: a.accountYears, b: b.accountYears, format: (n: number) => n.toFixed(1) },
  ] : []

  let verdict = null as null | { title: string; detail: string; winner: 'a' | 'b' | '' }
  if (a && b) {
    const all = [{ label: 'Overall score', a: a.score.total, b: b.score.total }, ...dimMetrics, ...rawMetrics]
    const winsA = all.filter(m => m.a > m.b).length, winsB = all.filter(m => m.b > m.a).length
    const diff = a.score.total - b.score.total
    const names = { a: `@${a.user.login}`, b: `@${b.user.login}` }
    verdict = diff === 0
      ? { title: 'Dead heat', detail: `Both score ${a.score.total}/100. ${names.a} wins ${winsA} categories and ${names.b} wins ${winsB}.`, winner: '' }
      : { title: `${diff > 0 ? names.a : names.b} leads by ${Math.abs(diff)} point${Math.abs(diff) === 1 ? '' : 's'}`, detail: `${diff > 0 ? names.a : names.b} wins ${Math.max(winsA, winsB)} of ${all.length} categories; ${diff > 0 ? names.b : names.a} wins ${Math.min(winsA, winsB)}.`, winner: diff > 0 ? 'a' : 'b' }
  }
  const radarData = a && b ? a.score.dimensions.map((d, i) => ({ label: d.label, a: d.value, b: b.score.dimensions[i].value })) : []
  const langsA = new Set(a?.languages.map(l => l.name)), langsB = new Set(b?.languages.map(l => l.name))
  const shared = [...langsA].filter(l => langsB.has(l))
  const onlyA = [...langsA].filter(l => !langsB.has(l)), onlyB = [...langsB].filter(l => !langsA.has(l))
  const grid = dark ? '#34405a' : '#e3e6f0', tick = dark ? '#aab4c8' : '#65718a'

  return <div className="compare-view">
    <form className="compare-form" onSubmit={submit}>
      <div className="compare-field a"><label htmlFor="cmp-a">DEVELOPER A</label><input id="cmp-a" value={inputA} onChange={e => setInputA(e.target.value)} placeholder="e.g. torvalds" autoComplete="off" spellCheck={false}/></div>
      <button type="button" className="swap-button" onClick={swap} aria-label="Swap developers" title="Swap developers"><ArrowLeftRight size={16}/></button>
      <div className="compare-field b"><label htmlFor="cmp-b">DEVELOPER B</label><input id="cmp-b" value={inputB} onChange={e => setInputB(e.target.value)} placeholder="e.g. gaearon" autoComplete="off" spellCheck={false}/></div>
      <button className="search-button" type="submit" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17}/> : <Swords size={17}/>} {loading ? 'Comparing' : 'Compare'}</button>
    </form>

    {error && <div className="error-banner"><AlertCircle size={18}/><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss"><X size={16}/></button></div>}

    {loading && !a && <div className="loading-card"><LoaderCircle className="spin" size={26}/><span>Loading both profiles…</span></div>}

    {!a && !b && !loading && <div className="compare-empty">
      <div className="compare-empty-icon"><Scale size={26}/></div>
      <h3>Put two developers head to head</h3>
      <p>Compare their Intelligence Scores, impact, activity and language mix side by side.</p>
      <div className="duel-list">{DUELS.map(([x, y]) => <button key={x + y} type="button" onClick={() => { setInputA(x); setInputB(y); void run(x, y) }}>{x}<span>vs</span>{y}</button>)}</div>
    </div>}

    {a && b && verdict && <div className={`compare-results${loading ? ' is-loading' : ''}`}>
      <div className="contender-row">
        <Contender side="a" analysis={a} leads={verdict.winner === 'a'}/>
        <div className="versus-mark">VS</div>
        <Contender side="b" analysis={b} leads={verdict.winner === 'b'}/>
      </div>
      <div className={`verdict-banner ${verdict.winner ? `win-${verdict.winner}` : ''}`}><Crown size={18}/><div><strong>{verdict.title}</strong><span>{verdict.detail}</span></div></div>

      <div className="compare-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Strength profile</h3><p>Six score dimensions overlaid</p></div></div>
          <div className="compare-radar"><ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData} outerRadius="68%" margin={{ top: 8, right: 28, bottom: 8, left: 28 }}>
              <PolarGrid stroke={grid}/><PolarAngleAxis dataKey="label" tick={{ fill: tick, fontSize: 12, fontWeight: 600 }}/><PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false}/>
              <Radar name={`@${a.user.login}`} dataKey="a" stroke={COLOR_A} strokeWidth={2} fill={COLOR_A} fillOpacity={0.28}/>
              <Radar name={`@${b.user.login}`} dataKey="b" stroke={COLOR_B} strokeWidth={2} fill={COLOR_B} fillOpacity={0.24}/>
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: tick }}/>
              <Tooltip contentStyle={{ background: dark ? '#1c2432' : '#fff', border: dark ? '1px solid #354055' : '1px solid #e9ecf3', borderRadius: 10, color: dark ? '#e7ebf4' : '#303349', fontSize: 12 }}/>
            </RadarChart>
          </ResponsiveContainer></div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Head to head</h3><p>The longer bar wins each category</p></div></div>
          <div className="versus-legend"><span className="a"><i/>@{a.user.login}</span><span className="b">@{b.user.login}<i/></span></div>
          <div className="versus-group"><VersusRow metric={{ label: 'Overall score', a: a.score.total, b: b.score.total, format: n => String(n) }}/></div>
          <div className="versus-group">{dimMetrics.map(m => <VersusRow key={m.label} metric={m}/>)}</div>
          <div className="versus-group">{rawMetrics.map(m => <VersusRow key={m.label} metric={m}/>)}</div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-heading"><div><h3>Language overlap</h3><p>{shared.length ? `${shared.length} shared language${shared.length === 1 ? '' : 's'}` : 'No languages in common'}</p></div></div>
        <div className="overlap-grid">
          <div><h4 className="a">Only @{a.user.login}</h4><div className="chip-row">{onlyA.length ? onlyA.map(l => <span key={l} className="chip a">{l}</span>) : <em>None</em>}</div></div>
          <div><h4>Shared</h4><div className="chip-row">{shared.length ? shared.map(l => <span key={l} className="chip">{l}</span>) : <em>None</em>}</div></div>
          <div><h4 className="b">Only @{b.user.login}</h4><div className="chip-row">{onlyB.length ? onlyB.map(l => <span key={l} className="chip b">{l}</span>) : <em>None</em>}</div></div>
        </div>
      </section>
    </div>}
  </div>
}
