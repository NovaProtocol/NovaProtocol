# Getting Started

## Prerequisites

| Requirement | Version | Purpose |
|-------------|---------|---------|
| Python | 3.14 (`.python-version`) | Local development and tests |
| Docker and Docker Compose | Latest | Production-shaped stack |

## Configure

The app reads `DEPLOYMENT_TYPE` from the environment. Valid values are `debug`
and `production`. Compose requires the variable with `${DEPLOYMENT_TYPE:?}` and
fails fast when it is unset.

```bash
export DEPLOYMENT_TYPE=debug
```

The app does not read a `.env` file. See `.env.example` for the variable names.

## Run locally

```bash
python -m venv .venv
.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
export DEPLOYMENT_TYPE=debug
.venv/bin/python run.py
```

`run.py` starts Uvicorn on port 8000 with reload enabled in `debug` mode.

- Landing page: `http://127.0.0.1:8000/`
- Health check: `http://127.0.0.1:8000/health`
- Badges: `/public/name.svg`, `/public/console.svg`, `/public/skills.svg`
- Gallery: `http://127.0.0.1:8000/test`

## Run with Docker

```bash
export DEPLOYMENT_TYPE=production
docker compose up -d --build
docker compose ps
docker compose logs -f app
```

| URL | Purpose |
|-----|---------|
| `http://127.0.0.1:7050/` | App through Caddy |
| `http://127.0.0.1:7050/health` | Health check through Caddy |
| `http://127.0.0.1:8000/health` | Direct app health check inside the Compose network |

The stack contains `app` and `caddy` only. Documentation is not built or served
by the containers.

## Run tests

```bash
pytest -q
```

## Build the documentation

```bash
pip install -r documentation/requirements.txt
mkdocs build --strict --config-file documentation/mkdocs.yml
mkdocs serve --config-file documentation/mkdocs.yml
```

`mkdocs serve` prints the local preview URL. The build writes HTML to
`documentation/site/`, which git ignores.

## Embed a badge

Replace `<deployment-host>` with the public host that fronts the app:

```markdown
![name](https://<deployment-host>/public/name.svg)
![skills](https://<deployment-host>/public/skills.svg)
![console](https://<deployment-host>/public/console.svg)
```

Each route returns `image/svg+xml` with `Cache-Control: public, max-age=300`
and an `ETag` over the rendered bytes. A cache that sends a matching
`If-None-Match` receives `304` with no body. A changed render returns `200`
with the new bytes and a new `ETag`.
