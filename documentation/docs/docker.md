# Docker & Deployment

## Compose

`compose.yaml` defines two services, `app` and `caddy`, on the project `default`
network. Caddy also joins the external `gatekeeper` network.

```yaml
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: novaprotocol_main
    restart: unless-stopped
    environment:
      DEPLOYMENT_TYPE: ${DEPLOYMENT_TYPE:?DEPLOYMENT_TYPE is required}
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health')"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 10s
    networks:
      - default

  caddy:
    build:
      context: ./caddy
      dockerfile: Dockerfile
    container_name: novaprotocol_caddy
    restart: unless-stopped
    ports:
      - "127.0.0.1:7050:7050"
    networks:
      - default
      - gatekeeper

networks:
  default:
  gatekeeper:
    external: true
    name: gatekeeper
```

### Service names

| Compose service | `container_name` | Purpose |
|-----------------|------------------|---------|
| `app` | `novaprotocol_main` | FastAPI app on port 8000 |
| `caddy` | `novaprotocol_caddy` | Reverse proxy on port 7050 |

Caddy proxies to `novaprotocol_main:8000`, not the generic service name `app`,
because other stacks on the shared `gatekeeper` network also define an `app`
alias.

### Environment

Compose requires `DEPLOYMENT_TYPE` through `${DEPLOYMENT_TYPE:?}`. Use `debug`
or `production`. The stack has no `.env` file, no `env_file:` entry, no database
and no token.

### Health checks

The app health check uses Python's standard `urllib.request`; the image does
not include `curl` or `wget`. `start_period: 10s` allows Granian to bind before
the first probe. Caddy has no container health check; its `/health` route is a
proxy to the app.

```bash
docker inspect novaprotocol_main --format '{{.State.Health.Status}}'
curl -s http://127.0.0.1:8000/health
curl -s http://127.0.0.1:7050/health
```

## Dockerfiles

### App (`Dockerfile`)

The image uses `python:3.14-slim`, installs `fonts-dejavu-core` for stable badge
metrics, installs `requirements.txt` before copying the source, compiles the
Python packages to catch syntax errors, and runs as `appuser` with uid `10001`.
Granian serves `wsgi:app` on port 8000.

### Caddy (`caddy/Dockerfile`)

The image copies the Caddyfile into `caddy:2-alpine`.

```dockerfile
FROM caddy:2-alpine

COPY Caddyfile /etc/caddy/Caddyfile
```

## Caddy

`caddy/Caddyfile` listens on `:7050`, sets basic response headers, and proxies
every request to `novaprotocol_main:8000`.

```caddy
:7050 {
    header {
        -Server
        X-Content-Type-Options nosniff
        Referrer-Policy strict-origin-when-cross-origin
        X-Frame-Options SAMEORIGIN
    }

    handle /health {
        reverse_proxy novaprotocol_main:8000
    }

    handle {
        reverse_proxy novaprotocol_main:8000
    }
}
```

The file has no `/documentation` route. Documentation is published to GitHub
Pages by `.github/workflows/docs.yml`, so the app deployment hosts only the app.

| Path | Target | Auth |
|------|--------|------|
| `/health` | `novaprotocol_main:8000` | Public |
| All other paths | `novaprotocol_main:8000` | Public |

The badges are fetched by GitHub's image proxy and by browsers without cookies,
so the Caddyfile has no login gate. Caddy joins the external `gatekeeper`
network so the edge proxy can route traffic to this stack.

Verify:

```bash
docker exec novaprotocol_caddy getent hosts novaprotocol_main
docker compose config | grep -A2 ports
curl -s http://127.0.0.1:7050/health | jq .
```

## Networks and ports

- `default`: project bridge network for Caddy and the app.
- `gatekeeper`: external network owned by GateKeeper, used only by Caddy.
- Port `7050`: Caddy, published on `127.0.0.1:7050:7050`.
- Port `8000`: app, published inside the Compose network only.

TLS ends at the edge proxy. This Caddy listens on plain HTTP on port 7050.

## Deployment model

The stack runs on a separate host. The repository is the source of truth and a
deploy recreates the stack from the checked-out revision. The app is stateless:
no volumes, no database and no uploads. Every service uses
`restart: unless-stopped`.

## Local and production commands

| Path | Local | Production |
|------|-------|------------|
| Server | `uvicorn "apps:create_app" factory=True --reload` | `granian --interface asgi --host 0.0.0.0 --port 8000 --workers 1 wsgi:app` |
| Ports | 8000 | 7050 (Caddy), 8000 (app) |
| Reload | Enabled in `debug` | Disabled |
| User | Your shell user | `appuser`, uid 10001 |
