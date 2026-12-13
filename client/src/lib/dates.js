export const DAY = 864e5
export const HOUR = 36e5

export const startOfWeek = (d) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x
}

// The programme start is stored as Monday 00:00 in the academy's time zone. Adding 12 hours before
// snapping to the week keeps it on that Monday for a browser in any time zone.
export const anchor = (programmeStart) => startOfWeek(new Date(new Date(programmeStart).getTime() + 12 * HOUR))

export const weekOf = (date, programmeStart) =>
  Math.round((startOfWeek(date) - anchor(programmeStart)) / (7 * DAY)) + 1

export const weekLabel = (week, currentWeek) =>
  week === currentWeek ? 'This week' : `Week ${week}`

export const weekTitle = (title, week, currentWeek) =>
  title.replace(new RegExp(`\\bWeek ${week}\\b`, 'i'), weekLabel(week, currentWeek))

export const weekStart = (week, programmeStart) => {
  const x = anchor(programmeStart)
  x.setDate(x.getDate() + (week - 1) * 7)
  return x
}

export const monthOfWeek = (w) => Math.ceil(w / 4)

export const fmtDate = (d, o) =>
  new Date(d).toLocaleDateString('en-NG', o || { weekday: 'short', day: 'numeric', month: 'short' })
export const fmtTime = (d) =>
  new Date(d).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
export const fmtDateTime = (d) => `${fmtDate(d)}, ${fmtTime(d)}`
export const isToday = (d) => new Date(d).toDateString() === new Date().toDateString()

export const toLocalInput = (d) => {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 16)
}

export const until = (d, now = new Date()) => {
  const ms = new Date(d) - now
  const abs = Math.abs(ms)
  const h = Math.floor(abs / HOUR)
  const txt = h >= 48 ? `${Math.floor(h / 24)} days` : h >= 1 ? `${h} hr${h > 1 ? 's' : ''}` : `${Math.max(1, Math.floor(abs / 6e4))} min`
  return ms >= 0 ? `in ${txt}` : `${txt} ago`
}

export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`
