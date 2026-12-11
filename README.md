# Daylight — Daily Planner

A responsive daily planner with editable Health, Getting Rich, and Career checklists. On Vercel, the planner can keep one durable `planner.json` file in a **private Vercel Blob store**. A local browser copy is also kept as a fallback.

## Enable private Vercel storage

1. In the Vercel project, open **Security → Deployment Protection** and select **Vercel Authentication** with **All Deployments**. This keeps the app and its API limited to people who have access to your Vercel project.
2. Open **Storage**, create a **private** Blob store, and connect it to this project. Vercel adds the `BLOB_READ_WRITE_TOKEN` needed by the server function.
3. Deploy this project. The first load creates `planner.json`; later visits read and update that same file.

The JSON file lives in Vercel Blob storage, not in the deployed source directory. Vercel deployments are read-only and function filesystem writes are temporary, so a file placed beside the app would not be durable. Private Blob reads and writes are served by the `/api/planner` function.

Your planner data is not a public Blob. Also keep Deployment Protection set to **All Deployments** so other people cannot open the app or call its API. A private GitHub repository alone does not restrict access to the deployed site.

## Local use

Open `index.html` for local-only use. For full API behavior, deploy to Vercel with a connected private Blob store. Until the API is available, the app saves to the current browser's local storage.

Checklist setup and today's completions are stored together as JSON. Daily completion resets when the local date changes; checklist items stay saved.
