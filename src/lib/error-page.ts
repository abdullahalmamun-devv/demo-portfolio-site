export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root {
        color-scheme: light;
        --bg: #f6f4ef;
        --card: #ffffff;
        --ink: #1a1917;
        --muted: #6b6860;
        --border: rgba(26, 25, 23, 0.11);
        --border-strong: rgba(26, 25, 23, 0.22);
        --primary-bg: #1a1917;
        --primary-fg: #f6f4ef;
        --primary-hover: #2f2d29;
        --secondary-bg: #f1eee7;
        --secondary-hover: #ece8df;
        --ring: #2563eb;
        --dot: rgba(26, 25, 23, 0.13);
        --shadow: 0 20px 50px -24px rgba(26, 25, 23, 0.14), 0 1px 2px rgba(26, 25, 23, 0.05);
      }
      @media (prefers-color-scheme: dark) {
        :root {
          color-scheme: dark;
          --bg: #111110;
          --card: #181816;
          --ink: #f2efe9;
          --muted: #9e9a90;
          --border: rgba(242, 239, 233, 0.11);
          --border-strong: rgba(242, 239, 233, 0.22);
          --primary-bg: #f2efe9;
          --primary-fg: #111110;
          --primary-hover: #e2ded6;
          --secondary-bg: #201f1c;
          --secondary-hover: #292723;
          --ring: #60a5fa;
          --dot: rgba(242, 239, 233, 0.1);
          --shadow: 0 24px 56px -24px rgba(0, 0, 0, 0.85), 0 1px 2px rgba(0, 0, 0, 0.4);
        }
      }
      * { box-sizing: border-box; }
      body {
        font: 15px/1.6 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background-color: var(--bg);
        background-image: radial-gradient(var(--dot) 1px, transparent 1px);
        background-size: 16px 16px;
        color: var(--ink);
        display: grid;
        place-items: center;
        min-height: 100vh;
        margin: 0;
        padding: 1.5rem;
      }
      .card {
        max-width: 28rem;
        width: 100%;
        text-align: center;
        padding: 2rem;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 0.75rem;
        box-shadow: var(--shadow);
      }
      h1 { font-size: 1.25rem; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 0.5rem; color: var(--ink); }
      p { color: var(--muted); margin: 0 0 1.5rem; font-size: 0.9375rem; }
      .actions { display: flex; gap: 0.625rem; justify-content: center; flex-wrap: wrap; }
      a, button {
        padding: 0.55rem 1.05rem;
        border-radius: 0.5rem;
        font: inherit;
        font-size: 0.875rem;
        font-weight: 500;
        cursor: pointer;
        text-decoration: none;
        border: 1px solid transparent;
        transition: background-color 150ms ease, border-color 150ms ease;
      }
      a:focus-visible, button:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
      .primary { background: var(--primary-bg); color: var(--primary-fg); }
      .primary:hover { background: var(--primary-hover); }
      .secondary { background: var(--secondary-bg); color: var(--ink); border-color: var(--border); }
      .secondary:hover { background: var(--secondary-hover); border-color: var(--border-strong); }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong on our end. You can try refreshing or head back home.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </div>
  </body>
</html>`;
}
