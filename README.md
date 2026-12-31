# EnLoop

**Plan once. Practice daily. Track effortlessly.**

EnLoop helps English learners build a routine around resources they already use.
Save a creator, collection, or link, choose when to practice, then open the
day's tasks from the calendar. One tap after practice records completion.

## Project status

Phase 1 implements email and password registration, sign-in, and sign-out
with Next.js, TypeScript, Better Auth, and PostgreSQL. The signed-in home
shows the current account's email, saved time zone, and local date. Signing
in from another device preserves the original zone.

Calendar, Plans, Resources, email verification, password recovery, and
production deployment are still planned. Use test accounts only.

Read the [V1 product specification](docs/product-spec.md) for the core workflow,
screen behavior, acceptance criteria, and seven-day pilot.
The [V1 technical design](docs/technical-design.md) describes the proposed
architecture, scheduling rules, data ownership, and verification plan.

## Development

Start with the [agent rules and task routing](AGENTS.md). Use the
[feature form](.github/ISSUE_TEMPLATE/feature.yml) or
[bug form](.github/ISSUE_TEMPLATE/bug.yml) to define testable work. Record the
result and verification evidence in the [PR template](.github/pull_request_template.md).

### Local development

Use Node.js 24 with npm. For a persistent development environment, create a
dedicated empty PostgreSQL database. Copy [.env.example](.env.example) to
`.env`, set `DATABASE_URL` and `BETTER_AUTH_URL`, and generate a unique
`BETTER_AUTH_SECRET` with `openssl rand -hex 32`. Keep the secret out of Git.

After verifying that the connection points to the intended development
database, run the following from the repository root. The migration command
creates the authentication tables in that database.

```sh
npm ci
npm run db:migrate
npm run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Create account**, enter
a test email and a password of 12 to 128 characters, then sign out and back in.
Regenerate migration files with `npm run db:generate` after schema changes.

### Verification

Install [uv](https://docs.astral.sh/uv/) and run from the repository root.
No application credentials, Docker daemon, or existing database are required.

```sh
uv run --locked scripts/check.py
```

The first run downloads dependencies and a Chromium headless browser. Run as
a non-root user on macOS or Linux with loopback ports 3197 and 54971 free.
The command checks repository tooling, local Markdown links, skills, GitHub
YAML, text hygiene, workflows, and Python formatting. It includes new,
non-ignored files.

It then installs locked npm dependencies, runs TypeScript, ESLint and Vitest,
builds the production application, and exercises it with Playwright. Browser
tests migrate a fresh temporary PostgreSQL cluster and discard it on shutdown.
They ignore your configured database and use generated test credentials.
Stop a running dev server before verification because `npm ci` replaces
`node_modules`. To update checker dependencies, edit the script metadata,
run `uv lock --script scripts/check.py`, then rerun the checks.

[CI](.github/workflows/ci.yml) runs the same command for pull requests, merge
queues, pushes to main and manual runs. After the first successful run, select
**Repository checks** as a required status check in the main branch ruleset
to enforce it before merging. Dependabot checks GitHub Actions weekly.

Deployment requires a configured target and a
[release review](.agents/skills/final-release-review/SKILL.md).

The separation of agent rules, task skills and CI follows the
[OpenAI Agents JS contributor guide](https://github.com/openai/openai-agents-js/blob/7341a340da65288609a1607b0a6969fd7ff3ceef/AGENTS.md).
