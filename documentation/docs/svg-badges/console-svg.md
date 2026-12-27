# Console Badge

`apps/console_svg.py` defines the longest badge: an 8-row terminal session that
walks through a fresh host, Compose bring-up, logs, health checks and tunnel
checks.

## Route

`GET /public/console.svg` returns `image/svg+xml` with
`Cache-Control: public, max-age=300` and an `ETag`
(`apps/routes.py::public_console_route`). The legacy `GET /console.svg` returns
`301` to the canonical path.

## Session

`COMMANDS` starts with the same SSH and password preamble as the name badge,
then runs host probes and deployment commands:

- Host probes: `whoami`, `hostname`, `uptime`, `uname -a`, `free -h`, `df -h`,
  `ss -tlnp` and `systemctl --failed`.
- Compose: `docker compose ps`, an intentional typo `docker compose uo -d` that
  prints `bash: uo: command not found`, then `docker compose up -d` and another
  `docker compose ps` showing both containers as `Up`.
- Logs and health: `docker logs` for both containers, a local health request, and
  `cloudflared` tunnel checks.
- Exit: `exit` prints `logout` and the connection-closed line, followed by a
  trailing prompt entry.

The intentional typo drives the rendered error path, and the next command shows
the correction.

## Renderer

```python
def render_console_svg(max_line: int = 8) -> str:
    view = TerminalSVG(max_line=max_line)
    view.command_prefix = f"{GREEN}nova@ProjectNova:{BLUE}~{RESET}$ "
    view.delay_per_char_input = 0.03
    view.delay_per_char_output = 0.0
    view.delay_per_line_input = 1
    view.delay_per_line_output = 0.05
    view.delay_after_entry = 0.05
    for entry in COMMANDS:
        view.add_line(entry)
    return view.render()
```

- `max_line=8` gives the compact `880x226` viewBox.
- `delay_per_line_input=1` pauses between prompts so each command is readable.
- `delay_per_line_output=0.05` and `delay_after_entry=0.05` add a short beat
  between output lines and entries.

## Scrolling

`COMMANDS` produces many more rows than the 8-row viewport. Each row beyond the
viewport triggers a 20px `y` shift at its `begin` time, so the terminal scrolls
through the commands and settles on the final rows.

## Tests

`tests/test_console_svg.py` checks the prompt text and background color.
`tests/test_routes.py::test_console_svg_route` checks the status, content type,
cache header and body.

Keep ANSI colors consistent when editing output: blue for headers, green for
success, red for errors and gray for logs.
