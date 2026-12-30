# Curio agent guide

Shared by Claude and Codex. Read `docs/ai/workspace.md` before starting work.

- `apps/mobile`: Expo SDK 58 client and PWA. `apps/learning-library`: Next.js 16 processor on Cloudflare Workers, with its own `AGENTS.md` that also applies there. Each app has its own `package-lock.json`; there is no root workspace.
- Set up with `bash scripts/agent-setup.sh`. Before handing off, run `bash scripts/agent-check.sh` (the CI commands), or add `--full` to include the processor build and a local serving check. Neither needs credentials.
- Use npm with the committed lockfiles.
- Work on a new branch from `main`, one writer per branch, and open a PR. Keep existing and `backup/*` branches as they are.
- Ask Kelly before anything that reaches a live service: `deploy:*`, `wrangler` commands with `--remote`, `wrangler secret`, `wrangler pages deploy`, `eas build` or `eas submit`.
- This repository is public. Keep credentials, `.env` files, tester details and real saved content out of commits, PRs and logs.
