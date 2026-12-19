# Vercel v4 preview deployment

Project: `career-compass-community-v4`, in Faith's projects. This is separate from the existing Career Compass sites.

Live URL: https://career-compass-community-v4-faiths-projects-eaa3d7c7.vercel.app

Verified deployment: `dpl_HhuJ1PikiJhndaRbM4QSeGsdCbYG`. Public app/assets and the secure game handshake passed. The production link is public; Vercel authentication remains enabled for preview deployments. Local browser automation was unavailable, so full visual verification is still outstanding.

## Structure

- Vite builds the client to `dist`.
- `api/game.ts` exports the existing authoritative HTTP/Socket.IO server as a Vercel Node function.
- The hosted build uses `VITE_SOCKET_PATH=/api/game`; local development continues using `/socket.io`.
- `vercel.json` sets the hosted build command and a 300-second function duration.
- Hosted startup uses a temporary directory instead of trying to write to the read-only deployment filesystem. Local saves are unchanged and are not uploaded.
- Hosted visitors receive explicitly labelled demo team assignments. `DEMO_COHORTS=0` disables the fallback. No real administrator or identity integration is implied.
- The hosted UI labels the deployment as a preview with resettable progress.
- Backend/shared relative imports use explicit `.js` extensions so emitted Node ESM imports resolve on Vercel; local TypeScript development still resolves the corresponding `.ts` files.

## Hosting limits

This deployment is a playable prototype, not the durable production backend. Profiles, team work, chat and career state live in the current server instance's memory and temporary JSON save. Instances may restart or be replaced; different visitors may reach different instances and not share a world. Offline Autopilot is not guaranteed after an instance stops. Function-duration disconnects require reconnection; durable session recovery still needs production work.

Before a real programme uses it, add authenticated identities, persistent shared storage, cross-instance presence/event distribution and recovery for active tasks and offline work. Do not upload `data/db.json`, real learner data, environment credentials, handoff ZIPs or extracted reference artwork.

## Deployment source selection and checks

`scripts/vercel-files.mjs` defines the source whitelist for connector uploads. It includes source, server, shared rules, the API entrypoint, build config and runtime maps/characters/tools. It excludes saves, research references, unneeded authoring material and archives.

Run `npm run typecheck`, `npm run build`, and `npx tsx scripts/check-community.ts` locally. Then run `npx tsx scripts/check-hosted-v4.ts https://YOUR-PRODUCTION-ALIAS` to verify the deployed app, world manifests, character asset, WebSocket connection, guest/team creation and Arena room join. The hosted check creates a clearly named temporary test profile; it sends no user chat messages.
