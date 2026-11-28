import { settingsStore, useSettings, type ComicModeName, type Settings } from '../state/settings'

const MODES: { value: ComicModeName; label: string }[] = [
  { value: 'paged-rtl', label: 'Right to left' }, { value: 'paged-ltr', label: 'Left to right' }, { value: 'webtoon', label: 'Scroll down' },
]

/** Settings → Reading: how taps turn pages, dimming, what shows while reading, and how each comic type reads. */
export function ReadingPrefs() {
  const s = useSettings((x) => x)
  const set = settingsStore.getState().set
  const radios = <V extends string>(label: string, value: V, options: { value: V; label: string }[], onPick: (v: V) => void, stack = false) => (
    <div className={`segmented wrap ${stack ? 'stack' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} aria-label={o.label} className={value === o.value ? 'on' : ''} onClick={() => onPick(o.value)}>{o.label}</button>
      ))}
    </div>
  )
  const typeMode = (k: keyof Settings['typeModes'], label: string) => (
    <div className="look-row"><span className="look-label">{label}</span>
      {radios(label, s.typeModes[k], MODES, (v) => set('typeModes', { ...s.typeModes, [k]: v }))}</div>
  )
  return (
    <>
      <h3 className="group-title">Reading</h3>
      <div className="group card look" role="group" aria-label="Reading">
        <div className="look-row column"><span className="look-label">Tap to turn <span className="dim group-note">· this device</span></span>
          {radios('Tap to turn', s.tapZones, [{ value: 'sides', label: 'Left back, right forward' }, { value: 'forward', label: 'Either side goes forward' }, { value: 'off', label: 'Off' }], (v) => set('tapZones', v), true)}
          <span className="dim hide-help">The middle of the page always shows the controls. Swipes and arrow keys still work.</span>
        </div>
        <div className="look-row"><span className="look-label">Dim the page</span>
          <label className="size dim-size">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="3.4" fill="currentColor" /></svg>
            <input type="range" min={0} max={0.6} step={0.05} value={s.dim} aria-label="Dim the page" onChange={(e) => set('dim', Number(e.target.value))} />
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M10.5 2.5a6 6 0 1 0 3 9 5 5 0 0 1-3-9Z" fill="currentColor" /></svg>
          </label></div>
        <div className="look-row column"><span className="look-label">While reading show</span>
          {radios('While reading show', s.readingInfo, [{ value: 'none', label: 'Nothing' }, { value: 'progress', label: 'Progress line' }, { value: 'page', label: 'Page number' }], (v) => set('readingInfo', v))}
          <span className="dim hide-help">A small line at the bottom while the controls are hidden.</span>
        </div>
        {typeMode('manga', 'Manga reads')}
        {typeMode('comic', 'Comics read')}
        {typeMode('webtoon', 'Webtoons read')}
        <p className="dim hide-help pad">Any single book can still be changed from its own reading menu.</p>
      </div>
    </>
  )
}
