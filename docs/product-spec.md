# EnLoop V1 product specification

EnLoop is a mobile-first web app for English learners who already know where
they like to practice. Its goal is to make starting a session easy and keep
the effort of recording it to one tap.

## Everyday use

A learner saves a YouTube channel and schedules 15 minutes of shadowing every
Monday, Wednesday, and Friday. On Wednesday, they open **Calendar**, tap the
shadowing task, and choose a video on YouTube. When they return, Wednesday and
the task are still in view. They check it off. The calendar updates immediately.
Friday's task opens the same channel.

The mobile navigation has three tabs, in this order.

| Tab | What the learner can do |
| --- | --- |
| **Calendar** | Start today's practice, check off tasks, and review past days. |
| **Plans** | Decide what to practice, how often, and for how long. |
| **Resources** | Save, open, and reuse learning materials. |

## Calendar

Open on today by default. At first use, save the device's time zone as the
account time zone. Use it to determine today and scheduled weekdays on every
device. Travel and changes to the device time zone leave the account setting
unchanged.

Show a week at a time, with controls to change weeks,
select a date, and return to **Today**. Keep the selected date visually distinct
from today when they differ.

Each active plan generates one task per scheduled date. Each task shows its
name, activity, resource platform, target duration, and completion state. The
learner can open the resource, copy its link, or toggle completion independently.
Opening a link never checks off a task.

| Day state | Calendar display |
| --- | --- |
| No tasks | Date only, without a ring. |
| Scheduled, none complete | Empty gray ring. |
| Partly complete | Green arc showing the fraction of tasks completed. |
| All complete | Full green ring and a check mark. |
| Future | Muted date and schedule, with check-in disabled. |

Use a fixed-size ring regardless of task count. Show exact counts in the
selected day's summary and expose them to screen readers. For example,
2 of 5 tasks and 8 of 20 tasks both fill 40% of the ring. Each task counts
equally, regardless of duration.

One tap records a completion timestamp for that task and date. A learner who
forgot to check in on Wednesday can select Wednesday on Thursday and check
off the task. The completion counts toward Wednesday, with Thursday's actual
check-in time. A second tap undoes the check-in and updates the count and ring.
A checked task confirms completion only. The planned 15 minutes in the example
remain a target.

## Plans

Show each plan's schedule and status. Learners can create, edit, pause, and
resume plans. Changes apply to today's pending tasks and future dates.
Past dates and tasks already completed today keep their original details.
Pausing stops upcoming tasks and preserves history. Resuming uses the saved
schedule.

| Field | Behavior |
| --- | --- |
| Name | Require a nonblank name for the calendar task. |
| Activity | Choose Listening, Speaking, Reading, Writing, Vocabulary, or Other. |
| Repeat | Choose Daily, Weekdays, Weekends, or a custom set of at least one weekday. |
| Target duration | Enter a positive whole number of minutes per session. |
| Resource | Choose one saved resource or paste a link to save and use. |

Preview the next scheduled date and weekly target as the learner edits.
For example, three 15-minute sessions give a weekly target of 45 minutes.
After saving, offer a shortcut to the next scheduled date. Canceling leaves
the plan and schedule unchanged.

## Resources

A resource has a name, a web link, and a type. Learners can save resources
before creating a plan. One resource can serve multiple plans.

| Type | Destination |
| --- | --- |
| Link | An individual video, post, article, or other web page. |
| Creator | A creator's profile or channel. |
| Collection | A playlist, series, or album. The learner chooses what to practice. |

- Accept a direct web link or a link pasted with share text. Recognize
  Xiaohongshu, Bilibili, and YouTube, including their common short links.
  Show the destination platform or host and let the learner correct the type.
- Filter by **All**, **Links**, **Creators**, or **Collections**. Tapping an
  item opens its destination directly. Keep **Copy link**, **Edit resource**,
  and **Use in plan** available from its menu.
- **Use in plan** opens a new plan with that resource selected. When editing a
  shared link, show which plans will use the updated destination before saving.
- Reject invalid links with a clear message. For a duplicate URL, identify
  the existing resource so the learner can reuse it.
- Let the device handle the external link. A platform may open in its app or
  browser. Keep a copyable URL available if opening or clipboard access fails.

## Release requirements

The first pilot has one learner. V1 must support multiple accounts from launch.
Provide stable HTTPS access, authentication, persistent cloud storage, and
cross-device synchronization. Each account can access only its own resources,
plans, and check-ins. Include automated tests and deployment.

### Acceptance scenarios

| Scenario | Expected result |
| --- | --- |
| Save a creator and use it for two plans | Both plans open the same destination. Saving the creator alone schedules no tasks. |
| Schedule shadowing on Monday, Wednesday, and Friday | One task appears on each selected day and none on Tuesday. Moving across a month boundary preserves the pattern. |
| Open a Wednesday task and return | Wednesday stays selected. The task remains unchecked until the learner checks it off. |
| Complete the last of five tasks, then undo | The ring changes from 80% to full with a check mark, then back to 80%. |
| Pause a plan after a completed session | Upcoming tasks stop. The completed session stays visible in Calendar. |
| Open Calendar on two devices whose local dates differ | Both select the same account date. A device time zone change leaves that date unchanged at the same instant. |
| On Thursday, check off a missed Wednesday task | Wednesday's count and ring update. Thursday's count stays unchanged. The timestamp records Thursday's check-in. |
| Change two 15-minute plans to 20 minutes after completing one today | The completed task stays at 15 minutes and counts once. The pending task and both plans' future sessions use 20 minutes. |
| Open the same account on another device | Saved resources, schedules, and completion history agree after synchronization. |
| Sign in with a different account | The first account's resources, plans, and check-ins are inaccessible. |

## Outside V1

Calendar provides history and completion feedback. A separate Progress tab,
plan templates, automatic episode progression, embedded playback, practice
timers, AI-generated materials, social features, and subscriptions are outside
this release.

## Seven-day pilot

Use the creator's own learning routine for seven days. Check whether the learner
can start without searching for materials, return and finish in one tap, and
review the same history on another device.

At the end of the week, count completed tasks and distinct scheduled dates
with a completion. A late check-in counts toward the original scheduled date.
Review unchecked tasks with the learner. Distinguish skipped practice from
practice followed by a forgotten check-in before deciding whether to adjust
the plan or improve the return flow.
