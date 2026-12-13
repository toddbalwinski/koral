# Deploying Koral

Koral is a static site (Vite build in `dist/`) that talks to Supabase from the browser. Any static host works;
the repo is set up for **Vercel** (`vercel.json`) and **Netlify** (`public/_redirects`, `public/_headers`).
Both send every path that isn't a file to `index.html`, so links like `/classes/<id>/insights` survive a refresh,
and both set basic security headers.

## First deploy (Vercel, about 10 minutes)

1. vercel.com -> Add New -> Project -> import `uva-cs4971-f26/orange-09`. Vercel reads `vercel.json`
   (framework Vite, build `npm run build`, output `dist`).
2. Settings -> Environment Variables (Production and Preview):
   - `VITE_SUPABASE_URL` = `https://<project-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = the project's anon key (public by design; RLS protects the data)
     Never put a service-role key or any other secret in a `VITE_*` variable: it ships to every browser.
3. Deploy. Note the URL (e.g. `https://koral.vercel.app`).
4. Supabase dashboard -> Authentication -> URL Configuration:
   - Site URL: the production URL.
   - Redirect URLs: add the production URL, and `https://*-<team>.vercel.app` for preview deploys.
     Sign-in sends people back to `window.location.origin` (`src/lib/auth.ts`), so the origin must be listed.
5. Google Cloud console (the OAuth client Supabase uses): nothing changes; Google redirects to Supabase, which
   redirects to the site.
6. Smoke check on the live URL: sign in as a teacher and a student, open a class, refresh on
   `/classes/<id>/students` (it must not 404), play a game, then check
   `select * from public.client_errors order by created_at desc limit 20;` in the SQL editor.

Every push to `main` then deploys production; every PR gets a preview URL.

## The first teacher

Teacher accounts need an invite code from another teacher, so a fresh project has nobody to invite the first one.
After that person signs in with Google once (they land on "Who are you?"; don't pick a role), run this in the
Supabase SQL editor, which runs as the database owner:

```sql
update public.profiles set role = 'teacher'
where role is null and id = (select id from auth.users where email = 'first.teacher@example.org');
```

Then they reload, and invite everyone else from Settings -> Invite a teacher. On the hosted project the team's three
accounts were already teachers when invites arrived (2026-12-10) and kept the role. Demo mode and the smoke test
also accept the code `TEACHER123`; the real database has no such code.

## Netlify instead

New site from Git -> build command `npm run build`, publish directory `dist`; the same two environment
variables; the same Supabase URL configuration. `public/_redirects` and `public/_headers` are copied into `dist`.

## Database changes

Site deploys don't touch the database. The **Deploy database** workflow (`.github/workflows/deploy-db.yml`) runs
`supabase db push` whenever migrations land on `main`, so only new ones run and each is recorded in the hosted
history. **On since 2026-12-10**: the repository secret `SUPABASE_DB_URL` (Settings -> Secrets and variables ->
Actions) holds the Session pooler connection string (Supabase -> Connect -> Session pooler, user
`postgres.<project-ref>`, host `aws-0-<region>.pooler.supabase.com:5432`, database password filled in). The direct
`db.<ref>.supabase.co` address is IPv6-only and GitHub's runners can't reach it. The first run (started by hand,
2026-12-10) connected and reported "Remote database is up to date." Without the secret the workflow skips itself.
To re-run it: `gh workflow run deploy-db.yml --ref main`. If the database password is reset, update the secret.

It refuses to run while the hosted history has a migration the repo doesn't (none today: the stray
`20261203000002_puffer_launch_template` record was removed on 2026-12-06, and Puffer Launch's migration is now
`20261207000002`, which uses `add value if not exists` because the hosted enum already has the value). Remove any
such entry with `supabase migration repair --status reverted <version>` before adding the secret.

Code that calls a new RPC or column must not reach production before its migration.
