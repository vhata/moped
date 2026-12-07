# Check gate — Python

Hypothetical example for a Python project. Adapt the commands to its own tools.

## Add `Makefile`

```make
.PHONY: check fix

check:
	ruff format --check .
	ruff check .
	mypy .
	pytest -q

fix:
	ruff format .
	ruff check --fix .
```

    pip install ruff mypy pytest      # or: uv add --dev ruff mypy pytest

Make stops on the first failing line, so the ordering gives you cheap failures
first. Tabs, not spaces, in the recipe lines.

## Without make

`scripts/check.sh`, marked executable:

```sh
#!/usr/bin/env bash
set -euo pipefail
ruff format --check .
ruff check .
mypy .
pytest -q
```

`set -e` is what makes it a gate. Without it the script exits 0 even when mypy
fails, and the agent will believe it.

## With uv

Prefix each line with `uv run` so the gate uses the locked environment rather than
whatever happens to be active:

```make
check:
	uv run ruff format --check .
	uv run ruff check .
	uv run mypy .
	uv run pytest -q
```

## mypy on an existing codebase

Turning mypy on at full strictness over a repo that has never had it produces
hundreds of errors and the agent will reasonably conclude the gate is broken. Start
permissive in `pyproject.toml` and tighten later:

```toml
[tool.mypy]
files = ["src"]
ignore_missing_imports = true
```

A gate that is green today and gets stricter over time works. A gate that is red on
arrival teaches the agent to ignore it.

## Verify it

    make check            # should pass
    echo "x: int = 'no'" >> src/yourmodule.py
    make check            # should now exit non-zero
    git checkout src/yourmodule.py
