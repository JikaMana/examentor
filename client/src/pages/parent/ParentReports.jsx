import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../../store'
import { useChild } from '../../components/useChild'
import { ChildPicker } from '../../components/ChildPicker'
import { Badge, Empty, PageHead, Panel } from '../../components/ui'
import { MonthlyReport, PrintButton, WeeklyReport } from '../../components/ReportView'
import { monthInfo, monthsAvailable, weekInfo } from '../../lib/scoring'
import { fmtDate, weekLabel, weekOf } from '../../lib/dates'

export default function ParentReports() {
  const { db, now } = useStore()
  const { kids, child, pick } = useChild()
  const current = weekOf(now, db.settings.programmeStart)
  const [params] = useSearchParams()
  const fromLink = params.get('ref') ? { kind: params.get('kind') === 'monthly' ? 'monthly' : 'weekly', ref: Number(params.get('ref')), child: params.get('child') } : null
  const [sel, setSel] = useState(fromLink)

  const weekly = Array.from({ length: current }, (_, i) => current - i).map((w) => ({ w, info: weekInfo(db, child.id, w, now) })).filter((x) => x.info.ready)
  const monthly = monthsAvailable(db).slice().reverse().map((m) => ({ m, info: monthInfo(db, child.id, m, now) })).filter((x) => x.info.ready)
  const emailed = (kind, ref) => db.emails.find((e) => e.kind === kind && e.studentId === child.id && e.ref === ref)?.at

  const open = sel && sel.child === child.id ? sel : null
  const first = !open && (monthly[0] ? { kind: 'monthly', ref: monthly[0].m } : weekly[0] ? { kind: 'weekly', ref: weekly[0].w } : null)
  const view = open || first

  return (
    <>
      <PageHead title="Reports" sub="Weekly reports and the monthly improvement report. Download any of them as a PDF.">
        <ChildPicker kids={kids} child={child} pick={pick} />
        {view && <PrintButton />}
      </PageHead>
      <div className="split" data-demo-tour="reports">
        <div className="stack no-print">
          <Panel title="Monthly" flush>
            {monthly.length === 0 ? <Empty title="Not ready yet">Built after week 4 of the month.</Empty> : (
              <div className="list">
                {monthly.map(({ m, info }) => (
                  <button key={m} className="chip rowitem" aria-pressed={view?.kind === 'monthly' && view.ref === m} onClick={() => setSel({ kind: 'monthly', ref: m, child: child.id })}>
                    <b>Month {m}</b> <span className="small" style={{ opacity: 0.8 }}>· weeks {info.weeks[0]}–{info.weeks[3]}</span>
                  </button>
                ))}
              </div>
            )}
          </Panel>
          <Panel title="Weekly" flush>
            {weekly.length === 0 ? <Empty title="Not ready yet">Sent when the week's deadlines have passed.</Empty> : (
              <div className="list">
                {weekly.map(({ w, info }) => (
                  <button key={w} className="chip rowitem" aria-pressed={view?.kind === 'weekly' && view.ref === w} onClick={() => setSel({ kind: 'weekly', ref: w, child: child.id })}>
                    <b className={w === current ? 'week-current' : ''}>{weekLabel(w, current)}</b><span>{info.score ?? '–'}%</span>
                  </button>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <div>
          {!view ? <Panel><Empty title="No report yet">Your first weekly report arrives when this week's classes, assignments and tests are complete.</Empty></Panel>
            : view.kind === 'weekly' ? <WeeklyReport db={db} studentId={child.id} week={view.ref} now={now} emailedAt={emailed('weekly', view.ref)} />
            : <MonthlyReport db={db} studentId={child.id} month={view.ref} now={now} emailedAt={emailed('monthly', view.ref)} />}
        </div>
      </div>
    </>
  )
}
