# ExaMentor web app

React + Vite (plain JavaScript). Deploy this folder as its own repo (Netlify works out of the box).

## Setup

    cp .env.example .env     # set VITE_API_URL to your API address
    npm install
    npm run dev              # http://localhost:5173
    npm run build            # output in dist/

`VITE_API_URL` is baked in at build time. On Netlify add it under *Site settings > Environment variables*, then redeploy. The API's `CLIENT_URL` must be this site's address, or the browser will block requests.

`public/_redirects` and `netlify.toml` make page links such as `/parent/reports` work after a refresh.

## Roles

- **Admin:** register students (invite emails go to student and parent), tutors, timetable, weekly test and mock deadlines (with one-click generate), review and correct CBT results, send or resend reports, scoring settings, subjects, programme start date.
- **Tutor:** mark attendance (Full, Part 1/3, 1/2, 2/3, Absent), create assignments, grade uploaded photos, see own students.
- **Student:** upload assignment photos and CBT screenshots, deadlines, scores, attendance.
- **Parent:** child selector, today's attendance, history, results, weekly and monthly reports, Download PDF (opens the print dialog, choose Save as PDF).

## Public parent demo

Visit `/demo` to explore the parent platform using fictional sample data. The demo has its own `examentor_demo_v1` localStorage state and does not mount the authenticated app store or call the API. Its sample data, child selection, and tour status stay in the browser; use **Reset demo** to restore the initial sample family and restart the tour. Registration links leave the demo and use the normal account flow.

## Notes

- The scoring code in `src/lib/scoring.js` and `src/lib/dates.js` is identical to the copy in the API repo (`src/lib/`). If you change the formula, change both.
- Photos are private and load with the sign-in token, so they will not open from a plain link.
