# Student Resume Lab

Full-stack **student CV builder**: onboarding wizard → ten templates → inline-edit studio → JD match analysis → Markdown / print PDF. Optional Groq writing assists (offline stubs without a key).

Built as original portfolio work — **not** the AskHWU FAQ chatbot, and **not affiliated** with any university or employer.

![Student Resume Lab — studio with live preview and AI assists](docs/ui-demo.png)

## Pitch

Collect name, contact, degree, skills, projects, and experience in a wizard. Generate a resume from that profile, edit text **inline** on the live preview, switch among ten templates without losing content, analyse a pasted job description, and export.

## Quick start

```bash
cd /Users/wajidali/Projects/resume-lab
cp .env.example .env
# optional: GROQ_API_KEY=...

npm install
npm run build

# terminal 1
npm run dev:api    # http://localhost:8787

# terminal 2
npm run dev:web    # http://localhost:5177
```

Demo login (seeded on API start): `demo@resume-lab.local` / `demo1234`

## Templates

`classic` · `compact` · `modern` · `sidebar` · `timeline` · `academic` · `banner` · `split` · `mono` · `editorial`

## Stack

| Layer | Tech |
| --- | --- |
| Web | Vite, React, TypeScript |
| API | Express, TypeScript, better-sqlite3 |
| Shared | Zod schemas and types |
| Auth | bcryptjs, httpOnly session cookie |
| AI | Groq (`openai/gpt-oss-20b`) or deterministic stubs |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build shared, API, and web |
| `npm run dev:api` | API on `:8787` |
| `npm run dev:web` | UI on `:5177` |
| `npm run eval` | Stub analyser fixtures |
| `npm test` | Unit / shared checks (if present) |

## Licence

MIT © Wajid Ali