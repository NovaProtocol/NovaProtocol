# API Reference

NovaProtocol is an HTTP-only asset server. Every route is a `GET` registered in
`apps/routes.py`. All routes are public; there is no application auth or rate
limit.

## Base URL

- Local development: `http://127.0.0.1:8000`
- Through Caddy: `http://127.0.0.1:7050`
- Production: the public host that fronts the deployment

Caddy proxies the original path to `novaprotocol_main:8000` and strips no
prefix.

## Endpoints

### `GET /`

Landing page rendered from `templates/landing.html`. It links to the three
profile badges, the GitHub organization and `/status`.

- Response: `200 text/html`

### `GET /status`

- Response: `200 application/json`

```json
{"service": "NovaProtocol Assets", "status": "ok"}
```

### `GET /health`

Health probe for Compose and the edge proxy.

- Response: `200 application/json`

```json
{"status": "ok"}
```

### `GET /public/name.svg`

Name badge with block art, profile name and GitHub link. See
[Name Badge](svg-badges/name-svg.md).

- Response: `200 image/svg+xml`
- Headers: `Cache-Control: public, max-age=300`, strong `ETag`
- Embed:

```html
<img src="https://<deployment-host>/public/name.svg" alt="name" />
```

### `GET /public/console.svg`

Console badge showing a host bring-up session. See
[Console Badge](svg-badges/console-svg.md).

- Response: `200 image/svg+xml`
- Headers: `Cache-Control: public, max-age=300`, strong `ETag`
- Embed:

```html
<img src="https://<deployment-host>/public/console.svg" alt="console" />
```

### `GET /public/skills.svg`

Skills badge with summary, tech stack, certification and project panes. See
[Skills Badge](svg-badges/skills-svg.md).

- Response: `200 image/svg+xml`
- Headers: `Cache-Control: public, max-age=300`, strong `ETag`
- Embed:

```html
<img src="https://<deployment-host>/public/skills.svg" alt="skills" />
```

### `GET /public/project/{slug}.svg`

Animated terminal badge for one project slug. See
[Project Badges](svg-badges/project-badges.md).

- Response: `200 image/svg+xml`, `Cache-Control: public, max-age=300`, strong `ETag`
- Unknown slug: `404 text/plain` with `no badge for '<slug>'`
- Slugs: `gatekeeper`, `water-billing-system`, `mle-review`, `practiceforge`,
  `portfolio`, `novaprotocol`

### `GET /public`

HTML index listing `/public/name.svg`, `/public/skills.svg`,
`/public/console.svg` and every `/public/project/{slug}.svg` route.

- Response: `200 text/html`

### `GET /test`

HTML gallery that embeds the three profile badges with `<object>` so their SMIL
animations run in a browser.

- Response: `200 text/html`
- Use: manual preview at `/test`; this route sets no cache header.

### Redirect routes

These routes return `301` to preserve old README embeds:

| Request | Location |
|---------|----------|
| `/name.svg` | `/public/name.svg` |
| `/console.svg` | `/public/console.svg` |
| `/skills.svg` | `/public/skills.svg` |
| `/projects/{slug}.svg` | `/public/project/{slug}.svg` |
| `/public/projects/{slug}.svg` | `/public/project/{slug}.svg` |

## Headers and caching

| Route | `Content-Type` | `Cache-Control` |
|-------|----------------|-----------------|
| `/`, `/public`, `/test` | `text/html` | none |
| `/`, `/status`, `/health` | `application/json` | none |
| `/public/*.svg`, `/public/project/{slug}.svg` | `image/svg+xml` | `public, max-age=300` and `ETag` |
| Redirect routes | redirect | none |

SVG responses include a strong `ETag` derived from the rendered bytes. When a
cache sends a matching `If-None-Match`, the server answers `304 Not Modified`
with no body. A stale validator gets `200` with fresh bytes and a new `ETag`.
The `public` directive allows shared caches such as GitHub's image proxy to store
the response.

The bytes are rendered per request. The `ETag` makes revalidation cheap for a
cache; it does not cache the render on the server.

An upstream shared cache can apply its own client-facing lifetime and storage
policy. The origin controls the response headers listed above.

## Error responses

`apps/errors.py` installs handlers for HTTP errors, validation errors and
unhandled exceptions.

- Browsers receive `templates/error.html` with the status code, title and
  message.
- Clients that send `Accept: application/json` without `text/html` receive an
  error envelope:

```json
{"error": {"code": "NOT_FOUND", "message": "The page you're looking for doesn't exist.", "request_id": "..."}}
```

- Responses include an `X-Request-ID` header. If the request supplies one, the
  middleware reuses it; otherwise it generates a UUID hex value.

## OpenAPI

FastAPI serves `/docs` and `/openapi.json` for the registered routes.

## Tests

`tests/test_routes.py` exercises health, SVG output types, cache headers, ETag
revalidation, redirects, project badges, the public index and access logging.

```python
from fastapi.testclient import TestClient

from apps import create_app


def test_health_ok():
    with TestClient(create_app()) as client:
        assert client.get("/health").json() == {"status": "ok"}
```

Run all route tests with `pytest tests/test_routes.py -q`.
