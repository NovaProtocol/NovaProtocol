# Timeline Engine

`utilities/terminal_svg/timeline.py` turns a session script into a `Timeline` of
per-character events with absolute `begin` times. The renderer turns those events
into SMIL `<animate>` elements.

## Data types

```python
@dataclass
class Char:
    text: str
    style: Style
    begin: float


@dataclass
class Row:
    chars: list[Char]
    begin: float
    kind: str = "output"


@dataclass
class Timeline:
    rows: list[Row] = field(default_factory=list)
    total: float = 0.0
```

- `Char.begin` is the opacity animation start time for that character.
- `Row.begin` is when the row first appears. For rows beyond `max_line`, it also
  triggers the scroll jump.
- `Timeline.total` is the final time plus a one-second settle period.

## `build_timeline()`

```python
def build_timeline(
    entries: list[dict],
    command_prefix: str,
    delay_per_char_input: float,
    delay_per_char_output: float,
    delay_per_line_input: float,
    delay_per_line_output: float,
    delay_after_entry: float,
) -> Timeline:
```

`TerminalSVG.render()` passes the view timing fields and each entry's
`custom_*` overrides.

### Entry schema

```python
{
    "input": "ssh nova@ProjectNova.remote",
    "output": ["nova", "prod-01"],
    "delay": 0.4,
    "custom_prefix": "PS C:\\Users\\khyles> ",
    "custom_start_delay": 1.0,
    "custom_end_delay": 1.5,
}
```

| Key | Type | Meaning |
|-----|------|---------|
| `input` | `str` | Command typed character by character. May be empty for a bare prompt |
| `output` | `list[str]` | Lines printed after the command |
| `delay` | `float` | Extra wait after the entry |
| `custom_prefix` | `str` | Prompt override for this entry |
| `custom_start_delay` | `float` | Wait before typing the input |
| `custom_end_delay` | `float` | Wait after the entry |

Output lines are revealed with `delay_per_char_output`, or a 1ms step when that
value is zero so each character still gets a distinct `begin` time. ANSI colors
in input are parsed but rendered with `Style(fg=FG)`.

### Timing

For each entry:

1. Emit the prefix characters with a 1ms step and apply any parsed delay.
2. Wait `custom_start_delay` or `delay_per_line_input`.
3. Emit input characters with `delay_per_char_input`.
4. For each output line, wait `delay_per_line_output`, then emit its characters
   with `delay_per_char_output` or the 1ms fallback.
5. Wait `custom_end_delay` plus the legacy `delay` value.

`row_begin` is recorded before the row's characters are timed, so scroll jumps
fire when a row starts to appear. `t` increases monotonically, which lets the
renderer use `rows[max_line:]` as the scroll schedule.

The entry-level `delay` and `custom_end_delay` both add to the wait. Use one or
the other unless the combined pause is intended.

### Scrolling

The timeline does not schedule scrolling directly. Any row with index
`max_line` or greater contributes its `begin` time to the renderer's scroll
schedule. At each of those times every row shifts up by `LINE_H` (20px). See
[Rendering](render.md).

For example, `max_line=8` with 12 rows produces four scroll events from rows 8
to 11, and the viewport ends on the last eight rows.

## Example

```python
from utilities.terminal_svg import TerminalSVG

view = TerminalSVG(max_line=5)
view.command_prefix = "prompt:$ "
view.delay_per_char_input = 0.05
view.delay_per_line_input = 0.5
view.add_line({"input": "ls", "output": ["file.txt"]})
```

The diagram of times is:

- Row 0: prompt and `ls`, starting at `0.0`
- Row 1: `file.txt`, starting after the prompt, 0.5s wait and input typing
- `total`: last character time plus 1.0s

## Tests

`tests/test_terminal_svg.py` checks timing through the rendered SVG. It reads
`begin="...s"` values from `<animate>` elements to assert ordering and delays.

```python
prefix_begin = float(re.search(r'<tspan[^>]*>r<animate[^>]*begin="([0-9.]+)s"', svg).group(1))
input_begin = float(re.search(r'<tspan[^>]*>l<animate[^>]*begin="([0-9.]+)s"', svg).group(1))
assert prefix_begin == 0.0
assert input_begin >= 1.0
```
