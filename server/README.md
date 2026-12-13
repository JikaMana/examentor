# ExaMentor API

Node.js + Express + MongoDB Atlas + Cloudinary. Deploy this folder as its own repo.

## 1. Accounts you create (all have free plans)

| Service              | What for                             | What you copy into `.env`                                                                                                                                                                          |
| -------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **MongoDB Atlas**    | database                             | `MONGODB_URI` (Connect > Drivers). Add a database name, e.g. `/examentor`. Under _Network Access_ allow `0.0.0.0/0` (hosts have changing IPs; the password protects it).                           |
| **Cloudinary**       | photos and screenshots               | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (Settings > API Keys)                                                                                                       |
| **Resend**           | emails (invites, reports, reminders) | `RESEND_API_KEY`. Verify your domain (burhantutors.com) in Resend, then set `EMAIL_FROM=ExaMentor <reports@burhantutors.com>`. Without a verified domain Resend only delivers to your own address. |
| Anthropic (optional) | more accurate screenshot reading     | `ANTHROPIC_API_KEY`                                                                                                                                                                                |

Also set `JWT_SECRET` (long random string, see `.env.example`), `CLIENT_URL` (your Netlify address), and `ADMIN_EMAIL` / `ADMIN_PASSWORD` for the first admin.
Set `BURHAN_TUTORS_EMAIL` to the address that should receive monthly finance emails. It defaults to `ADMIN_EMAIL`.

## 2. Run locally

    cp .env.example .env     # fill it in
    npm install
    npm start                # http://localhost:4000, check /healthz

On first start it creates the settings and the admin account. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then change the password under Account.

## 3. Deploy (Render, free)

1. Push this folder to GitHub as its own repo.
2. Render > New > Web Service > pick the repo. Build `npm install`, start `npm start` (or use `render.yaml`).
3. Add every variable from `.env.example` in the Environment tab. Set `CLIENT_URL` to your Netlify URL.
4. Free Render services sleep when idle. The scheduler needs the API awake, so use the included GitHub Action: in the repo's _Settings > Secrets and variables > Actions_ add `API_URL` (your Render URL) and `CRON_SECRET` (same value as in Render). It pings the API every 15 minutes, which also keeps it awake.
5. Open `https://YOUR-API/healthz`. It should show `"db":true`, `"storage":"cloudinary"`, `"email":"resend"`.

## What the server does on its own

Every 15 minutes (and when the GitHub Action calls `/api/cron/run`):

- **Weekly reports** are emailed to the parent once every class, assignment and test deadline of that week has passed and attendance is marked. If assignments are still waiting for grades it waits up to 48 hours, then sends anyway.
- **Monthly reports** are emailed after week 4 of the month and the second mock deadline.
- **Student reminders** for assignments and tests due within 24 hours (one email per day).
- **Tutor reminders** for classes with no attendance after 30 minutes, again after 24 hours, plus a daily digest to the admin.
- **Student fee renewals** are emailed to Burhan Tutors on the 4th of each month.
- **Tutor payout summaries** are emailed on the 30th (or the final day of February), using only students marked Paid and the tutors' latest bank details.
  Each email is recorded so nothing is sent twice. Failed sends are retried up to 5 times. Admins can also resend from the Reports page.

## Student and tutor finance database

The admin-only Finance database page reads the current MongoDB records and can download a six-sheet `.xlsx` workbook. Billing periods and the 4th/30th email schedule use the `Africa/Lagos` timezone. Student fee statuses are tracked per billing month and are marked Paid/Unpaid manually by an admin; changing a student's plan or subjects recalculates the current month's fee. Tutor pay is 60% of the standard subject fee for each enrolled student whose fee is Paid. Student discounts do not reduce tutor pay.

Full JAMB requires English and exactly three other subjects, costs ₦20,000, and includes CBT activation. Other plans use the per-subject pricing rule. For Full JAMB students, Mathematics is assigned to the Further Mathematics class. Students are assigned to the first subject class with an open seat; each slot is capped at 10 and admins can move a student between slots from Admin > Students. Class schedule defaults are editable in Admin > Settings. Existing class-session rosters are kept intact during migration to preserve attendance history; if a subject has more than 20 existing students, the server warns that their assignments need manual review.

Monthly payment records begin when this feature is first deployed. Earlier months are not backfilled because their historical fee and payment status cannot be reconstructed reliably.

## CBT screenshot reading

`src/lib/reader.js`. With `ANTHROPIC_API_KEY` the screenshot is read by Claude vision; otherwise by built-in OCR (tesseract, language data is bundled, no download). Results are validated (score cannot exceed the number of questions; the four mock subjects must add up to the overall). Anything doubtful is saved as "unreadable": the student is asked for a clearer screenshot, the admin gets an alert and an email, and can open the image and type the numbers in. **The text parser was written without access to real MySchool screenshots. Try a few real ones early; if OCR misreads them, set `ANTHROPIC_API_KEY` or adjust the patterns in `parseWeeklyText` / `parseMockText`.**

## Security notes

- Passwords hashed with bcrypt; 8 failed logins lock an account for 15 minutes; login and password-reset are rate limited.
- Every route checks the person's role and ownership. Parents see only their own children, students only themselves, tutors only their own classes and students (the server filters the data, not just the screen).
- Photos are private. They are served only through `/api/files/:id` after an access check. Cloudinary files are stored as `authenticated` (if your plan rejects that, set `CLOUDINARY_ASSET_TYPE=private`).
- Sessions last 7 days and end when the password changes.
- You are storing children's data. Add a privacy notice and get parental consent at registration; check Nigerian data protection (NDPA) requirements with a local adviser.
- Turn on Atlas backups or export regularly; the free cluster has limited backup options.

## API map (all under `/api`, JSON, `Authorization: Bearer <token>`)

Auth: `POST /auth/login`, `GET /auth/me`, `GET|POST /auth/invite/:token`, `POST /auth/forgot`, `POST /auth/reset/:token`, `POST /auth/change-password`
Everyone: `GET /bootstrap` (the data that person may see), `GET /files/:id`
Admin (`/admin/...`): `students`, `tutors`, `database` (read and mark monthly payment status), `database/export.xlsx` (admin-only workbook download), `students/:id/slot`, `classes`, `test-defs` (+`generate`), `mock-defs` (+`generate`), `settings`, `tests/:id` (correct), `alerts/:id/resolve`, `reports/send`, `jobs/run`, `users/:id/resend-invite`
Tutor: `PATCH /tutor/profile`, `PUT /attendance/:classId`, `POST /assignments`, `PATCH /assignments/:id`, `PATCH /submissions/:id/grade`
Student: `POST /assignments/:id/submit` (photos), `POST /tests/upload` (screenshot)
Scheduler: `POST /cron/run` with header `x-cron-secret`

## Scaling note

`GET /bootstrap` returns everything a person may see in one call. That is fast for a few hundred students. If the academy grows well beyond that, split it into per-page endpoints.
