# Name Badge

`apps/name_svg.py` defines a compact 8-row badge that runs a terminal session
with an SSH preamble, then `./introduce_yourself.sh`. The script prints green
NOVA block art, the profile name and a GitHub link.

## Route

`GET /public/name.svg` returns `image/svg+xml` with
`Cache-Control: public, max-age=300` and an `ETag`
(`apps/routes.py::public_name_route`). The legacy `GET /name.svg` returns `301`
to the canonical path.

## Session

`COMMANDS` has three entries:

| Step | Input | Notes |
|------|-------|-------|
| Connect | `ssh nova@ProjectNova.remote` | PowerShell prefix, 1s start delay, 1.5s end delay |
| Password | `************` | Prompt shows the password line, 2.5s end delay |
| Script | `./introduce_yourself.sh` | Prints the block art, name and GitHub URL |

The renderer uses:

```python
view = TerminalSVG(max_line=8)
view.command_prefix = f"{GREEN}nova@ProjectNova:{BLUE}~{RESET}$ "
view.delay_per_char_input = 0.03
view.delay_per_char_output = 0.0
```

- `max_line=8` gives a viewBox of `880x226` (`60 + 8 * 20 + 6`).
- `NOVA_ART` has six rows of block characters colored green with ANSI code 32.
- The GitHub link row uses blue ANSI code 34.

## Timing

`ssh` types at 30ms per character after a 1s prompt delay and holds for 1.5s.
The password entry holds for 2.5s. The script entry waits 0.5s, then types and
prints the six art rows plus two text rows.

## Preview

```html
<object type="image/svg+xml" data="/public/name.svg" style="max-width:100%;"></object>
```

Locally, `http://127.0.0.1:8000/test` shows the rendered badge.

## Tests

`tests/test_name_svg.py` checks that the SVG contains the profile name, the
GitHub URL, the green palette and the block art.
`tests/test_routes.py::test_name_svg_route` checks the status code, content
type, cache header and body.

When you change `NOVA_ART` or the output lines, keep at least one stable
assertion string in the tests.
