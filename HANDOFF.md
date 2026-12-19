# Career Arena test version: developer handoff

This repo is a **stand-alone front-end preview** of the Career Arena, built to be shown and deployed on its own (Vercel) and then integrated into the iPlace platform (React 18 / Vite / Laravel 11 + Sanctum / MySQL). Nothing here talks to a server: all state is in the browser's `localStorage`. This note lists what is simulated and where it should plug into the platform.

## Flow

1. `/onboarding/index.html`: the admission onboarding (Uzezi's v5 build, static HTML/JS, unchanged apart from two hooks).
   - Final screen "Preview the Career Arena" now calls `enterArena()` (end of `public/onboarding/pdf-flow.js`). It saves `{first, last, ageGroup, route, stage, priority, skills, explore, admission: 'under_review'}` to `localStorage['iplace:onboarding:v1']` and goes to `/?from=onboarding`.
   - Toolbar has a "Skip to the Arena" link.
2. `/`: the Arena (React). Welcome, then character creator, then a two-tap energy check (career type + shadow type, framed as a hypothesis), then a short prologue, then Career Plaza.
3. **Admission gate:** while `profile.admission === 'under_review'` the player can explore everything and work entry jobs, but Compass University lessons, job-skill courses, promotions, Trybes and rank above Junior stay locked. Settings → "Simulate admission" flips `admittedPreview` for testers.

## How the world works

- **Isometric 2D** on a plain Canvas 2D (no Pixi/Three). Projection and depth sorting: `src/game/iso/iso.ts`. People: `src/game/iso/person.ts`. Floors, walls, props, buildings and pads: `src/game/iso/scene-render.ts`.
- **Scenes** (`src/game/scenes/`): the city plus six walk-in interiors (school, mall, cafe, university, bank, tech). Each scene is plain data: floor zones, props, NPC spots, and **pads**.
- **Pads** are the interaction model (no building menus). Stand on a pad and it does its thing:
  - yellow work pads (`station`): queue (serve people who line up), carry (pick up a stack, walk it to the blue drop pad), route (follow markers), hold (keep working)
  - green pay tray (`cash`): pay piles up as you work, walk over it to collect; purple `clockout` ends the shift and shows the report
  - dashed price pads (`buy`, `outfit`, `lesson`, `course`): coins drain into the pad while you stand on it; progress is kept if you step off
  - `food`, `rest`, `social`, `gift`, `enter`/`exit`, info pads (`wing`, `dept`, `vacancies`, `watch`)
- **Decisions:** every 3rd unit of work at a station brings up a situation from the Security/Teacher/Sales simulator content. Who brings it is set per task in `ASK` (`src/game/play.ts`): the next person in a queue, someone who walks up, a seated student raising a hand (each shows a speech bubble with the question, then opens the overlay), or a notice on the place's task board (`board_school`, `board_mall`) that opens when the player walks onto it. The overlay is `src/ui/Decision.tsx` (stars, XP, streaks). `window.__arenaShift` exposes the shift store for testing.
- **Zoom:** mouse wheel, pinch, `+`/`-` keys, and the floor bar buttons. The floor bar's menu jumps to areas in the current scene.
- **Tutorial:** `src/ui/Tutorial.tsx`, coach-mark steps that highlight a `data-tour` element or show a world waypoint, and wait for the real action.

## Code map

| Path | What |
|---|---|
| `src/game/engine/World.tsx` | Loop, camera, input (keys, click, joystick, wheel, pinch), collision, NPCs, queues, pad behaviour, drawing |
| `src/game/play.ts` | Shift rules, pay, food, buying |
| `src/game/shift.ts` | Current shift state (not persisted) |
| `src/game/store.ts` | Zustand store persisted as `career-arena:v2` |
| `src/game/data/*` | Content: jobs, shop, lessons, NPCs, missions, career types |
| `src/ui/*` | HUD, floor bar, tutorial, cards, modals |

## Rules implemented (tune in data files)

- **Energy** 0–100 (+10 max on check-in days), regenerates 1 point per 6 minutes (`ENERGY_PER_MS` in store; Settings has ×10/×60 for testing).
- **Fit cost** per task action vs player type: perfect ×0.75, shadow ×1, neutral ×1.25, RIASEC-opposite ×1.5 (`careerTypes.ts`). A shift is 12 units of work at 3 energy × fit (`play.ts`), so about 27 to 54 energy.
- **Pay**: 70% of salary arrives as you work (on the pay tray); finishing the shift adds a bonus up to salary × performance band (Security simulator bands, `payMultiplier`).
- **Recharge:** meals (max 3/day, energy drinks max 2/day), benches and the cafe sofa (+1 per 1.5 s, 24/day), cafe tables (3/day, 5 coins, up to +10 each), coffee gift (+reputation), trivia (once a day), passive regen.
- **Coins:** start 200; daily check-in pays 50 / 75 (day 3+) / 100 (7+) / 125 (14+) / 150 (30+). Lessons cost 50 + 10 per lesson number. Coin bundles are **simulated** (no payment).
- **Rank** Intern → Junior by XP; Associate+ needs admission, lessons and peer-reviewed assignments, so it can't be bought.
- **Phone** (500 coins) unlocks number, contacts ("Save number" on NPCs), messages and the Trybes tab.

## Integration map (platform)

| Front-end piece | Platform target |
|---|---|
| Onboarding profile in localStorage | Admission application record; `admission` from the admissions decision. Replace `readOnboarding()` with an authenticated `/me` call |
| `store.ts` persistence | Server state per user. Suggested: `GET/PUT /api/arena/state` for position/look, plus event endpoints below. Server must be source of truth for coins, XP and energy |
| Energy, shifts | `CareerArenaEngineService`, `arena_jobs`, `arena_decision_tasks`, `arena_task_sessions`, stamina. Send each choice; let the server compute cost and pay |
| Coins | `coin_transactions`, `/daily-coins` (check-in), Paystack for bundles |
| Store items/outfits | Arena store tables |
| Phone, contacts, messages | Presence + chat services; proximity voice (WebRTC) before phone, DMs after |
| Trybes tab | Trybes (cohort teams, quests, **peer review only**; guardian review is retired), matching service |
| Lessons/courses | Course/lesson tables; video URLs; quiz results; weekly assignment → peer review → rank gate |
| NPCs/missions | Can stay as content files or move to CMS tables |

## Before real coins or real users

Fix the platform's P0s first: the user-ID fallback to user 2, header-based admin auth, and the universal OTP `123456`. Do not enable Paystack bundles until those are closed. Under-18 players are flagged in the onboarding profile (`ageGroup`); keep NDPA 2023 consent in mind before any chat or Trybe features go live for them.

## Not in this build

Multiplayer presence (the world supports it: 25 per instance), real voice chat, Trybe missions, lessons 5–16 content, remote gigs, entrepreneurship, more districts (bus stop teases them), layered player sprites (see ASSET-BRIEF.md 4b).


Debug handle: `window.__arena.getState()`. Teleport (tile coords): `dispatchEvent(new CustomEvent('arena:teleport', {detail:{x:22, y:25, scene:'city'}}))`.
