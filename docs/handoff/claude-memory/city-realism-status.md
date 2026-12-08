---
name: city-realism-status
description: "Where the 3D city realism work stands (phases 1-5 done, Google tiles rejected) and the parked next options"
metadata:
  node_type: memory
  type: project
  originSessionId: f1daccc2-66f8-4f23-b4ad-0079c26d8623
  modified: 2026-11-20T03:56:42.281Z
---

As of 2026-11-20 all five phases of `docs/realism-roadmap.md` are done and committed (848a432). That commit also fixed the bridge bug where canal bridges were drawn as 11 m walls.

Google Photorealistic 3D Tiles was tried on 2026-11-20 and fully removed. The key returned 404 even after the user enabled Map Tiles API, and the user then rejected Google because it costs money (see [[no-paid-map-services]]).

Options the user parked ("เอาไว้ก่อน"); raise them again when the user returns to realism:
1. Drape Esri World Imagery over the ground and project it onto roofs. Esri's free quota and commercial-use terms are still unverified.
2. Ask GISTDA (bms@gistda.or.th) whether its Bangkok 3D model or orthophotos are open to use. GISTDA hosts them on Vallaris; no public API docs were found.
3. Free procedural fixes:
   - smoother asphalt texture (it currently looks like gravel)
   - OSM `building:colour` / `roof:colour`
   - landuse areas for parking and plazas instead of default lawn
   - `motorway_link` ramps, which are missing from the Overpass query

No free photorealistic 3D model of Bangkok exists outside Google; Vexcel is paid.

The working tree was left clean at 848a432. The user was told to delete the unused Google API key in Google Cloud Credentials, because it had been pasted into chat.

**Why:** the user wants the city to look more real and match reality, but only at no cost.
**How to apply:** when realism comes up again, start from these three options. Do not re-propose Google.
