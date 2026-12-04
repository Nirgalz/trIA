# trIA

trIA is a chat prototype that uses Codex CLI. Development takes place on [main](https://github.com/Nirgalz/trIA/tree/main).

## Run locally

Install Node.js 22 or later and Codex CLI. Sign in with `codex login`, then start the server from the repository root:

```sh
node dev/server.mjs
```

Open [the local chat](http://127.0.0.1:4173/). The server listens on the loopback interface and uses your installed CLI (native executable or npm installation). For a custom installation, set `CODEX_BIN` to the absolute path of the native executable. The project requires no npm packages.

The server watches `docs/`. CSS changes take effect immediately. HTML and JavaScript changes reload the page after the current Codex turn finishes. The chat, draft, and developer log carry over to the next page load in the same tab. A manual refresh starts a new conversation. To restart the server automatically when its modules change, run `node --watch dev/server.mjs`.

## GitHub Pages

In **Settings → Pages**, select **Deploy from a branch**, then choose `main` and `/docs`. The static page links to the local chat. Start the server on your computer before opening that link.

## Project structure

- `docs/` contains the HTML, styles, and browser modules. The HTTP client reads newline-delimited JSON (NDJSON). The chat and developer log have separate views.
- `dev/server.mjs` serves the public files and validates local requests.
- `dev/codex.mjs` starts Codex in read-only mode and forwards its events. Each turn sends the tab’s previous successful exchanges to a new ephemeral session. The developer log records CLI events, diagnostics, and application events even when the panel is closed.

The tab holds messages and log entries in memory between reloads. The provider configured in Codex CLI processes the prompts.
