# ANSI Parsing

`utilities/terminal_svg/ansi.py` converts inline ANSI SGR escapes into styled
`Segment` values. The timeline and renderer use those segments to emit colored
and styled `<tspan>` elements.

## Palette

| Name | Value | Role |
|------|-------|------|
| `BG` | `#0D1117` | Terminal background |
| `FG` | `#c8d2dc` | Default foreground |
| `GREEN` | `#50c878` | ANSI 32 and 92 |
| `GREEN_DIM` | `#3aa75f` | Dimmed green |
| `GRAY` | `#828c9b` | ANSI 90 |
| `BLUE` | `#6ea0eb` | ANSI 34 and 94 |
| `RED` | `#ff5555` | ANSI 31 and 91 |
| `YELLOW` | `#e6c85a` | ANSI 33 and 93 |
| `PINK` | `#e678be` | ANSI 35 and 95 |
| `FONT` | `DejaVu Sans Mono, Menlo, Consolas, monospace` | SVG font stack |

`ANSI_FG` maps foreground SGR codes to hex values. It covers `30` to `37` and
`90` to `97`. Background SGR codes are not supported.

## Style and Segment

```python
@dataclass
class Style:
    fg: str = FG
    bold: bool = False
    italic: bool = False
    underline: bool = False


@dataclass
class Segment:
    text: str
    style: Style
    delay: float = 0.0
```

`delay` is the pause in seconds accumulated before the segment's first
character. The custom escape `\x1b[<ms>p` sets it. For example,
`"loading\x1b[400p done"` produces two segments, and the second has
`delay=0.4`.

## Parsing

`parse_ansi(text, base=None) -> list[Segment]` splits text on SGR escapes and
delay escapes. Escape sequences are removed from the output. Each segment
carries the style active after the preceding escapes and the delay accumulated
before it.

```python
from utilities.terminal_svg import parse_ansi

parse_ansi("\x1b[32mhello\x1b[0m")
# [Segment("hello", Style(fg="#50c878"), 0.0)]

parse_ansi("\x1b[1;4mbold_underline\x1b[0m")
# [Segment("bold_underline", Style(bold=True, underline=True), 0.0)]

parse_ansi("ab\x1b[500pcd")
# [Segment("ab", Style(), 0.0), Segment("cd", Style(), 0.5)]
```

| SGR code | Effect |
|----------|--------|
| `0` or empty | Reset foreground, bold, italic and underline |
| `1` | Bold |
| `3` | Italic |
| `4` | Underline |
| `39` | Reset foreground to `FG` |
| `30` to `37`, `90` to `97` | Set foreground from `ANSI_FG` |

Multi-code sequences such as `\x1b[1;34m` are split on `;` and applied in
order. Unknown codes are ignored.

`base` copies a starting `Style` for the parse. Callers use it to inherit a
style across lines.

Edge cases:

- Empty text returns one empty `Segment` and keeps any accumulated delay.
- Consecutive escapes with no text between them produce no empty segments.
- Unknown SGR codes leave the current style unchanged.

## Usage in badge strings

Badge modules use helper constants for readability:

```python
GREEN = "\x1b[32m"
RED = "\x1b[31m"
RESET = "\x1b[0m"

COMMANDS = [
    {"input": "whoami", "output": ["nova"]},
    {
        "input": "docker compose up -d",
        "output": [f"{GREEN}Container novaprotocol_main Started{RESET}"],
    },
]
```

`build_timeline()` parses the prefix, the input and each output line through
`parse_ansi`. Input characters are always rendered in the default foreground so
typed commands do not appear pre-colored. Output keeps its parsed styles. The
delays `\x1b[<ms>p` are project-specific pauses; the regex parses them separately
from SGR codes even though they share the CSI prefix.

## Tests

`tests/test_terminal_svg.py::test_parse_ansi_*` covers colors, styles, reset and
the delay escape.
