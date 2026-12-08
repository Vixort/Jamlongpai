---
name: design-in-claude-design-first
description: "For new or reworked pages the user wants a Claude Design canvas first, then code; clean non-AI-slop look, easy to use"
metadata:
  node_type: memory
  type: feedback
  originSessionId: f2874d94-eaac-44ad-9f12-c221ebabd277
  modified: 2026-12-03T01:27:14.092Z
---

On 2026-12-03 the user asked to redesign the risk-report page "ด้วย claude design" before coding, and said it must be beautiful, "ไม่ ai slop", and easy to use. They also said a full-map page should not carry the member sidebar, because the site header already has the links.

**Why:** the first coded version looked like a generic form beside a map; the user wants to see and steer the look before it is built.

**How to apply:**
- For a new page or a big UI rework, make a Design canvas first (Artifact quickstart, intent "design"), using the site's own tokens from `packages/ui/src/tokens.css` and its fonts (Anuphan headings, IBM Plex Sans Thai Looped body). The user chose the site's own style over the account's "Design System" artifact.
- Draw desktop and phone artboards, then build the page to match.
- Map-first pages live in the `(map)` route group (header only, no sidebar or tab bar).
- The report page canvas is https://claude.ai/artifact/HZ6erqcNEH6ZNtR7GxoTzh.

Related: [[design-preferences]], [[feature-backlog]].
