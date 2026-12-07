import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, ImageIcon, Link2, LoaderCircle, Share2, X } from 'lucide-react'
import type { Analysis } from '../types'
import { canvasToBlob, renderShareCard } from '../lib/shareCard'
import { formatNumber } from '../lib/analysis'

export const profileLink = (login: string) => `${window.location.origin}${window.location.pathname}?user=${encodeURIComponent(login)}`

export default function ShareModal({ analysis, onClose }: { analysis: Analysis; onClose: () => void }) {
  const { user, score } = analysis
  const [preview, setPreview] = useState('')
  const [failed, setFailed] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState('')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const fileName = `gitscope-${user.login}.png`
  const caption = `${user.name || user.login} (@${user.login}) scores ${score.total}/100 (${score.tier.label}) on GitScope: ${formatNumber(analysis.totalStars)} stars, ${formatNumber(user.followers)} followers. ${profileLink(user.login)}`

  useEffect(() => {
    let cancelled = false
    renderShareCard(analysis)
      .then(canvas => { if (cancelled) return; canvasRef.current = canvas; setPreview(canvas.toDataURL('image/png')) })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [analysis])

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; previous?.focus?.() }
  }, [onClose])

  const flash = (message: string) => { setNote(message); window.setTimeout(() => setNote(current => current === message ? '' : current), 2600) }
  const getBlob = () => canvasRef.current ? canvasToBlob(canvasRef.current) : Promise.reject(new Error('The card is still rendering.'))

  const download = async () => {
    setBusy('download')
    try {
      const url = URL.createObjectURL(await getBlob())
      const a = document.createElement('a'); a.href = url; a.download = fileName
      document.body.appendChild(a); a.click(); a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 4000)
      flash('PNG downloaded')
    } catch (e) { flash(e instanceof Error ? e.message : 'Download failed') } finally { setBusy('') }
  }
  const copyImage = async () => {
    setBusy('image')
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) throw new Error('Image copy isn’t supported in this browser. Use Download instead.')
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': getBlob() })])
      flash('Image copied to clipboard')
    } catch (e) { flash(e instanceof Error ? e.message : 'Could not copy the image') } finally { setBusy('') }
  }
  const copyText = async (text: string, message: string) => {
    try { await navigator.clipboard.writeText(text); flash(message) } catch { flash('Copy isn’t available here. Select the text manually.') }
  }
  const nativeShare = async () => {
    try {
      const file = new File([await getBlob()], fileName, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `${user.login} on GitScope`, text: caption })
      else await navigator.share({ title: `${user.login} on GitScope`, text: caption, url: profileLink(user.login) })
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) flash('Sharing isn’t available here') }
  }

  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
      <div className="modal-head">
        <div><h3 id="share-title">Share developer profile</h3><p>Export a social-ready card for @{user.login}</p></div>
        <button ref={closeRef} className="icon-button" onClick={onClose} aria-label="Close"><X size={18}/></button>
      </div>
      <div className="share-preview">
        {preview ? <img src={preview} alt={`Share card for ${user.login}: ${score.total} out of 100, ${score.tier.label}`}/>
          : failed ? <div className="share-state"><ImageIcon size={22}/> Couldn’t draw the card. Please try again.</div>
          : <div className="share-state"><LoaderCircle className="spin" size={22}/> Drawing your card…</div>}
      </div>
      <div className="modal-actions">
        <button className="primary-action" onClick={download} disabled={!preview || busy === 'download'}><Download size={16}/> Download PNG</button>
        <button className="secondary-action" onClick={copyImage} disabled={!preview || busy === 'image'}><Copy size={16}/> Copy image</button>
        <button className="secondary-action" onClick={() => copyText(profileLink(user.login), 'Profile link copied')}><Link2 size={16}/> Copy link</button>
        <button className="secondary-action" onClick={() => copyText(caption, 'Caption copied')}><Check size={16}/> Copy caption</button>
        {typeof navigator !== 'undefined' && 'share' in navigator && <button className="secondary-action" onClick={nativeShare} disabled={!preview}><Share2 size={16}/> Share…</button>}
      </div>
      <div className="modal-note" role="status" aria-live="polite">{note || 'The link opens this profile directly in GitScope.'}</div>
    </div>
  </div>
}
