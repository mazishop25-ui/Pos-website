# Deployment notes

- Push the repository to GitHub.
- Deploy `apps/api` as a Node service on a backend host and attach managed PostgreSQL. Set all environment variables in the host dashboard, never in Git.
- Run Prisma migrations as a release step.
- Deploy `apps/web` as a static Vite site (GitHub Pages, Vercel or Netlify). Set `VITE_API_URL` to the deployed API URL at build time.
- Configure CORS `WEB_ORIGIN` to the exact frontend origin.
- Do not point production POS at the live Admin Panel until API credentials, sync semantics, idempotency and security review are complete.
