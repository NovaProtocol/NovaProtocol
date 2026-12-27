# Terminal SVG

`utilities/terminal_svg` is a standalone library that turns a scripted terminal
session into an animated SVG. It has no imports from `apps/`, so it can be used
by scripts and tests as well as the badge modules.

## What it does

- Takes a session as a list of entries. Each entry has a typed command and the
  lines the shell prints in response.
- Expands each line into per-character events with absolute `begin` times in
  seconds.
- Emits a fixed-size SVG with SMIL `<animate>` tags that reveal characters,
  print output lines and scroll the viewport when `max_line` is exceeded.

```text
entries -> TerminalSVG -> build_timeline() -> render_svg() -> SVG string
```

The output uses no JavaScript and no external assets. Each animation is an
`<animate attributeName="opacity">` or `<animate attributeName="y">` inside a
`<tspan>` or `<text>` element.

## Layout

```text
utilities/terminal_svg/
├── __init__.py   # re-exports TerminalSVG, Style, parse_ansi and palette constants
├── __main__.py   # demo: renders a session to a temp SVG and opens it
├── ansi.py       # SGR parsing, palette, Style, Segment, parse_ansi()
├── timeline.py   # build_timeline(), Char, Row, Timeline
├── render.py     # render_svg(), layout constants, chrome, clipping
└── core.py       # TerminalSVG facade
```

- [ANSI Parsing](ansi.md): SGR colors, styles, reset and the custom pause escape.
- [Timeline Engine](timeline.md): entry schema, per-character timing and scroll
  triggers.
- [Rendering](render.md): viewport clipping, chrome, SMIL output and loop mode.
- [Core API](core.md): `TerminalSVG` fields, methods and re-exports.

## Quick start

```python
from utilities.terminal_svg import TerminalSVG

view = TerminalSVG(max_line=10)
view.command_prefix = "nova@ProjectNova:~$ "
view.delay_per_char_input = 0.08
view.delay_per_char_output = 0.0
view.delay_per_line_input = 1.0
view.delay_per_line_output = 0.05

view.add_line({"input": "ls", "output": ["file.txt"]})
view.add_line(
    {
        "input": "cat file.txt",
        "output": ["hello world"],
        "custom_prefix": "root@box:~# ",
        "custom_start_delay": 0.5,
        "custom_end_delay": 0.2,
    }
)

svg = view.render()
svg = view.render(width=900)
```

Serve the result from FastAPI:

```python
from fastapi.responses import Response


@app.get("/demo.svg")
async def demo():
    return Response(
        content=view.render(),
        media_type="image/svg+xml",
        headers={"Cache-Control": "public, max-age=300"},
    )
```

Run the bundled demo:

```bash
python -m utilities.terminal_svg
```

The demo writes a temporary SVG and opens it in the default browser.

## Design choices

| Choice | Reason |
|--------|--------|
| SMIL `<animate>` instead of JavaScript | Renders inside `<img>` and GitHub embeds, where scripts do not run |
| Per-character `<tspan opacity="0">` with `begin` | Types characters without layout reflow |
| `max_line` viewport with `y` chains | Overflow rows scroll the content by `LINE_H` at each row's `begin` time |
| Custom `\x1b[<ms>p` pause escape | Lets one string pause mid-text through `Segment.delay` |
| `svgwrite` | Builds and escapes SVG explicitly |
| No imports from `apps/` | Keeps the library reusable in scripts, tests and other projects |

## Relationship to badges

Each badge module builds a `COMMANDS` list and calls `TerminalSVG`:

```python
view = TerminalSVG(max_line=8)
view.command_prefix = f"{GREEN}nova@ProjectNova:{BLUE}~{RESET}$ "
view.delay_per_char_input = 0.03
view.delay_per_char_output = 0.0
for entry in COMMANDS:
    view.add_line(entry)
return view.render()
```

See [SVG Badges](../svg-badges/index.md) for the badge sessions.

## Testing

`tests/test_terminal_svg.py` covers ANSI parsing, per-character timing, prefix
and entry delays, scrolling, animation tags and height scaling.

```bash
pytest tests/test_terminal_svg.py -q
```
