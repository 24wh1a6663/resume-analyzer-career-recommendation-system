# CareerLens — Smart Resume Analyzer and Career Recommendation System

A full-stack career intelligence web application built with **React 19, TypeScript, Vite, Tailwind CSS, Express, SQLite (`node:sqlite`), Recharts, and `@google/genai`**.

## Implemented Modules

- **Authentication & RBAC**: Registration, login, scrypt password hashing, JWT access tokens (held in memory), rotating HttpOnly refresh tokens, password reset flow, and isolated Administrator Console with first-run claim or `ADMIN_PASSCODE`.
- **Resume Upload & Parsing**: Drag-and-drop PDF & DOCX upload with 10MB limit, MIME + magic-byte signature validation (`%PDF-`, `PK\x03\x04`), `pdfjs-dist` + `mammoth` extraction, optional Gemini OCR for scanned PDFs, and synthetic DOCX sample resume generation.
- **AI & NLP Resume Analysis**: 10-dimension Resume Quality Score (0–100), ATS Compatibility Indicator with explicit estimation disclaimer, normalized skill extraction across 70+ taxonomy entries, weakness diagnostics, and actionable rewrite examples.
- **Explainable Career Recommendation Engine**: 15 seeded benchmark career roles combining weighted skill matching, TF-IDF cosine similarity, and user preference tuning.
- **Job Description Matching**: Side-by-side comparison distinguishing required vs preferred skills, keyword coverage, and multi-role comparison history.
- **Skill Gap Analysis & Learning Roadmap**: Available vs partial vs missing skills breakdown, effort estimates, multi-phase learning modules, interactive topic completion persistence, and curated official documentation links.
- **Resume Improvement & Export Builder**: Before-and-after phrasing proposals requiring explicit user approval before editing, with real `.pdf` (`pdfkit`) and `.docx` (`docx`) binary export.
- **Job Discovery (Sample Dataset)**: Searchable, multi-filter opportunity explorer clearly labeled as a development sample dataset with persistent saved bookmarks.
- **Admin Dashboard**: Aggregated platform metrics, quality score distributions, user status controls, skill taxonomy CRUD, audit logs, and error logs—strictly isolating private user resume text.

## Local Installation & Running

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Running Tests & Verification

```bash
npm run lint
npm test
npm run build
```

## Docker Deployment

```bash
docker compose up --build -d
```
