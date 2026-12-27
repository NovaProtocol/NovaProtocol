# Skills Badge

`apps/skills_svg.py` defines a 20-row badge whose panes cycle through summary,
tech stack, certification and project lists. Each pane fills the full viewport
with content and blank rows, then holds for 10 seconds before the next command
scrolls in.

## Route

`GET /public/skills.svg` returns `image/svg+xml` with
`Cache-Control: public, max-age=300` and an `ETag`
(`apps/routes.py::public_skills_route`). The legacy `GET /skills.svg` returns
`301` to the canonical path.

## Session

`COMMANDS` starts with the SSH and password preamble, then runs four scripts:

| Script | Rows | Content |
|--------|------|---------|
| `./get_summary.sh` | 7 content rows plus 13 blanks | Summary of focus areas |
| `./get_tech_stack.sh` | 8 content rows plus 12 blanks | Languages, frameworks, databases, servers, networking, mobile, hardware and CAD tools |
| `./get_certification.sh` | 1 content row plus 19 blanks | Safety officer certification |
| `./get_projects.sh` | 5 content rows plus 15 blanks | Project names and short descriptions |

Each output has exactly 20 entries, matching `max_line`. Blank strings still
create a `Row` with an empty `<text>`, so every pane scrolls in as a full
viewport.

## Renderer

```python
def render_skills_svg() -> str:
    view = TerminalSVG(max_line=20)
    view.command_prefix = f"{GREEN}nova@ProjectNova:{BLUE}~{RESET}$ "
    view.delay_per_char_input = 0.05
    view.delay_per_char_output = 0.0
    for entry in COMMANDS:
        view.add_line(entry)
    return view.render()
```

- `max_line=20` gives a viewBox of `880x466` (`60 + 20 * 20 + 6`).
- `custom_start_delay=0.5` adds a short beat before each script types.
- `custom_end_delay=10.0` holds each pane long enough to read.
- `delay_per_char_input=0.05` is slower than the compact badges because the
  command lines act as pane headings.

The SVG plays for roughly 40 seconds and settles on the final pane.

## Preview

```html
<object type="image/svg+xml" data="/public/skills.svg" style="max-width:100%;"></object>
```

Locally, `http://127.0.0.1:8000/test` shows the full 466px badge.

## Tests

`tests/test_routes.py::test_skills_svg_route` checks the status, content type,
cache header and body. The test asserts tokens from the output, including
`Python` and `GateKeeper`.

Keep at least one searchable token per pane stable when editing the strings.
