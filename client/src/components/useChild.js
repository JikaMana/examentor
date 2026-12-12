import { useState } from 'react'
import { useStore } from '../store'

// Parent's selected child, remembered between pages.
export function useChild() {
  const { db, user, isDemo, selectedChildId, setSelectedChildId } = useStore()
  const kids = db.students.filter((s) => s.parentId === user.refId)
  const fromLink = new URLSearchParams(window.location.search).get('child')
  const saved = isDemo
    ? selectedChildId
    : kids.some((k) => k.id === fromLink) ? fromLink : localStorage.getItem('examentor.child')
  const [id, setId] = useState(kids.some((k) => k.id === saved) ? saved : kids[0]?.id)
  const currentId = isDemo ? saved : id
  const pick = (x) => {
    if (isDemo) setSelectedChildId(x)
    else {
      localStorage.setItem('examentor.child', x)
      setId(x)
    }
  }
  return { kids, child: kids.find((k) => k.id === currentId) || kids[0], pick }
}
