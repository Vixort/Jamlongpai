---
name: sandbox-first-realistic-later
description: JamLongPai disaster-sim site — MVP is browser sandbox only; realistic server-side simulation deferred until after project presentation is approved
metadata:
  node_type: memory
  type: project
  originSessionId: f1daccc2-66f8-4f23-b4ad-0079c26d8623
  modified: 2026-11-19T03:32:34.611Z
---

JamLongPai = educational web app: pick an area (start: central Bangkok), view 3D city, run disaster simulations (flood first, then fire etc.), plus disaster/accident history map and risk map.

Decision (2026-11-19): build the **sandbox mode** (in-browser, WebGPU, approximate) for the MVP. The **realistic scenario mode** (HEC-RAS 2D / LISFLOOD-FP / ELMFIRE / OpenQuake on GPU workers, calibrated vs. 2011 flood) is explicitly parked until after the project presentation passes — then the user wants to discuss it again.

**Why:** MVP must be demoable for a project pitch; realistic hydrodynamic modelling is costly and data-heavy.
**How to apply:** Don't add server-side sim infra to MVP work; design the hazard-module interface so a realistic backend can plug in later. When the presentation is done, raise the realistic-mode plan again.

Also decided (2026-11-19): in the MVP users **cannot pick arbitrary locations**. They choose from curated places whose 3D model we pre-built (`featuredPlaces` in apps/web/app/hazards.ts). Free location search / on-demand model building is post-MVP.
