# Career Arena test version: developer handoff

This repo is a **stand-alone front-end preview** of the Career Arena, built to be shown and deployed on its own (Vercel) and then integrated into the iPlace platform (React 18 / Vite / Laravel 11 + Sanctum / MySQL). Nothing here talks to a server: all state is in the browser's `localStorage`. This note lists what is simulated and where it should plug into the platform.

## Flow

1. `/onboarding/index.html`: the admission onboarding (Uzezi's v5 build, static HTML/JS, unchanged apart from two hooks).
   - Final screen "Preview the Career Arena" now calls `enterArena()` (end of `public/onboarding/pdf-flow.js`). It saves `{first, last, ageGroup, route, stage, priority, skills, explore, admission: 'under_review'}` to `localStorage['iplace:onboarding:v1']` and goes to `/?from=onboarding`.
   - Toolbar has a "Skip to the Arena" link.
2. `/`: the Arena (React). Welcome, then character creator, then a two-tap energy check (career type + shadow type, framed as a hypothesis), then a short prologue, then Career Plaza.
3. **Admission gate:** while `profile.admission === 'under_review'` the player can explore everything and work entry jobs, but Compass University lessons, job-skill courses, promotions, Trybes and rank above Junior stay locked. Settings → "Simulate admission" flips `admittedPreview` for testers.

## Code map

| Path | What |
|---|---|
| `src/game/engine/World.tsx` | Canvas 2D engine: loop, camera, keyboard/click/joystick movement, collision, NPC wandering, interaction, y-sorted drawing |
| `src/game/engine/render.ts` | Procedural world art (ground, buildings, props, traffic). Each draw checks the asset manifest first |
| `src/game/engine/character.ts` | Procedural chibi characters + sprite-sheet path (`char.<id>`) |
| `src/game/engine/assets.ts` | Loads `public/assets/arena/manifest.json` (see ASSET-BRIEF.md) |
| `src/game/store.ts` | Zustand store persisted as `career-arena:v1`: energy, coins, XP/rank, streak, inventory, phone, contacts, missions, shifts, lessons |
| `src/game/data/*` | All content: map, jobs (Security from the simulator spec, Teacher, Sales), shop, lessons 1–16 (quizzes for 1–4), NPCs, missions, career types |
| `src/ui/*` | React UI: entry flow, HUD, panels, job simulator |

Debug handle: `window.__arena.getState()` in the console. Teleport: `dispatchEvent(new CustomEvent('arena:teleport', {detail:{x:1020,y:860}}))`.

## Rules implemented (tune in data files)

- **Energy** 0–100 (+10 max on check-in days), regenerates 1 point per 6 minutes (`ENERGY_PER_MS` in store; Settings has ×10/×60 for testing).
- **Fit cost** per task action vs player type: perfect ×0.75, shadow ×1, neutral ×1.25, RIASEC-opposite ×1.5 (`careerTypes.ts`). `SHIFT_SCALE = 0.55` in `JobSim.tsx` makes a shift about 27/45/54 energy. Perfect-fit tasks give 1 energy back per choice.
- **Pay** = salary × performance band (Security simulator bands, `payMultiplier`), prorated if energy runs out mid-shift.
- **Recharge:** meals (max 3/day, energy drinks max 2/day), park bench rest (3/day, free), cafe table (3/day, 5 coins), coffee gift (+reputation), trivia (once a day), passive regen.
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
