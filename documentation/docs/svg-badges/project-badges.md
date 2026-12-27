# Project Badges

The app serves one animated terminal badge per project. Each badge runs
`./get_project_name.sh` and prints the project name in block art, followed by a
project URL and a one-line description.

```markdown
![GateKeeper](https://<deployment-host>/public/project/gatekeeper.svg)
```

Replace `<deployment-host>` with the public host that fronts the deployment.

## Endpoints

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/public/project/{slug}.svg` | Badge as `image/svg+xml`, `public, max-age=300` and an `ETag`. Unknown slug returns `404` plain text |
| `GET` | `/projects/{slug}.svg` | Legacy short path, `301` to `/public/project/{slug}.svg` |
| `GET` | `/public/projects/{slug}.svg` | Legacy plural path, `301` to `/public/project/{slug}.svg` |

`GET /public` lists every canonical asset, including one entry per project
badge.

## Slugs

| Slug | Project |
|------|---------|
| `gatekeeper` | GateKeeper |
| `water-billing-system` | Water Billing System |
| `mle-review` | MELE Review |
| `practiceforge` | PracticeForge |
| `portfolio` | Portfolio |
| `novaprotocol` | NovaProtocol |

`apps/project_svg.py` owns the data. `PROJECTS` maps each slug to `art`, `url`
and `blurb`, and `slugs()` returns the slugs in stable sorted order so the
public index and tests agree.

## How the badge is built

`render_project_badge(slug)` uses the same SSH and password preamble as the
profile badges, then runs `./get_project_name.sh`. The output has exactly eight
rows for `max_line=8`: six carved art rows, the URL and the blurb.

```python
"gatekeeper": {
    "art": "GateKeeper",
    "url": "https://gatekeeper.example",
    "blurb": "one login for a family of self-hosted web apps",
},
```

- `apps/fonts/ansi_shadow.flf` is the ANSI Shadow FIGlet font.
- `apps/figlet.py` parses the subset of the FIGlet format this font uses, so
  there is no new dependency.
- The font draws seven rows and the last row is an empty shadow baseline.
  `render_project_badge()` drops that row before rendering.
- `apps/project_svg.py` passes the art, URL and blurb to `TerminalSVG`.

## Adding a badge

1. Add the slug to `SLUGS` and add an entry to `PROJECTS` in
   `apps/project_svg.py`.
2. Add a row to the slug table above.
3. Add or update a test if the new slug changes the observable surface.

The route takes the slug as a path parameter, so no route or template change is
needed. Keep `art` short: names longer than about 14 characters are wide at this
font size.

## Tests

`tests/test_routes.py` checks that every slug returns an SVG badge, that an
unknown slug returns `404`, that legacy paths redirect, and that the art keeps
six carved rows and fits the eight-row terminal.
