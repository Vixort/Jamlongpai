---
name: feature-backlog
description: "Where the user's requested future features and missing pages are tracked (docs/backlog.md)"
metadata:
  node_type: memory
  type: project
  originSessionId: 55323edd-1964-4b32-88cc-cbea321c5e79
  modified: 2026-11-22T14:59:40.030Z
---

On 2026-11-22 the user asked to record future features so they aren't forgotten. They live in `docs/backlog.md`:
- N1: risk-point reports by citizens, on the 2D map only
- N2: Google login (ThaiID later)
- N3: a login-gated MainMenu page plus news
- P1–P18: missing pages and UI

**Why:** the user wants one list to come back to. Each phase still needs their approval before work starts.

**How to apply:** when the user asks "what's left" or picks a next feature, read and update `docs/backlog.md` instead of starting a new list. Decisions made 2026-11-22:
- reports cover all of Bangkok, on a free basemap
- reports are moderated by the team plus volunteers from other agencies; an agency API comes later
- public pages are home, simulate, history, learn and news; menu, report and my reports need login
- the database is local PostgreSQL in Docker for now, not Supabase
- login is username/email + password; Google login comes later
- the home page and /menu must show content readable without clicking (news, event photos)

S1–S4, H1–H5 and N1 are done and committed. For what is in progress, see [[current-work]].

Related: [[no-paid-map-services]], [[sandbox-first-realistic-later]].
