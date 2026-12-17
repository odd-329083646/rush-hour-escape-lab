# Rush Hour Escape Lab | שעת שיא - גרסת המכוניות המוסתרות

A Rush Hour-style parking puzzle game built with React, TanStack Start, Vite, and Tailwind CSS.

שחקו אונליין במשחק שעת שיא (Rush Hour) בגרסת המכוניות המוסתרות: [https://rush-hour-escape-lab.vercel.app/](https://rush-hour-escape-lab.vercel.app/)

## Local development

Install dependencies and start the development server:

```sh
npm install
npm run dev
```
Configure the Supabase environment variables in a local .env file. Do not commit credentials.

## Build and deploy
The project uses Nitro's Vercel preset. Configure the following environment variables in the Vercel project settings for your deployment environments:

VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the browser client.

SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for server-side Supabase requests.

SUPABASE_SERVICE_ROLE_KEY for privileged server-side operations. Keep this secret and never expose it with a VITE_ prefix.

If you use Drizzle Kit to manage database migrations, configure DATABASE_URL for the migration database connection.

Build with:

```sh
npm run build
```

## Checks
Run type-checking and tests:

```sh
npx tsc --noEmit
npm test
```