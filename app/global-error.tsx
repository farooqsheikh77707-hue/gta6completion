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
 *
 * `lang="es"` is a literal rather than HTML_LANG from lib/locale.ts, because
 * the whole point of this file is to need nothing — an import is one more
 * thing that can be the failure. `tests/locale.test.ts` checks the literal
 * still matches HTML_LANG, so the two cannot drift.
 */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, follow" />
        <title>Algo ha salido mal</title>
        <meta
          name="description"
          content="No se ha podido cargar la página. Tu progreso se guarda en el navegador, así que sigue intacto."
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
          background: "#0d0d10",
          color: "#f5f2ec",
        }}
      >
        <main style={{ maxWidth: "32rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Algo ha salido mal</h1>

          <p style={{ marginTop: "0.75rem", lineHeight: 1.5, opacity: 0.8 }}>
            Esta página no se ha podido cargar. Tu progreso se guarda en este
            navegador y no en un servidor, así que no has perdido nada.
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
                border: "1px solid #7e7c89",
                background: "#201f26",
                color: "inherit",
                font: "inherit",
                cursor: "pointer",
              }}
            >
              Volver a intentarlo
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
                border: "1px solid #7e7c89",
                color: "inherit",
                textDecoration: "none",
              }}
            >
              Volver al inicio
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
