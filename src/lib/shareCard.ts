import type { Analysis } from '../types'
import { formatNumber } from './analysis'

/* Draws the shareable developer card straight to a <canvas> (no extra dependencies).
 * Logical size is 1200x630 (the standard social preview ratio), rendered at 2x for crisp PNGs. */
export const CARD_W = 1200
export const CARD_H = 630
const SCALE = 2
const DISPLAY = "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif"
const BODY = "'DM Sans', 'Segoe UI', system-ui, sans-serif"

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i]
    if (ctx.measureText(test).width <= maxWidth) { line = test; continue }
    if (line) lines.push(line)
    line = words[i]
    if (lines.length === maxLines) break
  }
  if (lines.length < maxLines && line) lines.push(line)
  const consumed = lines.join(' ').split(/\s+/).length
  if (consumed < words.length || lines.length > maxLines) {
    let last = lines[Math.min(lines.length, maxLines) - 1] || ''
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
    lines[Math.min(lines.length, maxLines) - 1] = `${last.trimEnd()}…`
  }
  return lines.slice(0, maxLines)
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = 'anonymous' // GitHub avatars are CORS-enabled; without this the canvas could not be exported
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

async function ensureFonts() {
  try {
    await Promise.all([
      document.fonts.load("800 40px 'Plus Jakarta Sans'"), document.fonts.load("700 20px 'Plus Jakarta Sans'"),
      document.fonts.load("500 20px 'DM Sans'"), document.fonts.load("700 20px 'DM Sans'"),
    ])
  } catch { /* fall back to system fonts */ }
}

export async function renderShareCard(analysis: Analysis): Promise<HTMLCanvasElement> {
  const { user, score, languages } = analysis
  await ensureFonts()
  const avatar = await loadImage(user.avatar_url + (user.avatar_url.includes('?') ? '&' : '?') + 's=300')

  const canvas = document.createElement('canvas')
  canvas.width = CARD_W * SCALE
  canvas.height = CARD_H * SCALE
  const ctx = canvas.getContext('2d')!
  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'alphabetic'

  // Background: deep indigo with two soft glows and a faint dot grid
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H)
  bg.addColorStop(0, '#0b1020'); bg.addColorStop(1, '#171236')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, CARD_W, CARD_H)
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, CARD_W, CARD_H)
  }
  glow(1000, 80, 460, 'rgba(124,108,240,0.38)'); glow(120, 600, 420, 'rgba(37,184,165,0.20)')
  ctx.fillStyle = 'rgba(255,255,255,0.05)'
  for (let x = 28; x < CARD_W; x += 28) for (let y = 28; y < CARD_H; y += 28) ctx.fillRect(x, y, 1.5, 1.5)

  // Brand row
  const mark = ctx.createLinearGradient(56, 44, 90, 78)
  mark.addColorStop(0, '#8f81ff'); mark.addColorStop(1, '#5a4be0')
  ctx.fillStyle = mark; roundRect(ctx, 56, 44, 34, 34, 10); ctx.fill()
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(67, 56); ctx.lineTo(61, 61); ctx.lineTo(67, 66); ctx.moveTo(79, 56); ctx.lineTo(85, 61); ctx.lineTo(79, 66); ctx.stroke()
  ctx.fillStyle = '#f2f4fb'; ctx.font = `800 22px ${DISPLAY}`; ctx.fillText('Git', 100, 68)
  const gitW = ctx.measureText('Git').width
  ctx.fillStyle = '#a79cff'; ctx.fillText('Scope', 100 + gitW, 68)
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(226,231,246,0.55)'; ctx.font = `600 14px ${BODY}`
  ctx.fillText('DEVELOPER INTELLIGENCE REPORT', CARD_W - 56, 66); ctx.textAlign = 'left'

  // Avatar
  const ax = 56, ay = 116, as = 128
  ctx.save()
  ctx.shadowColor = 'rgba(124,108,240,0.55)'; ctx.shadowBlur = 30
  ctx.fillStyle = '#242a48'; roundRect(ctx, ax - 4, ay - 4, as + 8, as + 8, 30); ctx.fill()
  ctx.restore()
  ctx.save(); roundRect(ctx, ax, ay, as, as, 26); ctx.clip()
  if (avatar) ctx.drawImage(avatar, ax, ay, as, as)
  else {
    ctx.fillStyle = '#3a3470'; ctx.fillRect(ax, ay, as, as)
    ctx.fillStyle = '#d7d2ff'; ctx.font = `800 52px ${DISPLAY}`; ctx.textAlign = 'center'
    ctx.fillText((user.name || user.login).split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase(), ax + as / 2, ay + as / 2 + 18)
    ctx.textAlign = 'left'
  }
  ctx.restore()

  // Identity
  const tx = ax + as + 28, maxText = 556 - (tx - 56)
  ctx.fillStyle = '#f5f7fd'; ctx.font = `800 42px ${DISPLAY}`
  let name = user.name || user.login
  while (ctx.measureText(name).width > maxText && name.length > 3) name = name.slice(0, -2)
  if (name !== (user.name || user.login)) name += '…'
  ctx.fillText(name, tx, ay + 52)
  ctx.fillStyle = '#a79cff'; ctx.font = `600 22px ${BODY}`; ctx.fillText(`@${user.login}`, tx, ay + 86)
  const meta = [user.location, `Joined ${new Date(user.created_at).toLocaleDateString('en', { month: 'short', year: 'numeric' })}`].filter(Boolean).join('   •   ')
  ctx.fillStyle = 'rgba(226,231,246,0.55)'; ctx.font = `500 16px ${BODY}`
  let metaText = meta
  while (ctx.measureText(metaText).width > maxText && metaText.length > 4) metaText = metaText.slice(0, -2)
  ctx.fillText(metaText === meta ? meta : `${metaText}…`, tx, ay + 116)

  // Bio
  ctx.fillStyle = 'rgba(226,231,246,0.78)'; ctx.font = `400 19px ${BODY}`
  const bio = user.bio || 'Building in public on GitHub.'
  wrapLines(ctx, bio, 544, 2).forEach((line, i) => ctx.fillText(line, 56, 292 + i * 28))

  // Stat tiles
  const tiles: [string, string][] = [
    ['Repositories', formatNumber(user.public_repos)], ['Stars', formatNumber(analysis.totalStars)],
    ['Followers', formatNumber(user.followers)], ['Forks', formatNumber(analysis.totalForks)],
  ]
  tiles.forEach(([label, value], i) => {
    const x = 56 + i * 144, y = 360, w = 130, h = 92
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, x, y, w, h, 16); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; roundRect(ctx, x + .5, y + .5, w - 1, h - 1, 16); ctx.stroke()
    ctx.fillStyle = '#f5f7fd'; ctx.font = `800 30px ${DISPLAY}`; ctx.fillText(value, x + 16, y + 48)
    ctx.fillStyle = 'rgba(226,231,246,0.55)'; ctx.font = `500 14px ${BODY}`; ctx.fillText(label, x + 16, y + 72)
  })

  // Language bar
  ctx.fillStyle = 'rgba(226,231,246,0.55)'; ctx.font = `600 14px ${BODY}`; ctx.fillText('TOP LANGUAGES', 56, 494)
  const total = languages.reduce((s, l) => s + l.value, 0)
  ctx.save(); roundRect(ctx, 56, 506, 560, 12, 6); ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(56, 506, 560, 12)
  let cursor = 56
  languages.forEach(l => { const w = (l.value / total) * 560; ctx.fillStyle = l.color; ctx.fillRect(cursor, 506, w + 0.5, 12); cursor += w })
  ctx.restore()
  let lx = 56
  ctx.font = `500 15px ${BODY}`
  languages.slice(0, 4).forEach(l => {
    ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(lx + 5, 545, 5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(236,240,250,0.82)'; ctx.fillText(l.name, lx + 17, 550)
    lx += 17 + ctx.measureText(l.name).width + 24
  })
  if (!languages.length) { ctx.fillStyle = 'rgba(226,231,246,0.5)'; ctx.fillText('No language data', 56, 550) }

  // Score panel
  const px = 668, py = 104, pw = 476, ph = 470
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, px, py, pw, ph, 28); ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; roundRect(ctx, px + .5, py + .5, pw - 1, ph - 1, 28); ctx.stroke()

  const cx = px + pw / 2, cy = py + 130, r = 78
  ctx.lineWidth = 16; ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
  const ring = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  ring.addColorStop(0, '#25b8a5'); ring.addColorStop(0.55, '#7c6cf0'); ring.addColorStop(1, '#ed6d91')
  ctx.strokeStyle = ring
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, score.total / 100)); ctx.stroke()
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = `800 58px ${DISPLAY}`; ctx.fillText(String(score.total), cx, cy + 14)
  ctx.fillStyle = 'rgba(226,231,246,0.55)'; ctx.font = `600 14px ${BODY}`; ctx.fillText('OUT OF 100', cx, cy + 38)

  // Tier chip
  ctx.font = `700 16px ${DISPLAY}`
  const chipW = ctx.measureText(score.tier.label).width + 44
  ctx.fillStyle = `${score.tier.color}33`; roundRect(ctx, cx - chipW / 2, py + 236, chipW, 32, 16); ctx.fill()
  ctx.fillStyle = score.tier.color; ctx.beginPath(); ctx.arc(cx - chipW / 2 + 17, py + 252, 4, 0, Math.PI * 2); ctx.fill()
  ctx.textAlign = 'left'; ctx.fillStyle = '#f5f7fd'; ctx.fillText(score.tier.label, cx - chipW / 2 + 29, py + 258)

  // Dimension bars
  score.dimensions.forEach((d, i) => {
    const y = py + 306 + i * 25
    ctx.fillStyle = 'rgba(226,231,246,0.72)'; ctx.font = `500 15px ${BODY}`; ctx.textAlign = 'left'; ctx.fillText(d.label, px + 32, y + 4)
    ctx.fillStyle = 'rgba(255,255,255,0.09)'; roundRect(ctx, px + 142, y - 8, 240, 10, 5); ctx.fill()
    const g = ctx.createLinearGradient(px + 142, 0, px + 382, 0)
    g.addColorStop(0, '#25b8a5'); g.addColorStop(1, '#7c6cf0')
    ctx.fillStyle = g; roundRect(ctx, px + 142, y - 8, Math.max(10, (240 * d.value) / 100), 10, 5); ctx.fill()
    ctx.fillStyle = '#f5f7fd'; ctx.font = `700 15px ${DISPLAY}`; ctx.textAlign = 'right'; ctx.fillText(String(d.value), px + pw - 32, y + 4)
  })
  ctx.textAlign = 'left'

  // Footer
  ctx.fillStyle = 'rgba(226,231,246,0.40)'; ctx.font = `500 13px ${BODY}`
  ctx.fillText(`github.com/${user.login}  ·  Generated by GitScope from public GitHub data`, 56, 602)
  return canvas
}

export const canvasToBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not create the image.')), 'image/png'))
