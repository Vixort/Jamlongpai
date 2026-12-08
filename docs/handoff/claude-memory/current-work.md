---
name: current-work
description: "ล่าสุด 2026-12-08 รอบ 13: รอบแก้เกม /evac 9 ข้อ commit c15bd72 push/deploy แล้ว (ก่อนหน้า 2c7334b); ยังค้าง docs/booth-poster.md และ .claude/skills/ ไม่ได้ commit; ยังไม่ได้ลองคุมด้วยมือถือจริงระหว่างเล่น; older notes below"
metadata:
  node_type: memory
  type: project
  originSessionId: ccdf59bd-00cf-4e62-b99b-4b04a08c8e7d
  modified: 2026-12-06T12:56:17.038Z
---

**2026-12-06 รอบ 11 (ล่าสุดจริง): เร่งความเร็วเว็บ commit dbaa59b ยังไม่ push**
- วัดเว็บจริง: เข้าครั้งแรก (function เย็น) 4–5 วิ, อุ่นแล้ว 0.1–0.9 วิ; ฟังก์ชัน Netlify อยู่สหรัฐ (ย้าย region ต้องจ่ายเงิน) DB อยู่โตเกียว query ละ ~0.2–0.6 วิ
- แก้: proxy matcher เหลือ `/` + หน้าสมาชิก (หน้าสาธารณะไม่ผ่าน proxy แล้ว), `unstable_cache` ข่าว (tag `news`, news-actions เรียก updateTag) และ hazard events, /menu เริ่มดึงเนื้อหาพร้อมเช็ก session, next.config headers() ใส่ Cache-Control 1 วันให้ /photos /home /places /textures /games /news ไฟล์รูป (netlify.toml จริงอยู่ apps/web/), ฟอนต์ mono ไม่ preload
- รายละเอียด ตัวเลขก่อนแก้ และขั้นต่อไปดู [[site-speed]]
- ณ 2026-12-08 main มี 4 commit ยังไม่ push: afb3978, 8b1cce5, 697fa62, dbaa59b (push = Netlify deploy ทั้งหมด) ถามผู้ใช้ก่อน push

**2026-12-06 รอบ 10: กันยิง request รัว ระยะ 1–2 commit 697fa62 บน main ยังไม่ push** (afb3978, 8b1cce5 ก็ยังไม่ push) รายละเอียดและระยะที่เหลือดู [[rate-limit-plan]]
- migration 0008 `rate_hits` + `rate_hit()` ลง Supabase จริงแล้ว
- ถัดไป: ถามผู้ใช้ว่าจะ push ไหม แล้วค่อยทำระยะ 0 (ตั้งเพดานเงิน ผู้ใช้ทำเองใน Netlify/Supabase), 3, 4

**2026-12-06 รอบ 9: แสตมป์ใช้ได้เฉพาะคนล็อกอิน commit 8b1cce5 บน main ยังไม่ push** (ต่อจาก afb3978 ซึ่งยังไม่ push เหมือนกัน)
- ตาราง `user_stamps` (migration 0007, RLS เปิด) ลง Supabase แล้ว; `/api/stamps` GET/POST (ไม่ล็อกอิน = 401, รหัสแสตมป์ที่ไม่รู้จัก = 400); `_lib/stamps.ts` มี `useStampBag()` และ `earnStamp`
- ไม่ล็อกอิน: เล่นเกมได้ แต่ไม่ได้แสตมป์ จอจบเกม/ฉากซ้อม, /stamps, ส่วนกระเป๋าใน /learn ขึ้น `SignInForStamps` (ลิงก์ login/signup พร้อม next)
- ตรวจแล้ว: API ทั้งสองกรณี, /stamps ตอนไม่ล็อกอิน; ยังไม่ได้ดูหน้าตาตอนล็อกอิน (pane ซ่อน หน้าค้าง "กำลังโหลด…")
- แสตมป์เก่าใน localStorage ไม่ได้ย้าย; บัญชี demo บน Supabase มีแถว rumor จากการทดสอบ; เบราว์เซอร์ในแอปยังล็อกอิน demo อยู่
- ถัดไป: ถามผู้ใช้ว่าจะ push ไหม (push = Netlify deploy)

**2026-12-06 รอบ 8: QR เข้าห้อง commit แล้ว afb3978 ยังไม่ push (ผู้ใช้สั่งห้าม push)**
- ห้องรอ /flood มี QR ข้างรหัส ลิงก์ `/join?code=<code>&go=1`; `go=1` ข้ามขั้น "เจอห้องแล้ว" ไปตั้งชื่อเลย (ลิงก์ ?code= เฉย ๆ ยังขึ้นเจอห้องเหมือนเดิม)
- ตัวสร้าง QR เขียนเอง `(play)/_party/qr.ts` (byte, ระดับ M, v1–9) + `RoomQr.tsx` ไม่เพิ่มแพ็กเกจ; ตรวจด้วยสคริปต์อ่านกลับ (RS, format, ข้อความ) ผ่าน แต่ยังไม่ได้สแกนด้วยมือถือจริง และยังไม่เห็นห้องรอเพราะต้องล็อกอิน
- ไม่ได้ออกแบบในแคนวาสก่อน (เป็นของเสริมในหน้าเดิม) เสนอผู้ใช้แล้วว่าวาดในแคนวาสได้ถ้าต้องการ
- วิธีทดสอบโดยไม่ล็อกอิน: สคริปต์ node แทนจอใหญ่ เข้าช่อง `realtime:room-000001` ผ่าน WebSocket (อ่าน NEXT_PUBLIC_SUPABASE_* จาก .env.local) ตอบ who ด้วย here {game:'flood', phase:'lobby'} แล้วเปิด /join?code=000001&go=1; อย่าใช้ `pkill -f` ชื่อสคริปต์ในคำสั่งเดียวกับ git เพราะฆ่า shell ตัวเอง
- ถัดไป: ผู้ใช้ลองสแกนด้วยมือถือจริง แล้วสั่ง push เมื่อพอใจ

**2026-12-06 รอบ 7: ทั้งหมด commit+push แล้ว main ที่ 65ccbe6** working tree สะอาด (ยกเว้น `.claude/skills/`)
- 77c77d8 เลขเวอร์ชันท้าย footer ทุกหน้า: "เวอร์ชัน <sha 7 ตัว> · อัปเดต <เวลา build ไทย>" ค่ามาจาก `next.config.ts` (`env` NEXT_PUBLIC_BUILD_SHA จาก COMMIT_REF ของ Netlify หรือ git, NEXT_PUBLIC_BUILD_TIME) แสดงใน `SiteFooter.tsx`; turbo.json ส่ง COMMIT_REF ผ่าน ใช้เช็คว่า Netlify deploy เสร็จหรือยัง (curl หน้าแรกแล้ว grep "เวอร์ชัน" ได้โดยไม่ต้องล็อกอิน)
- e8929af ผู้ใช้บอกว่า POTG ขึ้นแต่ฉาก 1: ทดสอบในเครื่องฉาก 2–4 ขึ้นปกติไม่มี error หาสาเหตุจริงไม่เจอ เปลี่ยน `pickPotg` ให้ใช้ `nextScene()` ถุงสุ่มใน localStorage (`flood-potg-bag`) ครบ 4 ฉากก่อนซ้ำ ถ้าผู้ใช้เล่น 4 รอบแล้วยังได้แต่ฉาก 1 = ฉาก 2–4 พังบน production ให้ขอ error จาก Console
- 65ccbe6 ห้องรอ /flood เดิมเป็นพื้นเทาเปล่า (ตอนเขียนไม่ได้ใส่ฉากจากแบบ HostLobby ในแคนวาส 41bb9225) ใส่ตึก แถบน้ำ ถนน ขอบทาง ฝน และชื่อขอบดำตามแบบใน `Lobby` ของ Host.tsx ยังไม่ได้เห็นบนจอจริงเพราะ /flood ต้องล็อกอิน (ไม่ล็อกอินแทนผู้ใช้)
- หมายเหตุ: login redirect ทิ้ง query (`/flood?potg=2` → next=/flood) จึงต้องล็อกอินก่อนแล้วค่อยใส่ ?potg=
- ถัดไป: ถามผลจากผู้ใช้ว่าห้องรอสวยไหม และ POTG วนครบ 4 ฉากหรือยัง

**2026-12-06 รอบ 6: ไฮไลต์แบบ POTG ของ Overwatch 2** commit+push แล้วเป็น da3dfcb (Netlify deploy เอง)
- อันดับ 1 ได้ POTG เสมอ สุ่ม 1 ใน 4 ฉาก: 1 ฉากเดิม 8.8 วิ, 2 ออร่า 11.4 วิ, 3 ระยะชูต 21.5 วิ, 4 เงาซ้อน 31.6 วิ ไฟล์อยู่ `flood/_game/potg/` (pick.ts, stage.ts ของกลาง, scene1–4.ts, scenes.ts) `/flood?potg=1`–`4` บังคับฉากไว้ทดสอบ
- ลบแล้ว: highlight.ts, reel.ts, join/HighlightSave.tsx (ไม่อัดวิดีโอบนมือถือแล้ว), `hl` ใน protocol
- reduced-motion ปิดแสงกะพริบในฉาก 4
- ตรวจภาพนิ่งทุกฉากแล้ว ยังไม่ได้ลองเกมจริงจนจบบนจอใหญ่และยังไม่ได้ฟังเสียง
- ฉากทุกฉากเป็นฟังก์ชันของเวลา t (วาดเฟรมไหนก่อนก็ได้) ถ้าจะปรับมุมกล้องหรือจังหวะ แก้ค่าใน `T` ของแต่ละ scene; ตรวจภาพนิ่งด้วยการทำหน้าแล็บชั่วคราวที่เรียก `makeStage(hl).draw(t)` หลายค่า t แล้วลบทิ้งก่อน commit
- ถัดไป: รอผู้ใช้ลองเล่นบนเว็บจริงด้วย `/flood?potg=N` แล้วบอกว่าฉากไหนต้องปรับ
- working tree สะอาด ยกเว้น `.claude/skills/` ที่ตั้งใจไม่ commit

**2026-12-06 รอบ 5:** ผู้ใช้บอกผ่าน commit และ push แล้วเป็น b2605c8 (รวม 7a97125 49d74ee ขึ้น Netlify ด้วย) migration 0006 game_rounds ลง Supabase จริงแล้ว (RLS เปิด) ยังไม่มีรอบจริงถูกเก็บ ดู [[multiplayer-quiz-plan]]
- งานที่ทำในรอบ 5: เก็บผลลง DB, การ์ดน้ำมา! ใน /learn (#party-games รูป GrandmaToss), หน้า "กำลังเข้าเกม" 5 วิ (_party/Splash.tsx), คนยืนเฉยโดนคลื่นแค่ครั้งเดียว, คำแนะนำท้ายเกม 12 ข้อ
- ยังไม่ได้ลอง: เล่นจริงบนเว็บจนจบรอบแล้วดูว่าแถวขึ้นใน game_rounds, แถบความคืบหน้าของหน้ากำลังเข้าเกม (เบราว์เซอร์ในแอปไม่วาดแอนิเมชัน), กล่องคำแนะนำบนกระดานคะแนนและบนมือถือ, iPhone Safari
- ยังไม่มีหน้าไหนแสดงผลจาก game_rounds (เช่น ประวัติรอบของโฮสต์) ถ้าผู้ใช้อยากได้ต้องออกแบบในแคนวาสก่อน
- คำแนะนำความปลอดภัยยังไม่ได้ตรวจกับหน่วยงาน

**2026-12-06 (ก่อนหน้า): แก้เกมน้ำมา! ตามผลทดลองเล่น 12 ข้อ** เขียนครบทั้ง 12 ข้อแล้ว รวมห้องรอสอนเล่น ของป่วน ไฮไลต์ 3D และอัดวิดีโอบนมือถือ commit แล้วเป็น 49d74ee ยังไม่ push รายละเอียดดู [[multiplayer-quiz-plan]] รอบ 4

**2026-12-06 (ก่อนหน้า): ช่องใส่รหัสกลางสำหรับทุกเกมหลายผู้เล่น commit แล้วเป็น 7a97125 บน main ยังไม่ push** (push = Netlify deploy เอง ถามก่อน)
- ผู้ใช้สั่งว่าช่องใส่รหัสห้ามผูกชื่อเกมเดียว ออกแบบที่แคนวาส https://claude.ai/artifact/AKwpdXzsbxvwfiFDpwLwR1 แล้วเขียนโค้ดตามแบบ รายละเอียดดู [[multiplayer-quiz-plan]]
- ทดสอบในเบราว์เซอร์ในเครื่องแล้ว: เจอห้อง แต่งตัว เข้าห้องได้ รหัสผิดขึ้นไม่พบห้อง แถบตรงแบบที่ 375 และ 1440
- ยังไม่ได้ลอง: กรณีห้องกำลังเล่นอยู่, มือถือจริง, หน้า /learn (ใช้คอมโพเนนต์เดียวกับหน้าแรก)
- ยังไม่ทำ: ป้าย "เล่นเป็นกลุ่ม" บนการ์ดเกม /learn และส่วน `#party-games` (ต้องมีเมื่อมีเกมที่สอง), การ์ดน้ำมา! ในคลังเกม, เก็บผลลง DB
- ถัดไป: ถามผู้ใช้ว่าจะ push หรือไม่

**2026-12-06 (ล่าสุด, ท้ายวัน): เกมหลายผู้เล่น "น้ำมา!" เล่นได้จริงและขึ้นเว็บแล้ว** main ที่ e9e45e5 push แล้ว
- เกม: commit eebddcb เป็นจอใหญ่ /flood กับมือถือ /join ดู [[multiplayer-quiz-plan]]
- ช่องใส่รหัสห้อง: commit e9e45e5 แสดงที่หน้าแรก / และหน้า /learn ไม่ได้ใส่ในหน้า /menu ตามที่ผู้ใช้สั่ง
- ไฟล์ช่องใส่รหัส `app/_components/JoinRoom.tsx` ไม่ได้ออกแบบใน Claude Design ก่อน เพราะผู้ใช้อยากทดสอบเร็ว
- เว็บจริงตอบ /flood เป็น 200 แล้ว แปลว่า Netlify deploy เองทุกครั้งที่ push ขึ้น main (บอกผู้ใช้แล้ว)
- ผู้ใช้กำลังจะทดสอบเล่นบนเว็บจริงกับมือถือจริง ถามผลก่อนเริ่มงานใหม่
- ยังไม่ทำ: เก็บผลเกมลง Postgres, การ์ดเกมนี้ในคลังเกม /learn, ผู้เล่นที่ยืนเฉย ๆ โดนคลื่นหักคะแนนซ้ำได้ (รอบทดสอบ −700 แต่คะแนนต่ำสุดตันที่ 0)
- Working tree สะอาด ยกเว้น `.claude/skills/` ซึ่งตั้งใจไม่ commit
- ข้อมูลทดสอบด้านล่าง (test_reporter ฯลฯ) อยู่แค่ใน Docker ในเครื่อง ไม่ได้ย้ายไป Supabase

**2026-12-05: everything below was committed as 23e7cb9 on `main` (not pushed); `.claude/skills/` (GSAP skills) left untracked on purpose.**

State on 2026-12-04 (last commit 19f232e on `main`, no remote push; the site animation and admin A3–A5 are finished in the working tree but **not committed**; they share some files, e.g. the news article page). Check `git status` and `git log` first; this may be out of date.

**Built, checked in the browser and committed** (1–4 in eaa698c, 5 in 19f232e):
1. Admin A1–A2: `apps/web/app/admin/`, `app/_lib/admin/`, migration `0003_admin_review` (already applied to the local database), `docs/admin-plan.md`.
2. New `/menu` following its canvas: `app/menu/page.tsx`, `app/menu/PhotoCard.tsx`, and a dark `SiteFooter` that every page shares. `_home/Spotlight.tsx` was deleted as unused.
3. New `/news` and `/news/[slug]` with highlights (`app/_lib/article.ts`, `app/_components/news/`), plus 3 stories about real events in `packages/db/src/seed.ts` and the local database (quake 2568, flood 2554, PM2.5). Markup: `==point==`, `^^figure^^`, `++to do++`, described in `article.ts`.
4. New `/history` and `/history/[slug]`: 27 real events in `packages/db/src/events.ts` (edit there, then `pnpm db:seed`), migration `0004_history_events` (applied locally), 19 new photos in `public/photos`.
5. Account page as settings only, no member sidebar, "กลับหน้าหลัก" button in simulators and drills: see [[account-simulator-nav-redesign]].

**Built, not committed:** animation across the site, see [[site-motion]] for what is left to check; and admin A3–A5 (news editor, users and roles, forwarding, merging, export), migration `0005_admin_complete` applied locally, details in `docs/admin-plan.md`. Checked in the browser with a temporary account.

Also not committed: the game library at `/learn` and the stamp bag at `/stamps` (12 stamps, finished 2026-12-04; typecheck, test and build passed), see [[learn-game-library]]; and the 5 big 2D games at `/learn/arcade` (17 stamps now), see [[big-2d-games]]. The whole working tree (96 changed paths) waits for the user to ask for a commit. The report pages as letters (/reports/mine, /report) are also built and not committed, see [[reports-as-letters]].

**Not checked:** games other than กระเป๋าหนีน้ำ and the Siam quake drill played to the end with their new stamps; in admin: saving an agency, the "หน่วยงานแก้ไขแล้ว" button, clearing strikes, reopening a merged report, and a real photo upload on a report since the photo fingerprint was added; the new top bar in the fire, wildfire and tsunami simulators and in the flood, quake, fire and wildfire drills (same `HomeLink`; quake, flood and the tsunami drill were checked); the three non-flood simulators and all drills on phones; the signed-out home page `/` with the new dark footer; the suspension after 3 strikes.

**Last session (2026-12-04, latest):** built `/reports/mine`, `/reports/mine/[id]` and `/report` as letters from the canvas; the user looked and said it is OK ("กำลังโอเค"). Biome on the touched files, typecheck and `pnpm test` passed; `pnpm build` was not run. Checked in the browser on desktop and phone sizes: a new report, and answering "ขอข้อมูลเพิ่ม". Not tried in the new look: a real photo upload, the "ฉันก็เจอ" button, the duplicate notice, and deleting a report. The temporary account was deleted. Nothing is half-written.

**Session before that (2026-12-04):** fixed the bug in the น้ำขึ้นบ้าน game (instant loss, character at the top of the screen: the first frame's `dt` could be negative; now clamped in `Arcade.tsx`) and added a practice round that teaches each of the 5 big games, see [[big-2d-games]]. Typecheck and Biome passed; `pnpm build` was not run again. In the browser the practice was played to the end only for rising; beat and dustguard were seen at their first step; smoke and climb were only run by the bot script. Nothing is half-written. Still left from before: try the games on a real phone and with real people, listen to the sounds, look at the 6 Turbopack build warnings.

**Next:** ask whether to commit (the tree is large; splitting it by feature would be sensible). Nothing left in the admin plan except its "ภายหลัง" row (rain data, agency API, email notices).

**Waiting for the user:**
- a read-through of the news stories before launch: the quake story's soft-soil and collapsed-building parts and most of the flood story rest on Wikipedia; the World Bank report is linked but was not read
- sources for 4 stories that are in the news design but not published: wildfire, flooded cars, calling 199, shelters
- the decisions at the end of `docs/admin-plan.md`, including the contacts of the 4 seeded agencies (from general knowledge, unverified); the drafted defaults are in use (accounts under 7 days need 2 reviewers, 3 strikes suspend for 30 days)
- a contact channel for `/privacy`, and a legal check before launch
- a check of the history figures against official documents: most rest on Wikipedia. The history map is not built

**Local test data:** users `test_reporter` and `test_newbie`, reports starting with "ทดสอบ", and `demo` set to admin. Offer to delete them when no longer needed.

**Design canvases:** report page https://claude.ai/artifact/HZ6erqcNEH6ZNtR7GxoTzh, admin https://claude.ai/artifact/KSToCCG5ECbik64es5Wc43, menu https://claude.ai/artifact/14T7yxtTnckTQ4cYkm8dzz, news (built 2026-12-03) https://claude.ai/artifact/E896D64BPk7GZPcjqufPCy, history (built 2026-12-03) https://claude.ai/artifact/DnuxAv2N6LUQcHr65Hfd3k

Related: [[feature-backlog]], [[design-in-claude-design-first]], [[workflow-rules]].

2026-12-05: หน้า /weather commit แล้วเป็น f448c3a บน main (ยังไม่ push) ดู [[weather-page]]
