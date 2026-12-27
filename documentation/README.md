# Documentation

Source for the NovaProtocol documentation site, built with MkDocs Material and
published to GitHub Pages by `.github/workflows/docs.yml`.

## Local preview

```bash
python3 -m venv .venv
.venv/bin/pip install -r documentation/requirements.txt
.venv/bin/mkdocs build --strict --config-file documentation/mkdocs.yml
.venv/bin/mkdocs serve --config-file documentation/mkdocs.yml
```

`mkdocs serve` prints the local URL. The build writes HTML to
`documentation/site/`, which is ignored by git.

## Publishing

The workflow runs on pushes to `main`, the `public` event and manual dispatch.
Both jobs skip when the repository is private. The repository Pages setting
uses `build_type: workflow`.
