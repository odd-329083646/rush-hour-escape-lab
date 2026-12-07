# Rush Hour Escape Lab

A Rush Hour-style parking puzzle game built with React, TanStack Start, Vite, and Tailwind CSS.

## Local development

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Configure the Supabase environment variables in a local `.env` file. Do not commit credentials.

## Build and deploy

The project uses Nitro's Vercel preset. Set these variables in the Vercel project settings for the deployment environments:

- `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the browser client.
- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for server-side Supabase requests.
- `SUPABASE_SERVICE_ROLE_KEY` for privileged server-side operations. Keep this secret and never expose it with a `VITE_` prefix.

If you use Drizzle Kit to manage database migrations, configure `DATABASE_URL` for the migration database connection.

Build with:

```sh
npm run build
```

## Checks

```sh
npx tsc --noEmit
npm test
```
