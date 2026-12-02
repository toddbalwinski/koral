# Continue here (handoff, updated 2026-12-02)

Work from the "level up the platform" request. Delete this file once the hosted steps below are done.

## Merged

#70 CSP + reading fonts, #71 attempt limits + draft-questions, #72 student privacy, #73 lazy pages,
#74 Pearl Drop + Angler Light (and the design-check fixes).

## Hosted Supabase (not yet done: needs a Supabase sign-in)

1. Apply, in order: `20261202000000_abuse_limits`, `20261202000001_student_privacy`,
   `20261202000002_pearl_drop_template`, `20261202000003_angler_light_template`.
2. Redeploy `draft-questions` (it uses the built-in `SUPABASE_SERVICE_ROLE_KEY` to give a failed draft back).
3. Check: `select * from cron.job;` lists `koral-purge-old-data`; `delete_student_data()` can delete from
   `auth.users` there; run the security advisor.
4. Update known-issues ("must be applied" lines) once done.

## Other leftovers

- Split `app.css` (~4,250 lines) into contiguous section files imported in the same order (now unblocked).
- Make the "Browser smoke test" CI job a required check on the main ruleset (admin).
- draft-questions still uses `claude-opus-5-5`; a cheaper model is the user's call.
- Older: hosted click-through with a test class, who may be a teacher, hosting (Vercel/Netlify).
