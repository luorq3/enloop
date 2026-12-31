# EnLoop V1 technical design

**Status** — Phase 1 implements authentication, the account time zone,
and a session-protected account view. The [initial migration](../drizzle/0000_auth.sql)
covers users, accounts, sessions, and verification records. The learning
features and deployment below remain design targets. The
[product specification](product-spec.md) defines the V1 acceptance criteria.

## Architecture

Run one Next.js application for the mobile UI and server endpoints. Calendar,
Plans, and Resources share a session and a single database. The server owns
scheduling and authorization so two devices apply the same rules.

| Area | Proposed implementation |
| --- | --- |
| Interface | React with the Next.js App Router, Tailwind CSS, and Lucide icons |
| Server | Next.js Route Handlers calling TypeScript functions for resources, plans, and calendar operations |
| Identity | Better Auth with email and password, session handling, and email delivery for password resets |
| Storage | PostgreSQL with Drizzle ORM for queries and schema migrations |
| Verification | Vitest, PostgreSQL integration tests, and Playwright for browser flows |
| Operations | GitHub Actions for checks, Docker for packaging, and Caddy for HTTPS |

### Account boundaries

Resolve the account from the authenticated session on every request. Scope
reads, writes, and duplicate checks to that account. A client-supplied ID
identifies a record but never grants access. Check ownership of both ends of
each relationship, including when a learner attaches a resource to a plan.
Use composite foreign keys that include the owner to enforce this in storage.

Keep database credentials on the server. Exclude private study records, raw
share text, resource URLs, and authentication tokens from logs. Use synthetic
accounts and links in tests.

## Data model

These are logical entities. Authentication may require additional tables.

| Entity | Responsibility | Invariant |
| --- | --- | --- |
| User | Account identity and time zone | One owner for every resource, plan, and check-in |
| Resource | Display name, type, destination URL, and comparison key | A destination can be reused across plans and is unique within an account |
| Plan | Stable identity for a recurring activity | The identity survives edits, pauses, and resumptions |
| PlanVersion | Effective date, revision, name, activity, weekdays, target minutes, status, resource ID, and destination at that revision | Each revision belongs to one plan and preserves its settings |
| CheckIn | Scheduled date, completion instant, plan, and revision used for that occurrence | At most one completion per account, plan, and scheduled date |

Initialize the account's IANA time zone once from the first device. Validate
the zone on the server and never overwrite it automatically on sign-in.
Derive today from the server clock in that zone. Use calendar dates for
weekday arithmetic and schedule boundaries, including across daylight saving
changes.

Store the scheduled date as a PostgreSQL `date` and the server-recorded
check-in instant as a `timestamptz`. A Thursday check-in for Wednesday
updates Wednesday's ring. Neither value measures time spent practicing.

## Calendar and history

Compute tasks for the requested week on demand. This avoids a daily job and
keeps an edit from rewriting a backlog of generated tasks.

1. Load the account's plans, their last applicable revisions before the week,
   all revisions effective during the week, and the week's check-ins with
   their referenced revisions. A check-in can point to an older revision
   than the one in effect at the end of that day.
2. For each plan and date, first look for a check-in. If present, use its
   original revision and count the task once, even if the plan changed later
   that day. Do not generate another task for that plan and date.
3. Otherwise, select the latest revision effective by that date, breaking
   same-day ties by revision number. Include a task only if the revision
   exists, is active, and matches the weekday.
4. Return each day's tasks and counts. A date with zero tasks has no ring.
   Otherwise, the fraction is completed tasks divided by scheduled tasks.

For example, a Monday, Wednesday, and Friday plan changes to daily in week
three. Tuesday in week two stays empty. Tuesday in week four has one task.
An edit, pause, or resumption appends a revision effective today in the
account time zone. Earlier dates keep their schedules, including missed days.

### Completion and synchronization

Send the desired completion state with the plan ID and scheduled date.
Validate the session, date, and occurrence on the server. Reject future
check-ins. For a late check-in, validate against the revision effective on the
requested date. Serialize competing edits and check-ins for the same plan in
a transaction. Repeating a completion preserves the first timestamp. Undo
removes the completion and recomputes the date from its applicable schedule.
Repeating an undo has no further effect.

Update the ring immediately while a write is pending. On failure, reload the
affected day and offer a retry. If the reload also fails, show that the change
is unconfirmed. Refresh the selected week on return to the app and when a
second device opens it. Preserve the selected date across external navigation.

## Resources and shared links

Extract a web URL from pasted text and validate it on the server. Accept only
HTTP and HTTPS URLs with a host and no embedded credentials. Identify the
platform by hostname. Support ordinary web links and platform short links.
Allow a manual type choice when the URL does not identify a creator or
collection. Preserve destination parameters required to open the resource.

Use the saved URL directly for navigation. Keep a copyable link available
when the browser cannot open the app or write to the clipboard. The server
does not need to fetch a third-party page to schedule a task.

Before a shared URL changes, show the affected plans. Save the change and
append a revision to each linked plan in one transaction, retaining each
plan's active or paused status. Completed tasks keep the destination stored
on their original revision. A plan created with a new link saves both records
in one transaction.

## Verification plan

| Risk | Check |
| --- | --- |
| Schedule drift | Unit-test weeks crossing month and year boundaries, a missing weekday, a pause, a resumption, and an empty day. |
| Time zones | Freeze the clock with two devices on different local dates. Verify both use the account date and agree on which tasks are in the future. |
| Late check-in | Check off Wednesday on Thursday after a schedule edit. Verify Wednesday's original revision, Thursday's timestamp, and unchanged Thursday counts. |
| Same-day edits | Edit a pending and a completed task twice. Verify only the pending task changes and each plan counts once. |
| Duplicate completion | Submit two concurrent completions, retry the first request, and undo twice. Verify counts and the original timestamp. |
| Cross-account access | Use two accounts. Attempt to read, edit, link, check off, and undo another account's records. Verify no disclosure or mutation. |
| Shared resource edits | Link two plans to one resource. Change its destination and verify both upcoming tasks and a completed task. |
| Lost context | In a mobile browser, open a Wednesday task, return, check off the last task, and undo. Verify the date and ring after each step. |
| Sync failure | Interrupt a write, reconnect, and compare the day on two devices. Confirm the UI never reports an unconfirmed write as saved. |

The [repository checks](../README.md#verification) run the Phase 1 build,
time zone tests, and mobile browser flows against an isolated PostgreSQL
instance. These verify authentication and session isolation. Tests for
learning records, schedules, and check-ins will accompany those features.

## Hosting decisions

The pilot will use mainland China networks. Keep login and calendar access
independent of external learning platforms. Test HTTPS, login, resource
handoff, and return on the actual mobile networks used for the pilot.

Hosting region, domain, email provider, and budget remain open. A single host
for the app and database reduces initial cost but creates a shared failure
point. A managed PostgreSQL service adds recurring cost and reduces database
maintenance. Budget for hosting, domain renewal, email, and off-host backups.
Verify a restore before using real learning records.

Keep deployment credentials in a trusted deployment environment. Separate
runtime database permissions from migration permissions. Before deploying,
verify the candidate build, identify the previous working image, and check
that it can still read the schema after any migration.
