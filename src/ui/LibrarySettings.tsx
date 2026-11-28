import { settingsStore, useSettings, type Settings } from '../state/settings'

type Opt<V> = { value: V; label: string }
function Segmented<K extends keyof Settings>({ k, label, options }: { k: K; label: string; options: Opt<Settings[K]>[] }) {
  const v = useSettings((s) => s[k])
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={v === o.value} className={v === o.value ? 'on' : ''}
          onClick={() => settingsStore.getState().set(k, o.value)}>{o.label}</button>
      ))}
    </div>
  )
}
function Switch({ k, label, hint }: { k: 'coverProgress' | 'showContinue' | 'hoverLift'; label: string; hint?: string }) {
  const on = useSettings((s) => s[k])
  return (
    <div className="look-row">
      <span className="hide-row-text"><span className="look-label">{label}</span>{hint && <span className="dim hide-help">{hint}</span>}</span>
      <button type="button" role="switch" aria-label={label} aria-checked={on} className={`bead-switch ${on ? 'on' : ''}`} onClick={() => settingsStore.getState().set(k, !on)}>
        <span className="bead" />
      </button>
    </div>
  )
}
const canHover = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches

/** Settings → Library and Motion & feel. These stay on this device (screens differ). */
export function LibrarySettings() {
  const startTab = useSettings((s) => s.startTab)
  const motion = useSettings((s) => s.motion)
  return (
    <>
      <h3 className="group-title">Library <span className="dim group-note">· this device</span></h3>
      <div className="group card look" role="group" aria-label="Library">
        <div className="look-row"><span className="look-label">View</span>
          <Segmented k="libraryView" label="View" options={[{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }]} /></div>
        <div className="look-row"><span className="look-label">Under covers</span>
          <Segmented k="coverLabels" label="Under covers" options={[{ value: 'full', label: 'Title & details' }, { value: 'title', label: 'Title' }, { value: 'none', label: 'Nothing' }]} /></div>
        <div className="look-row"><span className="look-label">Cover style</span>
          <Segmented k="coverStyle" label="Cover style" options={[{ value: 'book', label: 'Book' }, { value: 'flat', label: 'Flat' }, { value: 'clean', label: 'Clean' }]} /></div>
        <Switch k="coverProgress" label="Progress bars" hint="On covers, turning green when finished." />
        <Switch k="showContinue" label="Continue reading card" hint="The big card for the book you were last in." />
        <div className="look-row"><span className="look-label">Open on</span>
          <select className="select" aria-label="Open on" value={startTab} onChange={(e) => settingsStore.getState().set('startTab', e.target.value as Settings['startTab'])}>
            <option value="all">All</option><option value="reading">Reading</option><option value="new">Not started</option><option value="finished">Finished</option><option value="last">Where I left off</option>
          </select></div>
      </div>

      <h3 className="group-title">Motion &amp; feel <span className="dim group-note">· this device</span></h3>
      <div className="group card look" role="group" aria-label="Motion & feel">
        <div className="look-row column">
          <span className="look-label">Animation</span>
          <div className="motion-cards" role="radiogroup" aria-label="Animation">
            {([['playful', 'Playful', 'Shapes tumble, covers tilt in, tabs burst.'], ['calm', 'Calm', 'Smooth and quiet. No tilts or bursts.'], ['minimal', 'Minimal', 'Simple fades only.']] as const).map(([v, l, d]) => (
              <button key={v} type="button" role="radio" aria-checked={motion === v} aria-label={l} className={`motion-card ${motion === v ? 'on' : ''}`} onClick={() => settingsStore.getState().set('motion', v)}>
                <strong>{l}</strong><span className="dim">{d}</span>
              </button>
            ))}
          </div>
        </div>
        {canHover() && <Switch k="hoverLift" label="Lift covers on hover" />}
      </div>
    </>
  )
}
