// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const localSupabaseServerEnv: Plugin = {
  name: "local-supabase-server-env",
  config(_config, { command, mode }) {
    if (command !== "serve") return;
    // Vite exposes VITE_* values to the client, but server functions read process.env.
    const env = loadEnv(mode, process.cwd(), "");
    for (const key of [
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
    ]) {
      if (!process.env[key] && env[key]) process.env[key] = env[key];
    }
  },
};

export default defineConfig({
  vite: { plugins: [localSupabaseServerEnv] },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
