import { useEffect, useState } from 'react'
import { fileUrl } from '../api'
import { band } from '../lib/scoring'

const ICONS = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  calendar: 'M7 3v4M17 3v4M4 8h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  check: 'M4 12l5 5L20 6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
  sliders: 'M4 7h8M16 7h4M4 17h4M12 17h8M14 4v6M10 14v6',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',
  logout: 'M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4M16 17l5-5-5-5M21 12H9',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5',
  plus: 'M12 5v14M5 12h14',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  x: 'M6 6l12 12M18 6L6 18',
  print: 'M7 9V3h10v6M7 17H4v-6h16v6h-3M7 14h10v7H7z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
}

export const Icon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
)

export const PageHead = ({ title, sub, children }) => (
  <div className="pagehead">
    <div>
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
    {children && <div className="row no-print">{children}</div>}
  </div>
)

export const Panel = ({ title, actions, flush, children, className = '', style }) => (
  <section className={`panel ${flush ? 'flush' : ''} ${className}`} style={style}>
    {title && (
      <div className="ph">
        <h2>{title}</h2>
        {actions && <div className="row">{actions}</div>}
      </div>
    )}
    <div className="pb">{children}</div>
  </section>
)

export const Empty = ({ title, children }) => (
  <div className="empty">
    <b>{title}</b>
    {children}
  </div>
)

export const Badge = ({ tone = '', children }) => <span className={`badge ${tone}`}>{children}</span>

export const Field = ({ label, hint, children }) => (
  <div className="field">
    <label>{label}</label>
    {children}
    {hint && <span className="hint">{hint}</span>}
  </div>
)

export const Bar = ({ value, tone }) => (
  <div className={`bar ${tone ?? band(value)}`} role="img" aria-label={value == null ? 'No data' : `${value} percent`}>
    <i style={{ width: `${value ?? 0}%` }} />
  </div>
)

export const Pct = ({ v }) => (v == null ? <span className="muted">No data</span> : <b className="num">{v}%</b>)

export const ScoreBadge = ({ v }) => (v == null ? <Badge>No data</Badge> : <Badge tone={band(v)}>{v}%</Badge>)

export const Delta = ({ v, unit = 'pts' }) => {
  if (v == null) return <span className="muted">n/a</span>
  if (v === 0) return <span className="delta flat">No change</span>
  return (
    <span className={`delta ${v > 0 ? 'up' : 'down'}`}>
      <Icon name={v > 0 ? 'up' : 'down'} size={15} />
      {v > 0 ? 'Improved by' : 'Dropped by'} {Math.abs(v)} {unit}
    </span>
  )
}

export function Dial({ value, size = 150, dark = true, label = 'this week' }) {
  const r = 62
  const c = 2 * Math.PI * r
  const color = value == null ? '#415570' : value >= 70 ? '#5fc59a' : value >= 50 ? '#e0b14d' : '#ef7d74'
  return (
    <div className="dial" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 150 150">
        <circle cx="75" cy="75" r={r} fill="none" stroke={dark ? '#1d3350' : '#e3e0d8'} strokeWidth="12" />
        <circle className="fg" cx="75" cy="75" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={c} style={{ '--full': c, '--off': c * (1 - (value ?? 0) / 100) }} strokeDashoffset={c * (1 - (value ?? 0) / 100)} />
      </svg>
      <div className="v">
        <b className="num">{value == null ? '–' : `${value}%`}</b>
        <span>{label}</span>
      </div>
    </div>
  )
}

export function Modal({ title, onClose, children, footer }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh">
          <h2>{title}</h2>
          <button className="x" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </div>
        <div className="mb">{children}</div>
        {footer && <div className="mf">{footer}</div>}
      </div>
    </div>
  )
}

export function WeekNav({ week, setWeek, min = 1, max, current = max }) {
  return (
    <div className="weeknav">
      <button onClick={() => setWeek(week - 1)} disabled={week <= min} aria-label="Previous week"><Icon name="left" /></button>
      <b className={week === current ? 'week-current' : ''}>{week === current ? 'This week' : `Week ${week}`}</b>
      <button onClick={() => setWeek(week + 1)} disabled={week >= max} aria-label="Next week"><Icon name="right" /></button>
    </div>
  )
}

export const SubjectChips = ({ options, value, onChange, multi = true }) => (
  <div className="chips">
    {options.map((o) => {
      const on = multi ? value.includes(o) : value === o
      return (
        <button type="button" key={o} className="chip" aria-pressed={on} onClick={() => onChange(multi ? (on ? value.filter((x) => x !== o) : [...value, o]) : o)}>
          {o}
        </button>
      )
    })}
  </div>
)

export function Spinner({ size = 18 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />
}

// Button that shows progress while its action runs and ignores repeat clicks.
export function Btn({ onClick, busy: busyProp, children, className = 'btn', disabled, ...rest }) {
  const [busy, setBusy] = useState(false)
  const working = busyProp ?? busy
  const click = async (e) => {
    if (!onClick || working) return
    const r = onClick(e)
    if (r && typeof r.then === 'function') {
      setBusy(true)
      try { await r } finally { setBusy(false) }
    }
  }
  return (
    <button className={className} onClick={click} disabled={disabled || working} aria-busy={working} {...rest}>
      {working && <Spinner size={16} />}
      {children}
    </button>
  )
}

export function Skeleton({ h = 16, w = '100%', r = 8 }) {
  return <div className="skel" style={{ height: h, width: w, borderRadius: r }} aria-hidden="true" />
}

const HUES = { English: 205, Mathematics: 18, Physics: 265, Chemistry: 150, Biology: 95, Economics: 40, Government: 335, 'Literature in English': 310 }
export const subjectHue = (s) => HUES[s] ?? (Array.from(s || '').reduce((a, c) => a + c.charCodeAt(0), 0) % 360)
export const SubjectDot = ({ subject }) => <span className="sdot" style={{ background: `hsl(${subjectHue(subject)} 62% 48%)` }} aria-hidden="true" />

// Photos are private, so they load with the sign-in token and show from a local blob URL.
export function SecureImage({ id, alt, className, onClick }) {
  const [src, setSrc] = useState(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    fileUrl(id).then((u) => live && setSrc(u)).catch(() => live && setErr(true))
    return () => { live = false }
  }, [id])
  if (err) return <div className={`imgfail ${className || ''}`}>Photo unavailable</div>
  if (!src) return <div className={`skel ${className || ''}`} style={{ width: 84, height: 84, borderRadius: 8 }} />
  return <img src={src} alt={alt} className={className} onClick={onClick} />
}

export const Photos = ({ photos }) =>
  photos?.length ? (
    <div className="thumbs">
      {photos.map((id, i) => (
        <SecureImage key={id} id={id} alt={`Uploaded page ${i + 1}`} onClick={async () => window.open(await fileUrl(id), '_blank')} />
      ))}
    </div>
  ) : (
    <span className="muted small">No photo on file</span>
  )

export function PageLoading() {
  return (
    <div className="stack lg" aria-busy="true" aria-label="Loading">
      <Skeleton h={34} w={260} />
      <Skeleton h={150} r={14} />
      <div className="cols"><Skeleton h={180} r={10} /><Skeleton h={180} r={10} /></div>
    </div>
  )
}
