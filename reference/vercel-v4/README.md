# Original Vercel v4 reference

This folder contains the source and runtime assets from the local project used for the original Career Compass Community v4 deployment. The newer GitHub Arena remains at the repository root.

- Start with HANDOFF.md for the game features and docs/VERCEL-V4.md for the deployment setup.
- Run npm ci and npm run dev from this folder to run the original game separately. Its Vite and game server ports are 5173 and 3001.
- Runtime maps, characters, and inventory art are in public/assets/generated.
- The editable character and environment art handoff is in handoff/community-v3. Its animation frames are design drafts. See its README for the intended use.
- The GitHub Arena already includes the latest onboarding illustrations and icons in public/onboarding/assets at repository root. Its onboarding also saves the player profile for the Arena handoff.

This reference excludes local player data, credentials, build output, and extracted third-party research art. The Vercel deployment uses temporary game state.
