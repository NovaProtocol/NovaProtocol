# Architecture

## Stack

| Layer | Choice |
|-------|--------|
| Runtime | Python 3.14 slim image, Granian ASGI in production, Uvicorn in development |
| Framework | FastAPI with `create_app()` in `apps/__init__.py` and an `APIRouter` in `apps/routes.py` |
| SVG engine | `utilities/terminal_svg/` plus `svgwrite` |
| Badge modules | `apps/name_svg.py`, `apps/console_svg.py`, `apps/skills_svg.py`, `apps/project_svg.py` |
| Templates | Jinja2 templates under `templates/` using the vendored flat design kit and shell script |
| Static assets | `static/js/error.js` and `static/vendor/ui/` |
| Proxy | Caddy 2 on port 7050, loopback publish only |
| Documentation | MkDocs Material sources under `documentation/`, deployed to GitHub Pages |
| Auth | None; the app serves public image embeds |

## Repository layout

```text
.
├── .github/workflows/docs.yml   # build and deploy docs to GitHub Pages
├── apps/
│   ├── __init__.py              # create_app() factory, logging, static mount, error handlers
│   ├── config.py                # Settings from environment, DEPLOYMENT_TYPE only
│   ├── errors.py                # HTML and JSON error responses with request IDs
│   ├── middleware.py            # request ID middleware
│   ├── routes.py                # APIRouter for pages, badges and redirects
│   ├── name_svg.py              # name badge session
│   ├── console_svg.py           # console badge session
│   ├── skills_svg.py            # skills badge session
│   ├── project_svg.py           # per-project badge sessions
│   ├── figlet.py                # bundled ANSI Shadow FIGlet renderer
│   ├── fonts/ansi_shadow.flf    # FIGlet font used by project badges
│   └── test_page.py             # /test SVG gallery
├── utilities/terminal_svg/      # standalone ANSI to SMIL SVG library
├── templates/
│   ├── _shell/base.html         # shared head, navbar and footer
│   ├── landing.html             # GET /
│   └── error.html               # HTML error page
├── static/
│   ├── js/error.js              # browser error and fetch helper
│   └── vendor/ui/               # local flat design kit and shell.js
├── caddy/Caddyfile              # :7050 reverse proxy to novaprotocol_main:8000
├── documentation/               # MkDocs configuration, sources and requirements
├── tests/                       # pytest suite
├── Dockerfile                   # python:3.14-slim, DejaVu fonts, appuser uid 10001
├── compose.yaml                 # app and caddy services
├── run.py                       # Uvicorn development entrypoint
└── wsgi.py                      # Granian target: app = create_app()
```

## App factory

`apps/__init__.py::create_app()` configures logging, installs
`RequestIDMiddleware`, adds an access-log middleware, mounts `/static`, includes
the router from `apps/routes.py`, and installs error handlers from
`apps/errors.py` when Jinja2 is available.

`wsgi.py` exports `app = create_app()` for Granian. Tests create a fresh app per
test with `TestClient(create_app())`.

## Configuration

`apps/config.py` defines one setting, `DEPLOYMENT_TYPE`, with a default of
`debug`. `Settings.DEBUG` is true when the value is `debug` in any letter case.
The settings model reads the environment only and ignores extra values. There
are no secrets in the service.

## Routing

`apps/routes.py` registers all application routes on one `APIRouter`:

- `/` renders `templates/landing.html`.
- `/status` returns service metadata JSON and `/health` returns `{"status": "ok"}`.
- `/public/name.svg`, `/public/console.svg` and `/public/skills.svg` render the
  profile badges.
- `/public/project/{slug}.svg` renders a project badge and returns `404` plain
  text for an unknown slug.
- `/public` lists the public assets in HTML.
- `/test` renders the live SVG gallery.
- `/name.svg`, `/console.svg`, `/skills.svg`, `/projects/{slug}.svg` and
  `/public/projects/{slug}.svg` redirect permanently to the canonical paths.

SVG routes answer through `_svg_response(body, request)`. It attaches
`Cache-Control: public, max-age=300` and a strong `ETag` derived from the
rendered bytes. A matching `If-None-Match` returns `304` with no body.

## Terminal SVG pipeline

```text
COMMANDS in apps/*_svg.py
  -> TerminalSVG (utilities/terminal_svg/core.py)
  -> build_timeline() (timeline.py) -> parse_ansi() (ansi.py)
  -> render_svg() (render.py) -> SVG string
```

- Entries are dictionaries with `input`, `output` and optional `delay`,
  `custom_prefix`, `custom_start_delay` and `custom_end_delay`.
- Strings accept inline ANSI SGR codes and the custom `\x1b[<ms>p` pause.
- The timeline expands each entry into rows of per-character `Char` values with
  absolute `begin` times.
- The renderer emits a fixed `880 x (60 + max_line * 20 + 6)` SVG with a clipped
  viewport and SMIL `<animate>` tags for typing and scrolling.

See [Terminal SVG](terminal-svg/index.md) and [SVG Badges](svg-badges/index.md)
for details.

## Caddy and networking

`caddy/Caddyfile` listens on `:7050` and sets basic response headers. It proxies
`/health` and every other path to `novaprotocol_main:8000`. The file has no
documentation route and no GateKeeper gate.

Compose places `app` and `caddy` on the project `default` network. Caddy also
joins the external `gatekeeper` network so the edge proxy can reach this stack.
Caddy publishes `127.0.0.1:7050:7050` on loopback only. The app is not published
directly.

## Frontend shell

`templates/_shell/base.html` loads the flat design kit and `shell.js` from
`static/vendor/ui/`, so the landing page has no external CDN dependency. The
shell provides the sticky navbar, light and dark theme toggle, card styles and
footer. `templates/landing.html` extends the shell and keeps its own page styles
inline.

## Documentation publishing

The `documentation/` directory holds MkDocs sources, configuration, assets and
requirements. `.github/workflows/docs.yml` builds the site with `mkdocs build
--strict` and deploys it through GitHub Pages using `build_type: workflow`. Both
workflow jobs skip when the repository is private. No container serves docs.

## Tests

- `tests/test_routes.py` covers health, SVG routes, redirects, ETag
  revalidation, project badges, the public index and access logging.
- `tests/test_terminal_svg.py` covers ANSI parsing, timing, scrolling and layout.
- `tests/test_name_svg.py` and `tests/test_console_svg.py` cover badge output.

Run `pytest -q`.
