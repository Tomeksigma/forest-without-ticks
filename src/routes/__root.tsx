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
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SiteHeader, SiteFooter } from "@/components/site-layout";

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
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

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

const SITE_URL = "https://uwagakleszcze.pl";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => {
    const leafMatch = matches[matches.length - 1];
    const isNotFound =
      matches.length <= 1 ||
      matches.some((m) => m.status === "notFound" || Boolean(m._notFound));
    const rawPath = leafMatch?.pathname || "/";
    const normalizedPath =
      rawPath === "/" ? "/" : `/${rawPath.replace(/^\/+|\/+$/g, "")}`;
    const isNoIndexRoute = normalizedPath === "/admin" || isNotFound;
    const canonicalUrl = `${SITE_URL}${normalizedPath}`;

    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Uwaga Kleszcze!" },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Uwaga Kleszcze!" },
        { property: "og:locale", content: "pl_PL" },
        ...(!isNoIndexRoute
          ? [{ property: "og:url", content: canonicalUrl }]
          : []),
        { name: "twitter:card", content: "summary_large_image" },
        ...(normalizedPath === "/" && !isNotFound
          ? [
              {
                "script:ld+json": {
                  "@context": "https://schema.org",
                  "@graph": [
                    {
                      "@type": "WebSite",
                      "@id": `${SITE_URL}/#website`,
                      url: `${SITE_URL}/`,
                      name: "Uwaga Kleszcze!",
                      alternateName: [
                        "Uwaga Kleszcze",
                        "Uwaga Kleszcz!",
                        "Uwaga Kleszcz",
                        "uwagakleszcze.pl",
                      ],
                      description:
                        "Projekt edukacyjny dla uczniów techników leśnych: Strefa Edukacji, mapa kleszczy, symulator decyzji i ogólnopolski konkurs na mural.",
                      inLanguage: "pl-PL",
                    },
                    {
                      "@type": "EducationalOrganization",
                      "@id": `${SITE_URL}/#organization`,
                      name: "Uwaga Kleszcze!",
                      alternateName: ["Uwaga Kleszcze", "Uwaga Kleszcz!"],
                      url: `${SITE_URL}/`,
                      logo: `${SITE_URL}/favicon.png`,
                    },
                  ],
                },
              },
            ]
          : []),
      ],
      links: [
        ...(!isNoIndexRoute
          ? [{ rel: "canonical", href: canonicalUrl }]
          : []),
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,500;0,600;1,500&family=Work+Sans:wght@400;500;600&display=swap",
        },
        { rel: "stylesheet", href: appCss },
        {
          rel: "icon",
          href: "/favicon-32x32.png?v=2",
          type: "image/png",
          sizes: "32x32",
        },
        {
          rel: "icon",
          href: "/favicon.png?v=2",
          type: "image/png",
          sizes: "512x512",
        },
        { rel: "icon", href: "/favicon.ico?v=2", type: "image/x-icon" },
        {
          rel: "apple-touch-icon",
          href: "/apple-touch-icon.png?v=2",
          sizes: "180x180",
        },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <SiteHeader />
      <Outlet />
      <SiteFooter />
    </QueryClientProvider>
  );
}
