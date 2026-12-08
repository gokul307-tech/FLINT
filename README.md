# FLINT

Build consistency. Track progress. Become better.

FLINT is a habit tracking and personal productivity app built with Next.js App Router, React, TypeScript, and Tailwind CSS.

## Current implementation status

The dashboard is an interactive frontend preview. Its sample habits, completion rate, streak, weekly chart, and activity heatmap are illustrative only; they are not connected to a database and must not be treated as real user analytics. Habit changes currently live in component state and reset on reload. Supabase authentication and persistence are not yet wired into the UI.

## Local development

Requirements: Node.js 20.9+ and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from the project's API settings. The publishable/anon key is intended for browser use; never put a service-role key in a `NEXT_PUBLIC_` variable.
3. Apply `supabase/migrations/202612080001_initial_schema.sql` to the new project using the Supabase SQL editor or Supabase CLI. Review migrations before applying them to any existing database.
4. Configure Supabase Auth email confirmation and the local/deployed redirect URLs in the Supabase dashboard.

The migration enables row-level security on every user-owned table and scopes records to `auth.uid()`. Browser notifications only work while a compatible browser context is available; reliable closed-app delivery requires a separately configured scheduled backend.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key protected by RLS |

No secrets belong in source control. `.env*` files are ignored by Git.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Automated tests are not configured yet. Do not deploy until Supabase credentials, Auth redirects, production database policies, and the remaining application flows are configured and verified.
