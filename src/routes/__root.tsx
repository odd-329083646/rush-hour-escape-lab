import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { blApi } from "@/engine/blApi";
import { applyDocumentLang, useI18n } from "../lib/i18n";
import { Toaster } from "@/components/ui/sonner";
import { useProfileSync } from "@/hooks/useProfile";
import { useAudioSync } from "@/hooks/useAudio";
import { useSettings } from "@/hooks/useSettings";
import portraitCity from "@/assets/toy-city-portrait.jpg.asset.json";
import landscapeCity from "@/assets/toy-city-landscape.jpg.asset.json";
import { DuelInvitationsProvider } from "@/hooks/useDuelInvitations";
import { DuelInvitationNotification } from "@/components/duel-invitation";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      {
        title:
          "Rush Hour - Vanishing Cars Edition | שעת שיא - גרסת המכוניות המוסתרות",
      },
      {
        name: "description",
        content:
          "שחקו אונליין במשחק שעת שיא (Rush Hour) בגרסת המכוניות המוסתרות - משחק חשיבה ואתגרי חניה מאתגרים. A Rush Hour style parking puzzle with vanishing cars.",
      },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Rubik:wght@400;500;600;700;800&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      {
        rel: "preload",
        as: "image",
        href: "/toy-city-landscape.webp",
        type: "image/webp",
        media: "(min-width: 768px)",
      },
      {
        rel: "preload",
        as: "image",
        href: "/toy-city-portrait.webp",
        type: "image/webp",
        media: "(max-width: 767px)",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <head>
        <HeadContent />
      </head>
      <body>
        <picture className="city-backdrop" aria-hidden="true">
          <source
            type="image/webp"
            media="(min-width: 768px)"
            srcSet="/toy-city-landscape.webp"
          />
          <source media="(min-width: 768px)" srcSet={landscapeCity.url} />
          <source type="image/webp" srcSet="/toy-city-portrait.webp" />
          <img src={portraitCity.url} alt="" />
        </picture>
        <div className="city-shade" aria-hidden="true" />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  useProfileSync();
  useAudioSync();
  const { darkMode } = useSettings();
  const { queryClient } = Route.useRouteContext();

  useI18n();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    // Recover from stale chunks after a rebuild/deploy: reload once.
    const onPreloadError = (event: Event) => {
      if (sessionStorage.getItem("chunk_reload")) return;
      event.preventDefault();
      sessionStorage.setItem("chunk_reload", "1");
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    const clear = window.setTimeout(() => sessionStorage.removeItem("chunk_reload"), 10000);
    return () => {
      window.removeEventListener("vite:preloadError", onPreloadError);
      window.clearTimeout(clear);
    };
  }, []);

  useEffect(() => {
    applyDocumentLang();
    blApi.profile.getProfile(blApi.ports.storage); // creates a random username on first load
    void blApi.game.loadPuzzles();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <DuelInvitationsProvider>
        <Outlet />
        <DuelInvitationNotification />
      </DuelInvitationsProvider>
      <Toaster />
    </QueryClientProvider>
  );
}