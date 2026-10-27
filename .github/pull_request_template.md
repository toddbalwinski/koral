## What changed

<!-- A sentence or two. Link the roadmap or backlog item if there is one. -->

## Checklist

- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, and `npm run build` pass
- [ ] Database changes are a NEW migration (never an edited one), `src/lib/database.types.ts` is updated,
      and `supabase/tests/behaviors.sql` covers new behavior (`npm run test:db`)
- [ ] The migration has been applied to the Supabase project (or the PR says it still needs to be)
- [ ] `context/` is updated (changelog, status, roadmap/backlog as needed)
