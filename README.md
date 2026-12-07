# Korlance Practice

**Practice Daily. Become Unstoppable.**

Korlance Practice is a free, production-ready MCQ practice platform by Korlance covering **16 technical and business domains** with **3,200 curated questions** (200 unique MCQs per domain), smart unseen-question cycling, instant explanations, **Ask Korlance AI** (powered by Google Gemini), analytics dashboards, leaderboards, and a full Admin Command Center.

---

## Features

- **16 Career Domains (3,200 Curated MCQs)**:
  Data Science, Web Development, AI/ML, Python, Databases, Cyber Security, IoT, AutoCAD, Digital Marketing, Finance, Data Analytics, App Development, UI/UX Design, VLSI Design, Embedded Systems, and Cloud Computing.
- **Smart Unseen Question Engine**:
  Tracks `seen_questions` per student & domain, always serving unseen questions first, shuffling options every session, and resetting the cycle only after all 200 questions are exhausted.
- **Instant Feedback & Bookmarks**:
  Check answers immediately with detailed explanations, skip questions, bookmark tough items, and review full topic-wise breakdowns at the end.
- **Ask Korlance AI**:
  Context-aware floating AI tutor powered by Google Gemini API (server-side only, rate-limited per user, persistent chat history, safe against revealing unanswered questions).
- **Authentication**:
  Direct 4-field Student Login (Full Name, `@gmail.com` address, College Name, 10-digit Indian mobile number) with DB-backed rate limiting and secure `httpOnly` session cookies, plus optional Google Sign-In and passcode-protected Admin portal.
- **Student Dashboard & Leaderboard**:
  KPIs, daily streak, score trend chart, domain performance chart, weak-topics list, profile picture upload, and weekly/all-time leaderboards.
- **Admin Command Center**:
  Student analytics, search/filters/sort, per-student detail view with AI chat logs, CSV/Excel export, and Question Bank Manager with CSV import.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Database**: PostgreSQL (Neon) + Prisma ORM
- **Auth**: NextAuth.js (Direct 4-field Student Login, Admin Passcode, optional Google OAuth)
- **Charts**: Recharts
- **AI**: Google Gemini API (`GEMINI_API_KEY` / `GEMINI_MODEL`)
- **Email**: Gmail SMTP (`nodemailer`)

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your credentials:
   ```bash
   cp .env.example .env
   ```

3. **Push schema & seed 3,200 questions**
   ```bash
   npx prisma generate
   npx prisma db push
   npm run validate:questions
   npm run db:seed
   ```

4. **Run development server**
   ```bash
   npm run dev
   ```

---

## Environment Variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Neon) |
| `NEXTAUTH_URL` | Canonical app URL (`http://localhost:3000` or your Vercel URL) |
| `NEXTAUTH_SECRET` | Random 32+ character secret for signing JWT sessions |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 Client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 Client Secret |
| `ADMIN_EMAIL` | Comma-separated admin Gmail(s), e.g. `korlance256@gmail.com` |
| `ADMIN_PASSCODE` | Optional passcode for quick Admin tab login |
| `GEMINI_API_KEY` | Google Gemini API key for Ask Korlance AI (optional; chat hides if unset) |
| `GEMINI_MODEL` | Optional Gemini model override (default `gemini-2.5-flash`) |

---

## Credits & Contact

- **Leadership**: Founder: Dr. Vasu | CEO: Dr. Harish Kumar
- **Developed by**: Kamalesh Upadhyay
- **Phone**: 9963512006
- **Email**: korlance256@gmail.com
- **Address**: Korlance, Axis Bank building, RBI layout, Kothanur Main Road, JP Nagar 7th Phase, Bengaluru, 560078.
