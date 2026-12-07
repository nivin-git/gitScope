import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import { Share2, Sparkles, TrendingUp, Info } from 'lucide-react'
import type { Analysis } from '../types'
import { ScoreRing } from './ui'

export default function ScoreCard({ analysis, dark, onShare }: { analysis: Analysis; dark: boolean; onShare: () => void }) {
  const { score, user } = analysis
  const radarData = score.dimensions.map(d => ({ label: d.label, value: d.value }))
  const grid = dark ? '#34405a' : '#e3e6f0', tick = dark ? '#aab4c8' : '#65718a'
  return <section className="panel score-panel" id="intelligence" aria-labelledby="score-title">
    <div className="panel-heading">
      <div><h3 id="score-title">Developer Intelligence Score</h3><p>A transparent 0–100 rating of @{user.login}’s public GitHub footprint</p></div>
      <button className="ghost-button" type="button" onClick={onShare}><Share2 size={14}/> Share card</button>
    </div>

    <div className="score-hero">
      <div className="score-gauge">
        <ScoreRing score={score.total} />
        <div className="tier-chip" style={{ '--tier': score.tier.color } as React.CSSProperties}><i/>{score.tier.label}</div>
        <p className="tier-blurb">{score.tier.blurb}</p>
      </div>
      <div className="score-radar" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} outerRadius="70%" margin={{ top: 8, right: 26, bottom: 8, left: 26 }}>
            <PolarGrid stroke={grid} />
            <PolarAngleAxis dataKey="label" tick={{ fill: tick, fontSize: 12, fontWeight: 600 }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
            <Radar name={user.login} dataKey="value" stroke="#7c6cf0" strokeWidth={2} fill="#7c6cf0" fillOpacity={0.3} />
            <Tooltip contentStyle={{ background: dark ? '#1c2432' : '#fff', border: dark ? '1px solid #354055' : '1px solid #e9ecf3', borderRadius: 10, color: dark ? '#e7ebf4' : '#303349', fontSize: 12 }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>

    <ul className="dimension-list">
      {score.dimensions.map(d => <li key={d.key}>
        <div className="dimension-top"><strong>{d.label}</strong><span className="dimension-weight">{d.weight}% weight</span><b>{d.value}</b></div>
        <div className="meter" role="presentation"><i style={{ width: `${d.value}%` }}/></div>
        <p>{d.detail}</p>
      </li>)}
    </ul>

    <div className="insight-grid">
      <div className="insight good"><h4><Sparkles size={15}/> Strengths</h4>{score.strengths.length ? <ul>{score.strengths.map(s => <li key={s}>{s}</li>)}</ul> : <p>No standout strengths yet. Every dimension is still growing.</p>}</div>
      <div className="insight grow"><h4><TrendingUp size={15}/> Room to grow</h4>{score.growth.length ? <ul>{score.growth.map(s => <li key={s}>{s}</li>)}</ul> : <p>Well rounded across every dimension.</p>}</div>
    </div>
    <p className="score-note"><Info size={13}/> <span>Calculated only from public GitHub data (stars, forks, followers, recent pushes, repository hygiene, languages and account age). It is a fun, directional signal, not a measure of skill or a hiring verdict.</span></p>
  </section>
}
