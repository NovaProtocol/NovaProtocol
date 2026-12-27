# Rendering

`utilities/terminal_svg/render.py` turns a `Timeline` into an SVG string. The
result is served as `image/svg+xml` and uses SMIL `<animate>` elements for
typing and scrolling.

## Layout constants

| Constant | Value | Meaning |
|----------|-------|---------|
| `PAD_X` | 26 | Left inset of every text row |
| `BODY_TOP` | 60 | Y position where content starts, below the title bar |
| `FONT_SIZE` | 14 | Text size |
| `LINE_H` | 20 | Row height and scroll step |
| `CHAR_W` | 8.4 | Reference advance width; layout uses the viewer's monospace font |

The SVG size is:

- Width: `TerminalSVG.width`, default `880`, or the `width` argument to
  `render_svg()` / `render()`.
- Height: `BODY_TOP + max_line * LINE_H + 6`.

## `render_svg()`

```python
def render_svg(
    timeline: Timeline,
    max_line: int,
    width: int,
    loop: bool = False,
) -> str:
```

- `timeline.rows`: ordered rows from `build_timeline()`.
- `max_line`: number of visible rows. Rows beyond it trigger scrolling.
- `width`: SVG viewBox width.
- `loop`: selects one-shot or looping animation mode.

The return value is an SVG string ready to serve.

### Animation modes

| `loop` | Character reveal | Scroll | Duration |
|--------|------------------|--------|----------|
| `False` (default) | `opacity 0;1` with `begin="...s" dur="0.01s" fill="freeze"` | `y` chain with `begin="...s"` jumps | Plays once |
| `True` | `keyTimes` loop over `total` | `keyTimes` `y` chain over `total` | `dur="...s"` with `repeatCount="indefinite"` |

Badge modules keep `loop=False`. A looping SVG would restart on every image
reload.

### Chrome

The renderer draws:

1. A background rectangle filled with `BG` (`#0D1117`).
2. An inner rectangle at `(6, 6)` filled with `#0b0f14`, stroked with
   `#30353e` and rounded with `rx=4`.
3. A title bar from `(6, 6)` with height 26, filled with `#161b22`.
4. Static title text `nova@ProjectNova: ~ - bash` at `(PAD_X, 24)` in `FONT`,
   12px, fill `#828c9b`.

The title is not animated.

### Viewport clip

A clip path named `term_viewport` covers a rectangle at `(6, BODY_TOP -
FONT_SIZE)` with width `width - 12` and height `max_line * LINE_H`. The content
group uses `clip-path="url(#term_viewport)"`, so exactly `max_line` rows are
visible.

### Row rendering

For row `i`:

- Initial `y` is `BODY_TOP + i * LINE_H`.
- Each row is a `<text>` element at `x=PAD_X` with `xml:space="preserve"` so
  column-aligned spaces survive.
- A command row emits one `<tspan>` per character so characters appear one at a
  time.
- An output row groups consecutive characters with the same style into one
  `<tspan>`. The whole group appears at the row's `begin` time.
- Every `<tspan>` starts at `opacity="0"` and receives either `_flash()` in
  one-shot mode or `_loop_animate()` in loop mode.
- Each row receives a `y` chain for the scroll times in `rows[max_line:]`.
  `_y_chain()` emits one `y` animation per scroll event, moving up by
  `LINE_H`.

## Helper functions

`_flash(el, appear_t)` adds an opacity animation with `values="0;1"`,
`begin=f"{appear_t:.3f}s"`, `dur="0.01s"` and `fill="freeze"`.

`_loop_animate(el, attr, appear_t, total, values=("0", "1"))` converts
`appear_t` to a keyTime fraction and emits a looping animation with `keyTimes`
holding at `0` until the reveal time, then holding at `1` to the end.

`_y_chain(el, init_y, scroll_times)` and `_loop_y_chain(...)` apply the scroll
schedule. The loop variant builds keyTime pairs for each hold and jump and
clamps the keys to non-decreasing order.

## Scroll example

With `max_line=8` and 12 rows, `scroll_times` contains the `begin` times of rows
8, 9, 10 and 11. Row 0 starts at `y=60` and shifts to `40`, `20`, `0` and `-20`
at those events. Row 8 starts at `y=220` below the clip and scrolls into the
viewport at its own `begin` time.

## Font and sizing

`FONT` is `DejaVu Sans Mono, Menlo, Consolas, monospace`. `CHAR_W` is kept for
reference; placement relies on the viewer's monospace advance and
`xml:space="preserve"`. The Docker image installs `fonts-dejavu-core` so badge
metrics stay stable in the container.

## Dependencies

- `svgwrite>=1.4,<2` from `requirements.txt` builds the SVG document.
- `fonts-dejavu-core` is installed in `Dockerfile`.

## Tests

`tests/test_terminal_svg.py` checks SVG output, animation tags, scrolling,
height scaling and loop mode.

```python
def test_terminal_svg_height_scales():
    v = TerminalSVG(max_line=20)
    v.add_line({"input": "x", "output": []})
    svg = v.render()
    assert "466" in svg
```

`BODY_TOP(60) + 20 * LINE_H(20) + 6 = 466`.
