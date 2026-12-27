# Core API

`utilities/terminal_svg/core.py` defines `TerminalSVG`, the facade used by the
badge modules and the demo entrypoint.

## `TerminalSVG`

```python
from utilities.terminal_svg import TerminalSVG

view = TerminalSVG(max_line: int = 14)
```

### Fields

| Field | Type | Default | Meaning |
|-------|------|---------|---------|
| `command_prefix` | `str` | `"nova@ProjectNova:~$ "` | Prompt shown before each input. ANSI escapes are allowed |
| `max_line` | `int` | constructor argument | Visible rows in the clipped viewport |
| `delay_per_char_input` | `float` | `0.08` | Seconds per typed input character |
| `delay_per_char_output` | `float` | `0.0` | Seconds per output character. Zero uses a 1ms step |
| `delay_per_line_input` | `float` | `0.0` | Wait before typing input after the prompt appears |
| `delay_per_line_output` | `float` | `0.0` | Wait before each output line |
| `delay_after_entry` | `float` | `0.0` | Wait after a command and its output before the next entry |
| `width` | `int` | `880` | Default SVG viewBox width |
| `loop` | `bool` | `False` | Selects looping SMIL mode |
| `_entries` | `list[dict]` | `[]` | Session script entries |

### `add_line(entry: dict) -> None`

Appends one session entry:

```python
{
    "input": str,
    "output": list[str],
    "delay": float,
    "custom_prefix": str,
    "custom_start_delay": float,
    "custom_end_delay": float,
}
```

Only `input` and `output` are required. Missing values fall back to the view
fields. Input and output strings may contain ANSI escapes and the custom pause
`\x1b[<ms>p`.

```python
view.add_line({"input": "whoami", "output": ["nova"]})
view.add_line({"input": "", "output": [], "custom_prefix": "PS C:\\> "})
```

See [Timeline Engine](timeline.md) for entry timing details.

### `clear() -> None`

Resets `_entries` to an empty list. Timing fields and `command_prefix` stay
unchanged.

```python
view.clear()
view.add_line({"input": "ls", "output": ["a.txt"]})
```

### `render(width: int | None = None) -> str`

Builds the timeline from the stored entries and renders the SVG. `width`
overrides `self.width` for this call only.

```python
svg = view.render()
svg = view.render(width=900)
```

`render()` calls `build_timeline()` with the view timing fields, then
`render_svg(timeline, max_line=self.max_line, width=..., loop=self.loop)`.

To serve the result:

```python
from fastapi.responses import Response

return Response(
    content=view.render(),
    media_type="image/svg+xml",
    headers={"Cache-Control": "public, max-age=300"},
)
```

## Re-exports

`utilities/terminal_svg/__init__.py` exports:

```python
from utilities.terminal_svg import (
    ANSI_FG,
    BG,
    BLUE,
    FONT,
    GRAY,
    GREEN,
    GREEN_DIM,
    PINK,
    RED,
    YELLOW,
    Style,
    TerminalSVG,
    parse_ansi,
)
```

Badge modules import `TerminalSVG` and define their own ANSI escape constants
for readable session strings.

## Badge usage

```python
from utilities.terminal_svg import TerminalSVG


def render_name_svg() -> str:
    view = TerminalSVG(max_line=8)
    view.command_prefix = f"{GREEN}nova@ProjectNova:{BLUE}~{RESET}$ "
    view.delay_per_char_input = 0.03
    view.delay_per_char_output = 0.0
    for entry in COMMANDS:
        view.add_line(entry)
    return view.render()
```

The name and console badges use `max_line=8`; the skills badge uses `max_line=20`.

## Testing

`tests/test_terminal_svg.py` exercises the facade without importing `apps/`. It
covers rendering, prefix and entry delays, viewport height and scrolling.

```python
def test_terminal_svg_renders_last_max_lines():
    v = TerminalSVG(max_line=3)
    for i in range(5):
        v.add_line({"input": f"cmd{i}", "output": [f"out{i}"]})
    svg = v.render()
    assert svg.startswith("<svg")
```

## Notes

- `command_prefix` is parsed as ANSI, so color escapes in the prompt apply to
  the prompt itself.
- `delay_per_char_input` counts displayed characters after ANSI parsing.
- `render(width=...)` does not change `self.width`.
- `loop` is a field. Set `view.loop = True` before calling `render()`.
