# SoWork analysis → blueprint for a gamified career-simulation app

_Date: 2026-10-25. Sources: sowork.com marketing pages, Capterra listings, and the
publicly served web bundle at app.sowork.com (the same files every visitor's browser
downloads). No login, private API or paid feature was accessed._

> Use this as product/architecture inspiration only. Write your own code, art,
> maps and copy — don't reuse SoWork's bundles, assets or branding.

## 1. What SoWork is

A browser-based (plus Electron desktop) "virtual HQ": each team gets a 2D office map,
everyone is an avatar, and you talk by walking up to people. Around that core sit
work tools (chat, meetings, AI notes, tasks, presence) and a light game layer.

| Area | What's there | Evidence |
|---|---|---|
| Spatial world | Office map, rooms/zones, desks ("work spots"), doors, map templates, community maps | `MapDataStore`, `CreateRoomDefinitionModal`, `DoorManagementModal`, `SetMyWorkSpotModal`, `MapTemplateDirectoryModal`, `SubmitCommunityMapModal`, `sitZone` |
| Proximity A/V | Walk near someone → audio/video; meeting zones you can lock or auto-record | `ProximityCircle`, `proximityCircleEnabled`, `presenceMeetingZones`, `meeting_zone_lock`, `autoRecordMeetingZones`, LiveKit + Amazon Chime SDKs |
| Avatars | Character editor, wardrobe, faces, pets, emotes | `CharacterEditorModal`, `CharacterWorkbenchPage`, `WardrobeDebugModal`, `usePets`, `emoteCommand` |
| Gamification | Quests, tutorial rewards, reward chests, trophies, badges, scoreboard, unlockables/DLC, seasonal events, a multiplayer mini-game | `questStore`, `TutorialRewardsStore`, `RewardChestModal`, `trophyCodeReward`, `topBadges`, `ScoreboardModal`, `ProductUnlockedModal`, `TransferDlcModal`, `Halloween2025Modal`, `TankWar*`, `react-rewards` (confetti) |
| Work tools | Chat v2 (channels, threads, GIFs, PDFs), tasks, timers/pomodoro, message board, polaroids, weekly check-ins, Miro/Google Drive embeds | `ChatV2Shell`, `TasksShell`, `PersonalTimerModal`, `MessageBoardModal`, `PolaroidStore`, `WeeklyCheckupSubmitModal` |
| Presence | Status, mood, working hours, calendar auto-"in a meeting", app-activity sharing | `QuickStatusesModal`, `WorkingHoursExportModal`, `GCalOAuth`, `DesktopCapturer` |
| AI / memory | Recording, transcription, summaries, "Digest" knowledge explorer, AI agents in the office, MCP endpoint | `Digest*`, `CompareTranscriptsModal`, `getMCPEndpoint`, `McpConsent` |
| Growth / money | Freemium limits, seats, Stripe billing, affiliates, referrals, guest passes | `FreemiumLimitExceededModal`, `ManageSeatsModal`, `Stripe*`, `Affiliate*`, `GuestPassGiftModal` |
| Integrations | Slack, Google Calendar/Drive, Zapier, GitHub, Miro, Gong | `GaiaSlackInstall`, `ZapierOAuth`, `GitHubEditSubscriptionModal` |

**Pricing (vendor's blog):** free tier for small teams, up to ~$15/user/month; 7-day trial, no card.

### Tech stack observed
- **Frontend:** React + React Router, MUI (Material UI), i18next (~50 locales), Luxon, built with Vite (hashed `name-XXXXXXXX.js` chunks), static on S3 + CloudFront.
- **World rendering:** WebGL canvas (`WebGLUnavailableModal`, `WorldFpsLimiter`, `GameInputLock`, `isInputActionMovement`).
- **Realtime / backend:** Firebase (Auth + Firestore), plus WebSocket/Socket.io for live state.
- **A/V:** LiveKit and Amazon Chime SDK (probably migrating, or a fallback).
- **Ops:** Sentry, Segment/Amplitude, Intercom, reCAPTCHA. Desktop app is Electron.

## 2. The mechanics worth borrowing

1. **Space instead of links.** You "go" somewhere, you don't schedule. Zones carry meaning (meeting room, focus desk, lounge).
2. **Proximity = consent to talk.** A radius around the avatar opens A/V, and zones can be locked.
3. **Identity through customisation.** Avatar, wardrobe, pets and desk decoration are the main reasons people come back.
4. **Onboarding as quests.** Tutorial steps hand out rewards (chests, unlocks) and teach the product.
5. **Light competition.** Scoreboards, badges and seasonal events, kept separate from real work metrics.
6. **Ambient presence.** Status, mood and "what app I'm in" give a sense of others without needing a meeting.

## 3. Mapping to a gamified career simulation

| SoWork concept | Career-sim equivalent |
|---|---|
| Office map | **Company campus** with departments (Engineering, Marketing, Finance, HR) as zones |
| Work spot / desk | **Your role desk**: unlocks as you're "hired" or promoted |
| Meeting zone | **Simulation rooms**: stand-up, client pitch, code review, interview panel |
| Quests | **Work tickets / scenarios** with briefs, deliverables and rubrics |
| Reward chest / unlocks | **XP, salary (in-game currency), promotions, cosmetics** |
| Badges / scoreboard | **Skill badges** (communication, leadership, SQL…), team leaderboards per cohort |
| AI agents in office | **AI NPCs**: manager, client, interviewer, mentor that hand out and grade tasks |
| Weekly check-in | **Performance review** every sprint, giving feedback and a promotion decision |
| Mini-game (Tank Wars) | **Team challenges**: hackathon sprint, crisis simulation, case competition |
| Guest pass | **Recruiter/mentor visitor mode** to watch portfolios or run mock interviews |

**Core loop:** take a ticket from an NPC → collaborate in a zone with peers or AI → submit → AI and peer grading → XP, skill badges, currency → promotion unlocks new zones and harder scenarios.

## 4. Suggested stack for your build

| Layer | Pick | Why |
|---|---|---|
| App | **Next.js + React + Tailwind** | Fast UI for menus, dashboards and profiles |
| 2D world | **Phaser 3** (or PixiJS) + **Tiled** maps | Mature tilemaps, collisions, sprites; Tiled gives you a map editor for free |
| Realtime positions | **Colyseus** (authoritative rooms) or Supabase Realtime for an MVP | Movement/state sync at 10–20 Hz per room |
| Proximity A/V | **LiveKit** (open source / LiveKit Cloud) | Subscribe only to tracks of nearby participants, with volume falling off by distance |
| Auth + DB | **Supabase** (Postgres, RLS, Storage) | Users, orgs, quests, XP ledger, badges |
| AI NPCs | **Claude API** | Scenario generation, role-play, rubric grading |
| Hosting | Vercel (web) + Fly.io/Railway (Colyseus game server) | Vercel functions can't hold long-lived WebSocket game rooms |

### Starter data model
`users, profiles(avatar_json), orgs, campuses(map_id), zones(type, bounds), roles(level, dept), user_roles, quests(scenario, rubric, xp, dept, min_level), quest_attempts(status, submission, score, feedback), xp_ledger, badges, user_badges, currency_ledger, items(cosmetics), inventory, reviews(sprint, outcome)`

## 5. MVP scope (4–6 weeks)

1. Auth, avatar picker, one Tiled campus with 4 department zones.
2. Multiplayer movement and presence (Colyseus), plus proximity chat bubbles. Add LiveKit audio in week 3+.
3. Quest board with 10 handcrafted scenarios, AI-graded submissions, XP and levels.
4. Badges, cohort leaderboard, a promotion that unlocks a new zone.
5. Simple instructor/admin panel to author quests and see progress.

Later: proximity video, desk decoration and cosmetics shop, team challenges, mentor guest mode, Electron/mobile.
