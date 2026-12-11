# Daylight — Daily Planner

A responsive daily planner with editable Health, Getting Rich, and Career checklists. It can run as a static site on Vercel. Checklist data is stored as JSON in Supabase for account-based sync between devices, while a local browser copy remains available offline.

## Enable cross-device sync

1. Create a Supabase project.
2. In its SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). This creates the JSONB data table and row-level security policies so each signed-in account can access only its own planner row.
3. In Supabase Authentication settings, set the site URL to your deployed Vercel URL and allow that URL as a redirect. Add `http://localhost:8765` as a redirect if you use the local preview.
4. Put your project URL and **publishable/anon key** in `supabase-config.js`.
5. Deploy the updated files to Vercel. Open the app on each device and use **Sign in to sync** with the same email address.

The browser key is public by design; never put a Supabase service-role key in this app. Keep the SQL row-level security policies enabled. The app saves your checklist setup and today's checkboxes in one JSON document. Daily completion resets when the local date changes; your checklist setup stays saved.

Until Supabase is configured, the app continues to save to that browser's local storage only.

## Run locally

Because the cloud client uses browser modules and authentication redirects, serve the folder over HTTP instead of opening `index.html` as a `file://` URL. For example, run `python -m http.server 8765` from this folder and open `http://localhost:8765`.
