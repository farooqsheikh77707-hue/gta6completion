"use client";

/**
 * The last resort, shown when the root layout itself fails.
 *
 * It replaces <html> entirely, so everything it needs has to be here: the
 * lang attribute, the viewport, and its own colours — the stylesheet may be
 * exactly what failed to load, so this cannot rely on one. Inline styles are
 * the right call for this one file and nowhere else.
 *
 * It says the one thing a person in this situation needs to hear, which is
 * that their progress is still there. It is stored in their browser, so a
 * server error cannot have touched it.
 */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, follow" />
        <title>Something went wrong</title>
        <meta
          name="description"
          content="Something went wrong loading this page. Your saved progress is stored in your browser and has not been affected."
        />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1.5rem",
          fontFamily:
            "system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif",
          background: "#0b0b0c",
          color: "#f4f4f5",
        }}
      >
        <main style={{ maxWidth: "32rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>
            Something went wrong
          </h1>

          <p style={{ marginTop: "0.75rem", lineHeight: 1.5, opacity: 0.8 }}>
            This page failed to load. Your progress is saved in this browser,
            not on a server, so none of it has been lost.
          </p>

          <div
            style={{
              marginTop: "1.5rem",
              display: "flex",
              gap: "0.5rem",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: "2.75rem",
                padding: "0 1.25rem",
                borderRadius: "0.375rem",
                border: "1px solid #3f3f46",
                background: "#18181b",
                color: "inherit",
                font: "inherit",
                cursor: "pointer",
              }}
            >
              Try again
            </button>

            {/* A plain anchor on purpose: this boundary catches a failure of
                the root layout, so a client-side route transition is exactly
                what cannot be trusted. This forces a full document load. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                minHeight: "2.75rem",
                display: "inline-flex",
                alignItems: "center",
                padding: "0 1.25rem",
                borderRadius: "0.375rem",
                border: "1px solid #3f3f46",
                color: "inherit",
                textDecoration: "none",
              }}
            >
              Back to the tracker
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
