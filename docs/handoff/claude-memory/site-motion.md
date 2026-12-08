---
name: site-motion
description: ระบบ animation ของเว็บ (GSAP, พิมพ์/ลบข้อความ, Reveal) ทำเสร็จ 2026-12-04 ยังไม่ commit; สิ่งที่ยังไม่ได้ตรวจและเหตุผลการออกแบบ
metadata:
  type: project
---

ผู้ใช้ขอ animation ทั้งเว็บ เน้นพิมพ์ ลบ และพิมพ์ข้อความใหม่ในหน้าข่าวกับหน้าประวัติ ทำเสร็จ 2026-12-04 ยังไม่ commit ตอนบันทึก (เช็ก `git status` ก่อน) แผนที่อนุมัติ: `~/.claude/plans/shiny-sprouting-whistle.md`

**Why:** อยากให้เว็บน่าสนใจและน่าอ่านขึ้น

**How to apply:**
- งานใหม่ใช้ของเดิมใน `apps/web/app/_components/motion/` (`TypeText`, `TypeGroup`, `useTyped`, `Reveal`) และคลาส `jlp-in`, `jlp-slide`, `jlp-grow` ใน globals.css มี skill `gsap-*` ใน `.claude/skills/`
- ความเร็วพิมพ์: เลข `0.02` ใน `typer.ts`
- ใช้ IntersectionObserver แทน ScrollTrigger เพราะ ScrollTrigger จำตำแหน่งเดิมไว้ พอกรองข่าวแล้วหน้าสั้นลงอาจมีส่วนค้างซ่อน
- Typewriter ของ Motion ไม่ใช้ เพราะต้องซื้อ Motion+ ([[no-paid-map-services]])
- ไม่ใส่ในหน้าแอดมินและหน้ากฎหมาย

**ตรวจแล้ว:** build, typecheck, test; หน้าแรก, /news, บทความข่าว, /history (มือถือด้วย), แถบควบคุมของตัวจำลองน้ำท่วม, โหมดลดการเคลื่อนไหว (จำลองด้วยการแทนค่า matchMedia)

**ยังไม่ได้ตรวจ:** หน้าที่ต้องเข้าสู่ระบบ (/menu, /account, /reports/mine, /report), ผลคะแนนซ้อม (`DrillDebrief`), เมนูข้าง, เมนูบัญชี, ผลค้นหา, การ์ดจุดที่เลือกในตัวจำลอง, หน้า /learn, จอ 1920px

`pnpm lint` ไม่ผ่านเพราะรูปแบบไฟล์เดิม 6 ไฟล์ที่งานนี้ไม่ได้แตะ (docs 4 ไฟล์, snapshot 0002, scripts/dem.mts)

ทดสอบต้องเปิดบานเบราว์เซอร์ให้เห็นก่อน ไม่อย่างนั้น animation ไม่เดิน ([[browser-verify-tips]])
