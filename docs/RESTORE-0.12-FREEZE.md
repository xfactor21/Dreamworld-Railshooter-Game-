# Dreamworld — proper 0.12 build restored, main frozen (Dec 24, 2026)

The Dec 22-24 pnpm/TypeScript monorepo (apps/, packages/) is an incomplete
rewrite shell, not the game. It must not replace the proper BUILD 0.12 game
(src/App.jsx + src/engine/, commit 0e813ebd929533a41dc1f1b51024ba57d17ccf2b),
which Chris promoted back to dreamworld.planet-x.co.

Restored at repo root:
- package.json: exact BUILD 0.12 config (vite build, buildNumber 0.12).
  package-lock.json was never overwritten and still matches it.
- vercel.json: builds the proper root game (npm ci, npm run build, dist),
  NOT apps/dreamworld/dist. The shell's pnpm install/build commands are gone.

Freeze: git.deploymentEnabled is false for main and production-0.13, so a
push to either branch cannot auto-deploy over the promoted 0.12 deployment.
Even if a deployment were triggered manually, it would now build the proper
0.12 game, not the shell.

Unfreeze only after the parity gate: every 0.12 screen/night/system present
in the upgraded build AND Chris playtest verdict. Then remove the
deploymentEnabled block in the same commit that is meant to deploy.
