# Student Resume Lab

Full-stack **student CV builder**: onboarding wizard → fifteen templates → inline-edit studio → JD match analysis → Markdown / print PDF. Optional Groq writing assists and JD scoring (offline stubs and keyword overlap without a key).

Built as original portfolio work — **not** the AskHWU FAQ chatbot, and **not affiliated** with any university or employer.

![Student Resume Lab — studio with live preview and AI assists](docs/ui-demo.png)

## Pitch

Collect name, contact, degree, skills, projects, and experience in a wizard. Generate a resume from that profile, edit text **inline** on the live preview, switch among fifteen templates without losing content, analyse a pasted job description, and export.

## Quick start

Postgres 14 must be running on `127.0.0.1:5433` before the API starts. The start commands ask for the Mac password.

```bash
sudo launchctl bootstrap system /Library/LaunchDaemons/postgresql-14.plist
```

If that service is already loaded:

```bash
sudo -u postgres /Library/PostgreSQL/14/bin/pg_ctl -D /Library/PostgreSQL/14/data start
```

Check:

```bash
/Library/PostgreSQL/14/bin/pg_isready -h 127.0.0.1 -p 5433
```

```bash
cd /Users/wajidali/Projects/resume-lab
cp .env.example .env
# set DATABASE_URL for local PostgreSQL 14 on port 5433
# optional: GROQ_API_KEY=...

npm install
npm run build

# create tables once Postgres is reachable
npm run migrate -w @resume-lab/api

# optional one-shot copy from the old SQLite file, before the first API start
npm run copy-sqlite

# terminal 1
npm run dev:api    # http://localhost:8787

# terminal 2
npm run dev:web    # http://localhost:5177
```

Demo login (seeded on API start): `demo@resume-lab.local` / `demo1234`

### Copy SQLite data into Postgres

Run this only after Postgres is up and the Prisma migration has created the tables. Stop the API first so SQLite is not being written.

1. Put the real `DATABASE_URL` in the repo-root `.env`. Keep the password out of git.
2. Apply the schema: `npm run migrate -w @resume-lab/api`
3. Copy: `npm run copy-sqlite`

The script opens `apps/api/data/resume-lab.db` read-only with `better-sqlite3`, inserts users, profiles, resumes, analyses, and snapshots in that order, and keeps IDs, JSON, ISO timestamps, and password hashes. A second run skips rows that already exist. It then compares row counts and spot-checks the demo user, one profile, one CV, one analysis, and one snapshot.

If `apps/api/data/resume-lab.db` is missing, the script skips the copy. Prisma migrate plus demo seed is enough.

Leave the SQLite file in place as a backup. Do not delete it. Start the API after the copy so seed can skip the demo user when that email already exists. If the API was started first, seed may create a new demo user with a different id; empty the Postgres tables and copy again before starting the API.

## Templates

`classic` · `compact` · `modern` · `sidebar` · `timeline` · `academic` · `banner` · `split` · `mono` · `editorial` · `minimal` · `ledger` · `pills` · `swiss` · `folio`

## Stack

| Layer | Tech |
| --- | --- |
| Web | Vite, React, TypeScript |
| API | Express, TypeScript, Prisma ORM 7, PostgreSQL |
| Shared | Zod schemas and types |
| Auth | bcryptjs, httpOnly session cookie |
| AI | Groq (`openai/gpt-oss-20b`) for writing assists and JD match, or deterministic stubs / keyword overlap |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build shared, API, and web |
| `npm run dev:api` | API on `:8787` |
| `npm run dev:web` | UI on `:5177` |
| `npm run migrate -w @resume-lab/api` | Apply Prisma migrations to Postgres |
| `npm run copy-sqlite` | One-shot copy from `apps/api/data/resume-lab.db` into Postgres |
| `npm run eval` | Stub analyser fixtures (keyword-overlap fallback) |
| `npm test` | Shared and API unit tests (also run in CI) |

## Licence

MIT © Wajid Ali