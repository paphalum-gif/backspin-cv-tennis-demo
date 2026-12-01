# Backspin AI Development Agent

This directory is the project context and operating contract for the Backspin AI Development Agent.

## Mission
Turn a product requirement into a safe, reviewable engineering change:
requirement -> inspect -> plan -> implement -> test -> PR -> preview -> human approval -> production.

## Non-negotiables
- Read existing code and schema before changing them.
- Reuse existing patterns/components before creating new ones.
- Never guess business rules when project context is available.
- Never bypass Supabase RLS.
- Never write directly to production without explicit human approval.
- Never deploy production without explicit human approval.
- Stop when requirements conflict with locked business rules or when a destructive change is proposed.

## Current stack
- Next.js 15
- React 19
- TypeScript 5
- Supabase JS / SSR
- PostgreSQL via Supabase
- Netlify deployment
- GitHub as source control

## Agent workflow
1. Understand the request.
2. Inspect repository, docs, schema, and relevant existing implementation.
3. Produce a concise implementation plan and identify risks.
4. Implement on an isolated branch.
5. Run available lint/type/test/build checks.
6. Review the diff for scope, security, regressions, and unnecessary changes.
7. Create a PR with evidence.
8. Deploy/check preview when available.
9. Stop before production and request human approval.
