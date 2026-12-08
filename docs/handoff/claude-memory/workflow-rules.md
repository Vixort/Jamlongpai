---
name: workflow-rules
description: "Standing rules for JamLongPai work — commits, secrets, downloads, protected folders, Overpass UA"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f1daccc2-66f8-4f23-b4ad-0079c26d8623
  modified: 2026-11-20T03:56:49.426Z
---

- **Commits:** only when the user asks. The user once asked for a commit before a risky change ("commit ไว้หน่อยก่อนจะเปลี่ยน").
- **GISTDA key:** lives in the root `.env.local` as `GISTDA_API_KEY` (gitignored, chmod 600). Never echo or commit it. The user was advised to regenerate it before launch.
- **`apps/web/public`:** never delete it. It holds the prebuilt city data and the textures.
- **Downloads:** data or asset downloads need the user's OK first, stating the file, its source and its size.
- **Overpass and GISTDA requests:** use the user-agent `jamlongpai-city-builder/0.1`. Rebuild the data with `pnpm build:city`.

**Why:** the user set these over earlier sessions.
**How to apply:** check this list before committing, touching secrets, or fetching data. Related: [[city-realism-status]].
