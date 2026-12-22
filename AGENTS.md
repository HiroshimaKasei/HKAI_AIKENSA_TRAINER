# AIKENSA Trainer: repository guidance

Read [docs/HANDOFF.md](docs/HANDOFF.md) first, then [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). The user has finished work for now; there is no pending implementation request. Resume only the work requested in the next session.

## Working rules

- Inspect Git status and preserve existing local edits before making changes. Do not reset, clean, migrate, or delete user data as part of setup.
- Treat ref/ as read-only reference material. Do not delete it without explicit confirmation. Do not commit datasets, reference files, checkpoints, virtual environments, user settings, or session tokens.
- This is a local desktop application for Windows (WebView2 window) and Ubuntu (WebKitGTK window) on a loopback server. Keep both working: no Windows-only calls outside an `os.name`/`WINDOWS` branch, and build paths in the page with `joinPath`. Preserve loopback-only binding, per-session authentication, and origin checks on state-changing endpoints.
- Preserve original images and existing labels. Imports copy images; exports create fresh snapshots. Keep each original source in a single dataset split, including tiles and derived crops.
- Run training and prediction in workers outside the web server. Report failures; never silently fall back from GPU to CPU.
- Keep English and Japanese UI text synchronized. Preserve unsaved-label guards and explicit review/accept/save for model suggestions.
- Keep project-level source images distinct from named task workspaces. Do not introduce automatic data migrations.
- After code changes, run the Python suite in .aikensa-venv-cpython and the relevant JavaScript tests; commands are in docs/DEVELOPMENT.md. UI changes also need browser review when feasible; automated tests alone do not establish visual correctness or GPU execution.
- Update documentation when workflows, storage, startup, or limitations change. Record verification actually performed and unresolved issues honestly.

Additional guidance for documentation lives in [docs/AGENTS.md](docs/AGENTS.md).
