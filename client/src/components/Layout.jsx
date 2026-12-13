import { NavLink, Outlet, Navigate } from 'react-router-dom'
import { useStore } from '../store'
import { useState } from 'react'
import { Btn, Field, Icon, Modal } from './ui'
import { DemoTour } from '../demo/DemoTour'

const NAV = {
  admin: [
    ['/admin', 'Overview', 'home', true],
    ['/admin/students', 'Students', 'users'],
    ['/admin/tutors', 'Tutors', 'book'],
    ['/admin/database', 'Finance database', 'grid'],
    ['/admin/timetable', 'Timetable', 'calendar'],
    ['/admin/deadlines', 'Tests and mocks', 'clock'],
    ['/admin/review', 'Review results', 'check', false, 'review'],
    ['/admin/reports', 'Reports', 'file'],
    ['/admin/settings', 'Settings', 'sliders'],
  ],
  tutor: [
    ['/tutor', 'My classes', 'home', true],
    ['/tutor/assignments', 'Assignments', 'file'],
    ['/tutor/students', 'My students', 'users'],
    ['/tutor/profile', 'My account and pay', 'sliders'],
  ],
  student: [
    ['/student', 'Home', 'home', true],
    ['/student/assignment', 'Assignment', 'upload'],
    ['/student/cbt', 'CBT result', 'check'],
    ['/student/progress', 'My progress', 'chart'],
  ],
  parent: [
    ['/parent', 'Overview', 'home', true],
    ['/parent/attendance', 'Attendance', 'calendar'],
    ['/parent/results', 'Results', 'chart'],
    ['/parent/reports', 'Reports', 'file'],
  ],
}

const ROLE_LABEL = { admin: 'Admin', tutor: 'Tutor', student: 'Student', parent: 'Parent' }

export function Layout({ role }) {
  const { user, act, db, loadError, isDemo, startTour, resetDemo, persistenceError } = useStore()
  const [account, setAccount] = useState(false)
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={isDemo ? '/demo' : `/${user.role}`} replace />
  const openAlerts = db.alerts.filter((a) => !a.resolved).length
  const items = isDemo
    ? NAV.parent.map(([to, ...rest]) => [to.replace('/parent', '/demo'), ...rest])
    : NAV[role]
  const badge = (key) => (key === 'review' && openAlerts ? openAlerts : 0)

  return (
    <>
      {isDemo && (
        <div className="demo-banner">
          <div className="demo-banner-copy"><b>DEMO MODE</b><span>Fictional sample family and learning data</span></div>
          <div className="demo-banner-actions">
            <button type="button" onClick={startTour}>Restart tour</button>
            <button type="button" onClick={() => {
              if (window.confirm('Reset this demo to the original sample data?')) resetDemo()
            }}>Reset demo</button>
            <a className="btn sm" href="https://wa.me/2348165689362">Register on WhatsApp</a>
          </div>
        </div>
      )}
      {isDemo && persistenceError && <p className="demo-storage-notice" role="status">{persistenceError}</p>}
      <div className={isDemo ? 'shell demo-shell' : 'shell'}>
      <aside className="side">
        <img className="logo" src="/logo-dark.png" alt="Burhan Tutors" />
        <nav className="nav" aria-label="Main">
          {items.map(([to, label, icon, end, key]) => (
            <NavLink key={to} to={to} end={end}>
              <Icon name={icon} />
              {label}
              {badge(key) > 0 && <span className="badge-count">{badge(key)}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="who">
          <b>{user.name}</b>
          <span>{ROLE_LABEL[role]} · {isDemo ? 'Sample account' : 'ExaMentor'}</span>
          {!isDemo && <div className="row" style={{ gap: 8 }}>
            <button onClick={() => setAccount(true)}><Icon name="sliders" size={16} /> Account</button>
            <button onClick={act.logout}><Icon name="logout" size={16} /> Sign out</button>
          </div>}
        </div>
      </aside>
      <div>
        <div className="topbar">
          <img src="/logo-dark.png" alt="Burhan Tutors" />
          {isDemo ? <span className="demo-mobile-label">DEMO</span> : <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
            <button onClick={() => setAccount(true)} aria-label="Account"><Icon name="sliders" size={16} /></button>
            <button onClick={act.logout} aria-label="Sign out"><Icon name="logout" size={16} /></button>
          </div>}
        </div>
        <main className="main">
          {loadError && <div className="notice no-print" style={{ marginBottom: 16 }}>Could not refresh: {loadError}. Showing the last data we have.</div>}
          <Outlet />
        </main>
        <nav className="bottomnav" aria-label="Main">
          {items.map(([to, label, icon, end]) => (
            <NavLink key={to} to={to} end={end}>
              <Icon name={icon} size={22} />
              {label.split(' ')[0]}
            </NavLink>
          ))}
        </nav>
      </div>
      {account && <AccountModal onClose={() => setAccount(false)} />}
      {isDemo && <DemoTour />}
      </div>
    </>
  )
}

function AccountModal({ onClose }) {
  const { act, user } = useStore()
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [error, setError] = useState('')
  const save = async () => {
    setError('')
    if (pw.length < 8) return setError('Use at least 8 characters.')
    if (pw !== pw2) return setError('The two new passwords do not match.')
    const r = await act.changePassword(cur, pw)
    if (r.ok) onClose()
    else setError(r.error)
  }
  return (
    <Modal title="Account" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><Btn onClick={save}>Change password</Btn></>}>
      <div className="stack">
        <p className="muted small">Signed in as {user.email}</p>
        <Field label="Current password"><input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
        <Field label="New password" hint="At least 8 characters"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
        <Field label="Confirm new password"><input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
        {error && <div className="error" role="alert">{error}</div>}
      </div>
    </Modal>
  )
}
