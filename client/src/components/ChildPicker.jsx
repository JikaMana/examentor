export function ChildPicker({ kids, child, pick }) {
  if (kids.length < 2) return null
  return (
    <div className="seg no-print" role="group" aria-label="Choose child">
      {kids.map((k) => (
        <button key={k.id} aria-pressed={k.id === child.id} onClick={() => pick(k.id)}>{k.name.split(' ')[0]}</button>
      ))}
    </div>
  )
}
