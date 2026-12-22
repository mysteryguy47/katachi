"use client";

/** Only seen if the page's own frame fails, so it relies on nothing else. */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0, minHeight: "100vh", display: "grid", placeContent: "center", padding: 24,
          background: "#02040d", color: "#f7f7f3", fontFamily: "Georgia, 'Times New Roman', serif", textAlign: "center",
        }}
      >
        <title>Something went wrong | Katachi</title>
        <h1 style={{ fontWeight: 400, fontSize: 36, margin: 0 }}>Something went wrong.</h1>
        <p style={{ opacity: 0.8, margin: "16px 0 28px" }}>It&rsquo;s on our side, not yours.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{
            justifySelf: "center", font: "inherit", fontSize: 17, padding: "14px 32px", borderRadius: 999,
            border: 0, background: "#f7f7f3", color: "#0f264d", cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
