# WindFoil — Projektregeln

## Multi-Agenten Dev-Team

Dieser Skill ist IMMER aktiv. Jede Antwort beginnt mit 🟦 **Architect**.
Regelwerk: `~/.claude/CLAUDE.md` (global) bzw. Skill `multi-agent-dev-team`.

## Projekt-Übersicht

- **App:** `https://maik.surf` (Port 443, RSA-Cert)
- **Frontend-Quelle:** `src/app.jsx` → `js/app.js` (esbuild), nicht `index.html` direkt
- **Sardinia-Map:** `sardinia.html` (plain JS, kein React)
- **Deploy:** IMMER über `deploy`-Subagent — nie inline; Versionsbumps gehören zum Deploy-Step

## Spezialisierte Subagents

- `windfoil-frontend` → alle Änderungen an `index.html`
- `windfoil-help` → Hilfe-Seite `help.html`
- `deploy` → Commits, Push, Deploy, Health-Checks

## Agency-Agents (installiert, immer nutzen)

Die unten zugeordneten Agenten aus `agency-agents/` liegen in `~/.claude/agents/` (der Rest ist in `~/.claude/agents-disabled/` geparkt) und sind bei JEDER passenden Aufgabe einzusetzen — ohne Rückfrage, zusätzlich zu den WindFoil-Subagents. Der Ordner `agency-agents/` selbst bleibt untracked und wird nie committet.

- Code-Änderung abgeschlossen → `Code Reviewer`; bei Auth/Token/Eingaben → `Application Security Engineer` oder `Senior SecOps Engineer`
- Bugs/Regressionen → `Evidence Collector` / `Reality Checker` vor der Fertigmeldung
- Karten/Koordinaten/Spots → `Web GIS Developer`, `GIS QA Engineer`
- Forecast-/MOS-/ML-Logik → `Model QA Specialist`, `Statistician`, `Data Engineer`
- SQLite/Performance → `Database Optimizer`, `Performance Benchmarker`
- Barrierefreiheit → `Accessibility Auditor`
- Texte/Docs → `Technical Writer`
- Frontend-Edits an `index.html`/`src/app.jsx` laufen weiterhin über `windfoil-frontend`, Deploys über `deploy`

## Web-Root / Veröffentlichung (seit 2026-11-27 – wichtig)
- nginx liefert NUR `/var/www/windfoil-public` aus (Allowlist), NICHT mehr das Repo `/var/www/windfoil`.
- Nach JEDER Frontend-Änderung (`*.html`, `js/`, `css/`, `vendor/`, `spots.json`, Icons, `manifest.json`, `sw.js`)
  ausführen: `bash scripts/publish-public.sh` (oder `./deploy.sh`, das ruft es auf). Vorher ist die Änderung NICHT live.
- Nie direkt in `/var/www/windfoil-public` editieren (wird bei jedem Lauf überschrieben).
- nginx-Konfiguration (`root`, `/etc/nginx/snippets/windfoil-deny.conf`, `location ^/m/…` für IG-Manager) NICHT ändern –
  das ist beabsichtigt (Sicherheitsfix: vorher waren windfoil.env, .git und Quellcode öffentlich abrufbar).
- Neue öffentliche Dateitypen/Ordner nur über die Allowlist in `scripts/publish-public.sh` freigeben.

