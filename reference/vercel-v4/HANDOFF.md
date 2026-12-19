# Career Compass handoff

## Hosted v4 preview — 26 October 2026

Live app: https://career-compass-community-v4-faiths-projects-eaa3d7c7.vercel.app

Vercel project: `career-compass-community-v4` in Faith's projects (`prj_WOwRaGZn9jta390sAXyZgBsyVTXa`). This is a new isolated project; the existing Career Compass sites were not replaced. The main deployment is public; preview deployments remain protected. Source code is not publicly listed by Vercel.

Read `docs/VERCEL-V4.md` before changing hosting. The existing game server is exported through `api/game.ts`, using `/api/game` for hosted WebSockets and `/socket.io` locally. Server/shared imports now use explicit JavaScript extensions for Node ESM compatibility.

This is a playable **temporary-state preview**, not the durable production backend. Hosted profiles, chat, teams and tasks can reset when an instance is replaced. Players on different instances may not share a world. Offline Autopilot depends on that instance remaining active. Add authenticated identity, persistent shared storage, cross-instance events and task recovery before a real learner programme uses it. Local saves and credentials were excluded from the deployment.

Verified after deployment: public HTTPS HTML, both world manifests, character artwork, secure WebSocket connection, guest-profile creation, labelled demo-team assignment and Arena room join. Locally, type checking, the build and all eight v4 game checks passed. Visual browser checks were not repeated during hosting. The verification record is `art-work/deployment-v4/verification.json`.

Current transferable v4 exports: `handoff/career-compass-developer-project-community-v4.zip` (source plus assets and notes) and `handoff/career-compass-asset-handoff-community-v4.zip`. Historical v3 exports remain unchanged.

## Game loop, floating controls, tutorial and mobile (community v4) — 26 October 2026

Read `docs/GAME-LOOP.md` first. Summary:

- **Seated, timed work.** Roles have tasks per day, seated work per task and a deadline. Work only progresses at your own desk and pauses on breaks (the deadline doesn't). Pay is the share delivered. Speed comes from upskilled skills. Reputation drops on late work; below 50 you're let go. Companies hire only while a desk is free. Gigs use the new **Co-work Café** (formerly the Career Fair Hall). **Autopilot** is back: it works through the day's tasks online and offline, capped at the daily quota.
- **Floating controls.** A collapsible left Work bar (Jobs, People, Rooms in Simplified view), right navigation (Find me, zoom, Simplified view), and a bottom-right action bar (Join camera check, Break, Autopilot, avatar → stats). The old fixed left column and Jobs/People modals are gone. Zooming far out enters Simplified view, where travel is 2.2× faster; zooming back in leaves it.
- **Tutorial.** A one-screen welcome, then five steps at first sign-in: meet Guide Kemi beside the spawn point, talk to her, get hired, sit and work, and turn on Autopilot. Replay it from the header.
- **People.** The panel shows the online count plus only your friends and team; you meet others by passing them in the world. On desktop the three section tabs float at the bottom.
- **Reconnects.** After the socket reconnects (e.g. a server restart), the client re-sends its position, so the server's seat check matches what you see.
- **Scaled down for phones.** 56 px header, 48 px tabs and a 56 px bottom nav. The Work bar starts collapsed on phones, panels and cards are sized to the viewport, and pinch-zoom works.

Verified: `npm run typecheck`, `npm run build`, `npx tsx scripts/check-community.ts` (all eight checks pass, including the new desk/deadline/reputation/capacity/gig/Autopilot checks) and `npx tsx scripts/check-environment.ts`. The browser walkthrough covered the full tutorial on desktop, plus the Arena, Jobs panel and Join sheet at 375 px.

Not verified: a live camera preview (the test browser had no camera; the blocked-permission path was checked), real two-person sessions, and the separate picture-in-picture window. `scripts/smoke-test.ts` still uses the removed team-invite flow after its job section.

Still open: no audio/video transport behind Join, no sitting pose (the avatar stands on the chair), and the same large main-bundle warning.

## UI restoration — 26 October 2026

Preserve the restored original header and dark floating Arena toolbar when extending Community. Keep the three Community tabs and the new career/team rules. The earlier refactor accidentally disconnected existing view controls; they are now reconnected.

- Original header: rounded search field, coin pill, request notifications and avatar/rank. The search field is restored visually; search results are not implemented.
- Arena toolbar: space switcher, graphics presets and layer toggles, Simplified view, Mini mode and full screen.
- Simplified view: flat room outlines, portrait markers and a rooms/occupancy panel. The toolbar toggle and graphics preset use the same saved setting, including the legacy `cc_simple_mode` preference. Team rooms also expose a View selector.
- Mini mode: immediately opens an in-page fallback and attempts a separate picture-in-picture window where supported. The toggle closes it. Effect cleanup now accommodates React development effect replay. Final separate-window behaviour still needs a manual browser check.
- View switching: disposed sprite scenes stop asynchronous asset loading before touching destroyed graphics objects.

Key files: `src/components/Shell.tsx`, `src/components/ArenaControls.tsx`, `src/components/WorldViewSettings.tsx`, `src/components/MiniMode.tsx`, `src/pages/Arena.tsx`, `src/world/WorldView.tsx`, `src/world2d/quality.ts`, `src/world2d/SpriteScene.ts`.

Type checking and production build passed after these changes. Earlier browser checks confirmed restored headers, Simplified view and graphics controls. The latest mini-window fix could not be rechecked because local browser use is disabled in Work settings. Before release, test Normal → Lite → Simplified → Normal, reload persistence, room navigation, layer toggles, mini open/close and full screen on desktop and mobile. The build retains a large main-bundle warning.

Current exports: `handoff/career-compass-developer-project-community-v3.zip` and `handoff/career-compass-asset-handoff-community-v3.zip`. Older unsuffixed archives are retained historical snapshots.

## Community v3 and new art templates

Start with `docs/COMMUNITY-V3.md` for the three-tab Community product, real game rules, assigned-team bridge, integration checks and production limits.

Open [the new character/environment preview](http://localhost:5173/community-assets.html). The transferable package is `handoff/asset-kit/community-v3/`: ten unique single-facing character action drafts, six prop cutouts, a five-person hub concept, sources, PNG frames, editable briefs, seat/layer contracts, proposed layout and an offline preview. See its README before using generated motion. Sitting and seated work are art prototypes; runtime seat interactions remain developer work.

`scripts/art/build-community-kit.mjs` rebuilds the new art kit and preview. `scripts/art/package-handoff.ps1 -VersionSuffix '-community-v3'` creates new archives while preserving the previous exports. The new source export excludes runtime player saves and credentials.

Start the project with `npm install`, then `npm run dev`. Open `http://localhost:5173/`.

The owner can keep producing assets through [the asset workshop](http://localhost:5173/asset-workshop.html), using the briefs, guides, prompts and approval stages in `handoff/asset-kit/README.md`. The developers should begin with `handoff/asset-kit/docs/DEVELOPER-HANDOFF.md`.

## Review surfaces

- `/asset-workshop.html`: downloadable character, prop, wearable and seat templates; thirteen mannequin animation references; exact source coverage.
- `/environment-review.html`: original/improved campus layout and decoration, using the real sprite renderer.
- `/art-review.html`: original/refined Amara and furniture.
- `/sowork-template.html`: original eight-phase walking reference.

## Implemented in this pass

- A reusable asset kit and register, source/provenance notes and technical validation command.
- Character loader support for variable atlas column counts, metadata idle/walk fps, declared figure height and authored reverse directions. Existing five-row/six-column characters retain their defaults.
- Three/four-pod company layouts, thinner perimeter planting, floor inlays, entrance thresholds and room-purpose labels.
- An explicit fallback for the pre-existing primary-colour job-board key missing from the older baked manifest.

## Remaining work

- Reanimate Amara against the eight-phase pose reference; the current four-phase sheet has repeated stepping poses.
- Implement sitting/standing transitions, server-authoritative seat occupancy, jump/dance/reaction states and wearable rendering. Extracted source poses do not implement these features.
- Refit old accessory offsets to the revised character and author missing reference directions rather than inventing them silently.
- Use an approved rig/layered source and deterministic exports for the final production animation library.

## Checks

- `npm run typecheck`
- `npm run build`
- `npx tsx scripts/check-environment.ts` (all nine zones reachable, no blocked door tiles, all standing sprite variants resolve)
- `npx tsx scripts/art/validate-character-asset.ts public/assets/generated/characters/amara-v2.json public/assets/generated/characters/amara-v2.webp`

The art previews are development pages, not production build entries. Source/production assets use original artwork and the credited Kenney packs. SoWork art under `reference-only/` and `art-work/sowork-reference/` is kept as separately identified research material. Do not treat it as Kenney CC0 art.

The project export intentionally omits installed dependencies, runtime player data, local agent settings and environment secrets. Install dependencies and configure any optional service credentials on the development team's machine.
