# SVG Badges

NovaProtocol serves three profile badges and one badge per project. Each badge
is a scripted session rendered by `utilities/terminal_svg` into an animated SVG.

```markdown
![name](https://<deployment-host>/public/name.svg)
![skills](https://<deployment-host>/public/skills.svg)
![console](https://<deployment-host>/public/console.svg)
```

Replace `<deployment-host>` with the public host that fronts the deployment.

## Profile badges

| Badge | Route | `max_line` | Size | Content |
|-------|-------|------------|------|---------|
| Name | `GET /public/name.svg` | 8 | `880x226` | SSH preamble, then block art, profile name and GitHub link |
| Console | `GET /public/console.svg` | 8 | `880x226` | Host probes, Compose bring-up, logs, health checks and tunnel checks |
| Skills | `GET /public/skills.svg` | 20 | `880x466` | Summary, tech stack, certification and project panes |

Each badge has a page with its session details:

- [Name Badge](name-svg.md), `apps/name_svg.py`
- [Console Badge](console-svg.md), `apps/console_svg.py`
- [Skills Badge](skills-svg.md), `apps/skills_svg.py`
- [Project Badges](project-badges.md), `apps/project_svg.py`

## Serving

All badge routes share `_svg_response(body, request)` in `apps/routes.py`:

```python
_SVG_CACHE = {"Cache-Control": "public, max-age=300"}


def _svg_response(body: bytes, request: Request) -> Response:
    tag = _etag(body)
    if request.headers.get("if-none-match") == tag:
        return Response(status_code=304, headers={**_SVG_CACHE, "ETag": tag})
    return Response(
        content=body,
        media_type="image/svg+xml",
        headers={**_SVG_CACHE, "ETag": tag},
    )
```

- `Content-Type: image/svg+xml` lets browsers and GitHub's image proxy render
  the response as an image.
- `Cache-Control: public, max-age=300` offers a five-minute origin window and
  allows shared caches to store the response.
- `ETag` is a strong validator over the rendered bytes. A cache sends
  `If-None-Match`; unchanged bytes answer `304` with no body, and changed bytes
  answer `200` with the new render.
- All badge routes are public. They require no login or cookie.

## Live preview

`GET /test` renders `apps/test_page.py`, a self-contained HTML gallery that
embeds the three profile badges with `<object>` so SMIL animations run:

```html
<object type="image/svg+xml" data="/public/name.svg"></object>
<object type="image/svg+xml" data="/public/skills.svg"></object>
<object type="image/svg+xml" data="/public/console.svg"></object>
```

The legacy paths `/name.svg`, `/console.svg` and `/skills.svg` return `301` to
the `/public/` paths.

## Timing defaults

Each badge sets its own `max_line` and typing speed:

```python
view = TerminalSVG(max_line=8)
view.command_prefix = f"{GREEN}nova@ProjectNova:{BLUE}~{RESET}$ "
view.delay_per_char_input = 0.03
view.delay_per_char_output = 0.0
```

Per-entry `custom_prefix`, `custom_start_delay` and `custom_end_delay` drive the
PowerShell to Linux password transition at the start of each badge.

## Editing a badge

1. Edit the `COMMANDS` list in the relevant `apps/*_svg.py` module.
2. Keep ANSI colors inline in the `input` and `output` strings.
3. Pad `output` to `max_line` rows when a pane should fill the viewport.
4. Restart the app or rebuild the container, then open `http://127.0.0.1:8000/test`.
5. Update `tests/test_*_svg.py` when the visible output changes.

Each render builds the timeline and SVG fresh per request. There is no on-disk
cache and the render cost is small for the current session lengths.
