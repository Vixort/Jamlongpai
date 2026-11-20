# Data sources and licenses

Status: **to verify** = licence noted from memory and must be checked on the provider's site before use.
Anything non-commercial is fine for a student/educational project but blocks a commercial product later.

| Dataset                                | Used for                        | Licence (to verify)                                             | Status                                                                                                                              |
| -------------------------------------- | ------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| FABDEM (30 m, buildings/trees removed) | Sandbox terrain                 | CC BY-NC-SA 4.0 (non-commercial)                                | to verify                                                                                                                           |
| Copernicus GLO-30 DEM                  | Fallback terrain                | Free with attribution                                           | to verify                                                                                                                           |
| OpenStreetMap                          | Roads, canals, POIs, footprints | ODbL (attribution, share-alike for derived DBs)                 | in use: `scripts/build-city.mts` → `apps/web/public/places/*/city.json`; credit "© OpenStreetMap contributors" on the simulate page |
| Google Open Buildings 2.5D             | Building heights                | CC BY 4.0 or ODbL                                               | to verify                                                                                                                           |
| Google Photorealistic 3D Tiles         | 3D city view                    | Google Maps Platform terms: attribution, quotas, caching limits | to verify                                                                                                                           |
| OSM Buildings / Cesium OSM Buildings   | 3D fallback                     | ODbL / Cesium ion terms                                         | to verify                                                                                                                           |
| BMA district boundaries                | Search, areas                   | Thai open-government data                                       | to verify                                                                                                                           |
| GISTDA flood extents                   | History, risk layer             | Ask GISTDA                                                      | contact needed                                                                                                                      |
| EM-DAT                                 | History                         | Free registration, non-commercial                               | to verify                                                                                                                           |
| NASA FIRMS                             | Wildfire hotspots               | Open, with attribution                                          | to verify                                                                                                                           |
| ThaiRSC                                | Accidents                       | Ask provider                                                    | contact needed                                                                                                                      |
| Pollution Control Dept. (PM2.5)        | History, risk                   | Thai open-government data                                       | to verify                                                                                                                           |

## Sandbox terrain (current)

The prebuilt places use **synthetic terrain**, not a DEM: flat ground, roads 15 cm below plots, and a ~0.8 m basin at each place's low spot (`terrain: "synthetic-basin"` in `meta.json`). Within ~1 km of central Bangkok real ground varies less than the ≈2 m error of free DEMs, so this behaves more sensibly for the sandbox. FABDEM or a BMA/GISTDA LiDAR DEM replaces it in the realistic phase.
