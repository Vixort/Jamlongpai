---
name: account-simulator-nav-redesign
description: Canvas and status of the account page and simulator top bar redesign (asked 2026-12-03); built 2026-12-03
metadata:
  node_type: memory
  type: project
  originSessionId: a18fd53f-ed9d-4b12-829b-926a099f8205
  modified: 2026-12-03T16:45:45.212Z
---

On 2026-12-03 the user said the account page must be account management and settings only (no member sidebar: เมนูหลัก, แจ้งจุดเสี่ยง, รายงาน, ข่าวสาร, admin), and the simulator needs a button back to the main page instead of the logo opening the site drawer over the scene.

Canvas: https://claude.ai/artifact/8y9YzmRrNSf6zncKi3sQXC. Approved and built the same day (commit 19f232e).

**Why:** the same links appeared in several menus at once, and the drawer covered the scene.
**How to apply:** one place per link. When the sidebar goes, moderators need the admin link in the header's account menu and the drawer, or they lose the way in. Related: [[design-in-claude-design-first]], [[current-work]].
