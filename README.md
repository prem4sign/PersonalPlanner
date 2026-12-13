# Daylight — Daily Planner

A responsive daily planner with editable Health, Getting Rich, and Career checklists. Planner settings and daily completions are stored as JSON in Supabase and sync between devices when signed in. A local browser copy remains available as a fallback.

## Connect Supabase

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) once in the SQL Editor. It creates one JSONB planner record per signed-in user, grants only the required signed-in table operations, and enables row-level security.
2. In **Project Settings → API Keys** (or **Connect**), copy the project URL and **publishable key** (`sb_publishable_…`). Never use a secret/service-role key in the browser.
3. Add the publishable key to `supabase-config.js`. The project URL is already filled in.
4. In **Authentication → URL Configuration**, add your deployed Vercel URL to the allowed redirect URLs. Add `http://localhost:8765` for local preview.
5. Deploy the updated app. Use **Sign in to sync** and enter the same email on each device. Supabase sends a magic link; after the first user is created, you can disable new signups in Supabase Auth if only your account should be able to sign in.

The browser key is public by design. The row-level security policies ensure a signed-in account can read and change only its own planner record. Table grants and RLS are separate controls, so both are configured in the SQL file.

## Run locally

Serve this folder over HTTP (for example, `python -m http.server 8765`) and open `http://localhost:8765`. Opening `index.html` as a `file://` URL still supports local-only use, but email redirects require an HTTP URL configured in Supabase.
