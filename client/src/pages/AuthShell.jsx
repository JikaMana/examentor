export function AuthShell({ headline, text, children }) {
  return (
    <div className="auth">
      <div className="art">
        <img src="/logo-dark.png" alt="Burhan Tutors" />
        <div className="stack">
          <h1>{headline}</h1>
          <p>{text}</p>
        </div>
        <p className="small">ExaMentor by Burhan Tutors</p>
      </div>
      <div className="form">{children}</div>
    </div>
  )
}
