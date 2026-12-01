# Architecture Context

## Current repository
paphalum-gif/backspin-cv-tennis-demo

## Application
- Next.js App Router under src/app
- Shared UI/components under src/components
- Application utilities under src/lib
- Middleware under src/middleware.ts

## Data
- Supabase client libraries are installed.
- Database schema is tracked under supabase/schema.sql.
- Incremental migrations live under supabase/migrations.
- Row Level Security is enabled for core tournament/player/payment data and must not be bypassed.

## Deployment
- Netlify builds with npm run build.
- Netlify Next.js plugin is configured in netlify.toml.
- Production changes require human approval.

## Existing tournament architecture
The current schema already contains tournament-related entities and RLS policies. Do not create a second tournament model without first proving the existing model cannot support the requirement.

## Change strategy
1. Locate the existing pattern.
2. Reuse it.
3. Change the smallest safe surface.
4. Add tests for new behavior.
5. Keep migrations explicit and reversible where practical.
