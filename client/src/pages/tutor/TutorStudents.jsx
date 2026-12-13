import { useStore } from '../../store'
import { Badge, Bar, Empty, PageHead, Panel, ScoreBadge } from '../../components/ui'
import { weekInfo } from '../../lib/scoring'
import { weekLabel, weekOf } from '../../lib/dates'

export default function TutorStudents() {
  const { db, now, user } = useStore()
  const me = db.tutors.find((t) => t.id === user.refId)
  const week = weekOf(now, db.settings.programmeStart)
  const ids = [...new Set(db.classes.filter((c) => c.tutorId === me.id).flatMap((c) => c.studentIds))]
  const students = db.students.filter((s) => ids.includes(s.id))

  return (
    <>
      <PageHead title="My students" sub="Only students in your classes are shown. Test results are for week-to-date." />
      {students.length === 0 ? <Panel><Empty title="No students yet" /></Panel> : (
        <div className="stack lg">
          {students.map((s) => {
            const w = weekInfo(db, s.id, week, now)
            const mySubjects = s.subjects.filter((subject) =>
              me.subjects.includes(
                s.plan === 'Full JAMB Package' && subject === 'Mathematics'
                  ? 'Further Mathematics'
                  : subject,
              ),
            )
            const prev = week > 1 ? weekInfo(db, s.id, week - 1, now) : null
            const tests = [...(prev ? prev.tests : []), ...w.tests].filter((t) =>
              me.subjects.includes(
                s.plan === 'Full JAMB Package' && t.def.subject === 'Mathematics'
                  ? 'Further Mathematics'
                  : t.def.subject,
              ),
            )
            return (
              <Panel key={s.id} title={s.name} flush actions={<span className="muted small">{mySubjects.join(', ')}</span>}>
                <div className="tablewrap"><table>
                  <thead><tr><th>Subject</th><th>This week score</th><th>Weekly CBT tests</th></tr></thead>
                  <tbody>{mySubjects.map((sub) => (
                    <tr key={sub}>
                      <td><b>{sub}</b></td>
                      <td style={{ width: 240 }}><div className="row" style={{ flexWrap: 'nowrap' }}><div className="grow"><Bar value={w.subjects[sub]?.score} /></div><ScoreBadge v={w.subjects[sub]?.score} /></div></td>
                      <td>
                        <div className="row" style={{ gap: 6 }}>
                          {tests.filter((t) => t.def.subject === sub).map((t) => (
                            <Badge key={t.def.id} tone={t.status === 'taken' ? (t.acc >= 70 ? 'good' : t.acc >= 50 ? 'mid' : 'low') : ''}>
                              {t.status === 'taken' ? `${weekLabel(t.def.week, week)}: ${t.result.score}/${t.result.questions}` : t.status === 'not_taken' ? `${weekLabel(t.def.week, week)}: not taken` : `${weekLabel(t.def.week, week)}: open`}
                            </Badge>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </Panel>
            )
          })}
        </div>
      )}
    </>
  )
}
