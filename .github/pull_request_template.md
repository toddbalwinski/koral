## What changed

<!-- A sentence or two. Link the roadmap or backlog item if there is one. -->

## Checklist

- [ ] `npm run verify` passes locally (and `npm run e2e` for screens, `npm run test:db` for the database) before
      pushing: CI minutes are shared by the class. Open the PR as a draft while still working (drafts skip CI).
- [ ] Database changes are a NEW migration (never an edited one), `src/lib/database.types.ts` is updated,
      and `supabase/tests/behaviors.sql` covers new behavior (`npm run test:db`)
- [ ] The migration has been applied to the Supabase project (or the PR says it still needs to be)
- [ ] `context/` is updated (changelog, status, roadmap/backlog as needed)
