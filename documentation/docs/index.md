# NovaProtocol

NovaProtocol is a FastAPI asset server that renders animated terminal SVG badges
for the NovaProtocol GitHub profile and public README embeds. The server is
public by design: GitHub's image proxy and browsers fetch badge URLs without
cookies, so a login redirect would break every embed.

## Stack

- Python 3.14 with FastAPI and Granian
- `utilities/terminal_svg`, a local ANSI to SMIL SVG renderer
- `svgwrite` for SVG output
- Caddy 2 for the local reverse proxy
- MkDocs Material for this documentation site

## Services

| Service | Container | Port | Route |
|---------|-----------|------|-------|
| App | `novaprotocol_main` | `8000` | Proxied by Caddy |
| Caddy | `novaprotocol_caddy` | `7050` | Loopback publish, all paths to the app |

The deployment hosts only the app and Caddy. Documentation is published to
GitHub Pages by `.github/workflows/docs.yml`, not served by the app.

```text
Client -> edge proxy -> Caddy :7050 -> novaprotocol_main:8000
```

## Routes

- `/` serves the landing page.
- `/public/name.svg`, `/public/console.svg` and `/public/skills.svg` serve the
  three profile badges.
- `/public/project/{slug}.svg` serves one badge per project.
- `/public` lists every public asset.
- `/test` renders a live SVG gallery.
- `/health` and `/status` return JSON health information.

All routes are public. The Caddyfile has no gate, while Caddy joins the external
`gatekeeper` network so the edge proxy can route requests to it.

## Documentation map

- [Getting Started](getting-started.md): local run, Docker and docs build
- [Architecture](architecture.md): layout, factory, routing and the SVG pipeline
- [Terminal SVG](terminal-svg/index.md): the `utilities/terminal_svg` library
- [SVG Badges](svg-badges/index.md): badge routes, sessions and caching
- [API Reference](api-reference.md): HTTP routes and response headers
- [Docker & Deployment](docker.md): compose, Caddy and deployment notes
