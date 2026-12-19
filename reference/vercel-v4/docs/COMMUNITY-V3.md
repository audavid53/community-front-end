# Community: implementation and developer handoff

## Product flow

For the 26 October toolbar restoration, exact files and outstanding browser checks, see the latest UI restoration section in `HANDOFF.md`. Preserve the recovered controls while adding features. Header search is currently visual only; picture-in-picture and full screen depend on browser support.

The app shell stays visible across Career Arena, Team Upskill Space and Chat. Invite codes are removed. Camera/microphone setup now opens from the Join button in the Arena action bar instead of blocking entry. The original top header and dark floating Arena toolbar are restored, including graphics/layer settings, Mini mode and full screen. Simplified view moved to the right-hand navigation bar. Other app destinations in the sidebar are context labels; this project implements Community only.

Career Arena has Paystack, Flutterwave, Moniepoint and Andela as simulation destinations. Their inclusion does not represent a hiring integration or partnership. Visitors can enter receptions; company work areas require a role there. Shared cafés, garden, plaza and the Co-work Café remain public. Job requirements use rank plus earned in-game tools. The Web Designer role needs a laptop and camera. These are avatar items, not real equipment purchases.

Work is seated and timed (see `docs/GAME-LOOP.md`). Each role lists tasks per day, the seated work each task needs at x1 speed, and a deadline that starts when the task starts. Work only progresses while the player sits at their assigned desk and is not on a break; leaving pauses the work, not the deadline. Pay and XP are proportional to the share delivered. Upskilled job skills raise speed (x1 to x1.75); low energy and juggling a gig with a job at low skill slow it. Partial deliveries cut reputation; below 50 an employed player is let go, and career roles won't hire below 50. Companies hire only while a desk is free. Gigs are single tasks done at Co-work Café hot desks (12) and no longer open company work areas. Autopilot walks the player to their desk and starts the day's remaining tasks, and keeps an offline avatar working at the desk; it can never exceed the daily quota.

## Assigned teams and learning

Programme teams have up to five real members. One group project has one responsibility per member, a 48-hour target and a rotating leader. Each member supplies work, evidence and a process account. After everyone submits and the pre-assessment finishes, the group opens peer assessment. Self-review and cross-team review are rejected. Each work item needs two reviews, or one in a two-person team. Authors receive quality-based rewards and a skill increment when work passes. Reviewers receive differentiated rewards for feedback quality. New skill levels unlock tools; XP unlocks rank-gated roles.

The 48-hour group date is currently an advisory learning deadline; it does not automatically close or penalize the project. Paid Arena tasks use enforced timers. Evidence is currently text or a link description, not an uploaded or independently verified file. The built-in coach uses text heuristics. With configured provider credentials, project planning and assessment attempt Claude and fall back to the labelled coach on failure. Verify the configured model with the team's provider account before production; the prototype uses the pre-existing model setting.

The local development demo assigns unassigned profiles into cohorts. It is labelled **Local demo assignment**. Practice NPCs do not count as assigned learners. Production disables this fallback. Interest/age-band matching requires trusted profile data from the main app; no real age or interests are inferred from names or avatars.

Trusted assignment file: `data/team-assignments.json`, or `TEAM_ASSIGNMENTS_FILE`:

```json
{"cohorts":[{"id":"design-cohort-01","name":"Design Builders","members":["main-app-user-1","main-app-user-2"],"interest":"product","ageBand":"programme-defined"}]}
```

Use `npx tsx scripts/admin-assign-team.ts design-cohort-01 "Design Builders" "user-1,user-2"` to prepare a local assignment. Reconnect or choose Check assignment to apply it. This is a trusted file/CLI bridge, not a finished admin dashboard. Team members must have actual profile IDs; the local prototype uses guest IDs. Production needs authenticated main-app IDs and admin authorization.

## Chat

Arena talk or friend requests require acceptance before a direct conversation is created. Team conversations appear automatically. Message writes require conversation membership. Chat and request records remain in the local save; talk requests are transient. This prototype uses guest identity and a JSON save, so it needs authenticated sessions, durable storage and stronger production validation before deployment.

## Art and environment

The inventory now has four generated tool icons. Reception floor inlays and access boundaries are visible in the running world. The new glass/oak five-person hub is a **concept and construction template**, not a new interactive map. New action strips are a **single-facing authoring prototype**, not a replacement for the live five-direction character.

Open `/community-assets.html` to pause, step and inspect the action strips, prop cutouts and hub concept. Open `handoff/asset-kit/community-v3/preview.html` for the same review offline. See the accompanying README for source registration, limitations, layout and production gates. Current runtime supports idle/walk; actual seated occupancy and server-authoritative posture are still to be implemented. Keep generated keyframes separate from production animation until approved.

## Verification

- `npm run typecheck`
- `npm run build`
- `npx tsx scripts/check-community.ts` starts and stops its own isolated server/save. It checks cohort limits, receptions, hiring, poor delivery/firing, gigs, five-member assessment/rewards, leader rotation and private chat membership.
- `npx tsx scripts/check-environment.ts` checks all nine general map routes, doors and sprite lookup.

The integration check deliberately disables external AI and does not validate provider connectivity or the production main-app integration. Browser verification covers the welcome flow, three tabs, team room, job board and art preview.

