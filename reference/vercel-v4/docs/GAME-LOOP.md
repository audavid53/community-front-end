# Career Arena game loop and floating controls

Added 26 October 2026, on top of Community v3. Rules live in `shared/game.ts` (numbers) and `shared/career.ts` (desks, daily tasks); the server applies them in `server/index.ts` (task engine, autopilot, tick loops). The interface is `src/pages/Arena.tsx`, `src/components/ArenaHud.tsx`, `src/components/Jobs.tsx` and `src/components/Tutorial.tsx`.

## The loop

1. **Job hunt.** Unemployed players can enter company receptions, the plaza, cafés, the garden and the Co-work Café. Apply from the Jobs panel: if you aren't at the Job Board Plaza, Interview Lounge, Co-work Café or the company's reception, your avatar walks to the plaza and applies on arrival. A short interview (2 of 3 right) hires you.
2. **Desks and capacity.** Each company has a fixed number of desk chairs (`workSeats` in `shared/map.ts`): Paystack 6, Flutterwave 8, Moniepoint 6, Andela 8. Hiring assigns a desk (`Employment.seat`). **A company with no free desk does not hire.** Practice NPCs hold desks too and sit at them between walks.
3. **Sit to work.** A task can only start when you're within `SEAT_RADIUS` (0.7 tiles) of your own desk. Progress accrues every 250 ms while seated and not on a break. Leaving the desk or taking a break pauses the work, **but the deadline keeps running**.
4. **Tasks per day and deadlines.** Each role lists `tasksPerDay`, `workSeconds` (seated work needed at x1) and `deadlineSeconds` (counted from the task's start). A game day is `GAME_DAY_MS` (default 24 h) and resets the quota.
5. **Speed.** `workSpeed` = (1 + 0.75 × average job-skill level / 3) × energy factor (0.8–1) × 0.8 when juggling a gig and a job at speed under x1.4. Upskilling in the team space is how you work faster.
6. **Partial delivery.** When the deadline hits, you're paid for the share finished: coins and XP = pay × delivered. Example from the brief: the Graphic Designer role (Andela) needs 5:00 of work with a 3:00 deadline; at x1 a newcomer delivers 60% and earns 60% of the pay. The job board shows each role's expected delivery at your current speed before you apply.
7. **Reputation.** Starts at 100. On time: +2. Late: −20 × share missed (60% delivered → −8). Below 50 an employed player is let go, and career roles won't hire below 50. Gigs delivered on time (+2) and approved peer-reviewed missions (+5) rebuild it.
8. **Gigs.** One task at a Co-work Café hot desk (12 desks, first come). Gigs no longer open a company's work area.
9. **Energy.** Each task costs 15. Resting in Mama Put Café (+5/s) or the Chill Garden (+3/s) refills it and marks you On a break.
10. **Autopilot.** Toggle in the action bar. Online, the client walks you to your desk (or to the café when energy is under 15, until it reaches 90); the server starts each task once you're seated. Offline, your avatar stays seated at its desk and keeps working, resting at the desk when tired. It never exceeds the day's tasks. On return, a "While you were away" summary shows tasks, coins and XP.

## Floating controls (SoWork-style overlays)

- **Top centre:** space switcher, graphics/layers, Mini mode, full screen (Simplified moved to the right bar).
- **Left, collapsible Work bar:** Jobs (your role card with desk, tasks today, speed, Go to desk / Start task; the job board with roles and gigs), Friends (the number of people online, then only your friends and teammates, with a message button), and Rooms in Simplified view (counts only). Strangers aren't listed: you meet people by passing them in the world and pressing Talk or Add friend on their card. Starts collapsed on phones.
- **Bottom centre (desktop):** the three Community sections (Career Arena, Team Upskill Space, Chat) float as a pill bar. Phones keep the fixed bottom nav.
- **Right navigation:** Find me, zoom in/out, Simplified view.
- **Simplified view:** zooming out past 1.5× the whole-map zoom switches to it; zooming back in past 3× returns to the previous full preset. Walking is 2.2× faster there (`SIMPLIFIED_SPEED`). Pinch-zoom works on touch screens.
- **Bottom-right action bar:** Join (camera/microphone check), Break / Back, Autopilot on/off, and your avatar, which opens the stats popup (rank, coins, speed, tasks today, reputation with the let-go line, energy, skills, tools).
- **Task card:** under the right bar. It shows the countdown, progress, the deadline marker at your speed, a projected delivery, and the pause reason with a one-tap fix.

## Tutorial

`src/components/Tutorial.tsx` (`TOUR`). It runs at first sign-in, after a one-screen welcome (name and character). There are five SoWork-style steps, each waiting for the real action: walk over to **Guide Kemi** (a stationary NPC, `bot-guide`, placed beside the spawn point), press Talk on her card, get hired, sit at your desk and start a task, and turn on Autopilot. Kemi's chat replies give the next step for where the player is in the loop. Steps can be skipped; the header's Tutorial button replays the tour. Progress is saved in the browser (`cc_tour`).

## Known limits

- **Join is a device check.** It requests camera and microphone permission, previews them and shows a mic level. No audio or video is sent to other players yet; proximity calls need a media service (e.g. LiveKit, Daily or WebRTC with a TURN server).
- **No sitting pose.** "Seated" is a position on the chair tile. The live character renders standing. The asset kit's `sit-down` and `seated-work` strips are prototypes for that work.
- **Seat claims are server-authoritative but simple.** Desks are assigned at hire, not reserved per visit. Two players can't share a desk index, but nothing stops one from standing on another's chair.
- **Day length** is a server environment value; the client receives it in the `hello` acknowledgement.
- Task content is time-on-seat. The old multiple-choice task questions remain only in interviews.

## Checks

- `npx tsx scripts/check-community.ts` runs an isolated server with `TASK_TIME_SCALE=0.01` and `GAME_DAY_MS=1000`. It covers desks, sit-to-start, full delivery, pause on leaving, partial pay, reputation loss, firing and the rehire block, full-company hiring, a juggled slow gig (the 5:00 / 3:00 example), and Autopilot online then offline.
- `npx tsx scripts/check-environment.ts` checks routes, doors and sprite variants, including the Co-work Café desks.
