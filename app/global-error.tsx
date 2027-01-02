/* Shown when even the outer frame of the site breaks. It has to bring its own page and colours. */
"use client";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeContent: "center", gap: "1rem", padding: "1.5rem", background: "#050507", color: "#f4f6f5", fontFamily: "system-ui, sans-serif" }}>
        <title>This page didn&apos;t load</title>
        <h1 style={{ margin: 0, fontSize: "1.6rem" }}>This page didn&apos;t load</h1>
        <p style={{ margin: 0 }}>Something went wrong on our side. Try again in a minute, or email <a style={{ color: "#00ff85" }} href="mailto:mortaltechschool@gmail.com">mortaltechschool@gmail.com</a>.</p>
        <p style={{ margin: 0 }}><button type="button" onClick={() => retry()} style={{ minHeight: "2.75rem", padding: "0 1.25rem", border: 0, borderRadius: "0.4rem", background: "#00ff85", color: "#050507", font: "inherit", fontWeight: 600, cursor: "pointer" }}>Try again</button></p>
      </body>
    </html>
  );
}
