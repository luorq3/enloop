# EnLoop

**Plan once. Practice daily. Track effortlessly.**

EnLoop helps English learners build a routine around resources they already use.
Save a creator, collection, or link, choose when to practice, then open the
day's tasks from the calendar. One tap after practice records completion.

## Project status

The V1 product scope and mobile interactions are defined. Application development
has not started.

Read the [V1 product specification](docs/product-spec.md) for the core workflow,
screen behavior, acceptance criteria, and seven-day pilot.

## Development

Start with the [agent rules and task routing](AGENTS.md). Use the
[feature form](.github/ISSUE_TEMPLATE/feature.yml) or
[bug form](.github/ISSUE_TEMPLATE/bug.yml) to define testable work. Record the
result and verification evidence in the [PR template](.github/pull_request_template.md).

Install [uv](https://docs.astral.sh/uv/) and run from the repository root.

```sh
uv run --locked scripts/check.py
```

The first run needs network access. The command runs the checker tests, checks
local Markdown links, skill registration, GitHub YAML and text hygiene, then
runs actionlint on workflows and Ruff on the Python scripts.
It includes new, non-ignored files. To update checker dependencies, edit the
script metadata, run `uv lock --script scripts/check.py`, then rerun the checks.

[CI](.github/workflows/ci.yml) runs the same command for pull requests, merge
queues, pushes to main and manual runs. After the first successful run, select
**Repository checks** as a required status check in the main branch ruleset
to enforce it before merging. Dependabot checks GitHub Actions weekly.

These checks cover repository tooling. The first application change must add
its own install, static checks, tests and build to this entry point. Deployment
requires a configured target and a [release review](.agents/skills/final-release-review/SKILL.md).

The separation of agent rules, task skills and CI follows the
[OpenAI Agents JS contributor guide](https://github.com/openai/openai-agents-js/blob/7341a340da65288609a1607b0a6969fd7ff3ceef/AGENTS.md).
