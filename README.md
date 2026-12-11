# FLINT

Build consistency. Track progress. Become better.

FLINT is a responsive habit-tracking app built with Next.js 16 App Router, React, TypeScript, Tailwind CSS, and Supabase Auth/PostgreSQL.

## Current status

Phase 2 connects the sign-up, sign-in, sign-out, and protected dashboard flows to Supabase SSR. Authenticated dashboard data and habit mutations use the signed-in user's verified claims and the database migration's RLS policies. Habits support `simple_daily`, `flexible_schedule`, and `measurable_target` tracking, including edit, archive/restore, delete, daily completion, and measurable progress snapshots.

The database migration is included but has **not** been applied to any Supabase project. Until it is applied, dashboard data operations show a setup state. Auth and database integration have not been exercised against a migrated live project in this workspace.

## Local development

Requires Node.js 22 or newer and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` using the project's URL and publishable/anon key. Never place a service-role key in browser code or a `NEXT_PUBLIC_` variable.
3. Review `supabase/migrations/202612080001_initial_schema.sql`, then apply it to the intended Supabase project using the SQL editor or Supabase CLI. The migration creates the tables and RLS policies required by the app. Do not apply it to a production project until you have reviewed and approved it.
4. Enable email confirmation as desired in Supabase Auth. Add `http://localhost:3000/auth/callback` to the Auth redirect allow list for local use.
5. For deployment, set `NEXT_PUBLIC_SITE_URL` to the exact deployed origin and add `<origin>/auth/callback` to the Supabase redirect allow list. The app defaults to `http://localhost:3000` when this optional variable is absent.

RLS must remain enabled. The app does not use a service-role key. Server actions derive user ownership from verified session claims; reads and writes also include the authenticated user's ID, and database policies enforce ownership independently.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

The automated suite covers authentication input/actions, safe confirmation redirects, habit form validation, schedule calculations, timezone date handling, and owner scoping in mocked server-action requests. It does not replace integration tests against an applied migration or verify live Supabase RLS behavior.

## Known scope limits

- Calendar history, streak calculations, analytics, goals, reminder delivery, profile editing, and password recovery are not part of this Phase 2 implementation.
- Measurable progress is stored as a dated snapshot; each update replaces the displayed daily value by adding a new snapshot. Progress is capped at the habit target.
- Browser email verification requires the Supabase Auth redirect configuration described above.
- No migrations are run automatically by the application.
