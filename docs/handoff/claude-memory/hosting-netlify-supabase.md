---
name: hosting-netlify-supabase
description: "เว็บขึ้น Netlify + Supabase แล้ว (2026-12-06) — การตั้งค่า, จุดที่ต้องระวัง, สิ่งที่ยังไม่ได้ทดสอบ"
metadata:
  node_type: memory
  type: project
  originSessionId: 66fe5d69-2426-40be-a201-c4886df46008
  modified: 2026-12-06T01:36:58.322Z
---

**สถานะ 2026-12-06:** เว็บออนไลน์และเป็น public ที่ https://jamlongpai-web.netlify.app/ (ผู้ใช้เปิด public เองแล้ว) ตรวจด้วย curl: /, /history, /news, /weather, /learn, /login ได้ 200 ข้อมูลจาก Supabase และ Air4Thai ขึ้นครบ
โค้ด push แล้ว: remote `origin` = https://github.com/Vixort/Jamlongpai.git, commit a288154 บน main (ก่อนหน้านี้ไม่เคย push)

**การตั้งค่า**
- Supabase project ref `srtkiconreerhvpnpzmt` region **Tokyo** (ไม่ใช่ Singapore): DATABASE_URL ใช้ transaction pooler `aws-0-ap-northeast-1.pooler.supabase.com:6543` ดังนั้นทุก postgres() client ใน packages/db ต้องมี `prepare: false`
- `.env.local` ที่ root มีค่าของ Supabase แล้ว ค่า Docker เดิมเก็บเป็นคอมเมนต์ สลับกลับได้ (`pnpm db:up`)
- apps/web/next.config.ts โหลด `.env.local` ของ root เอง (Next ไม่หาที่ root)
- รูปเก็บผ่าน apps/web/app/_lib/file-store.ts: มี SUPABASE_SECRET_KEY → bucket private `report-photos`, `news-covers` ใน Supabase Storage; ไม่มี → ลงดิสก์ apps/web/storage
- Cert ของ Air4Thai ย้ายจากไฟล์ .pem ไปที่ app/_lib/weather/air4thai-chain.ts; รูปจำกัด 4 MB (Netlify รับ body ≤ 6 MB)
- Netlify: Package directory = `apps/web`, base ว่าง, apps/web/netlify.toml; env บน Netlify = DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
- ตาราง public ทั้งหมดเปิด RLS ไม่มี policy (ตั้งใจ: แอปต่อด้วย postgres จึงข้าม RLS; publishable key อ่านอะไรไม่ได้)
- Supabase MCP อยู่ใน .mcp.json; ผู้ใช้ยืนยันตัวตนผ่าน /mcp ในแอป desktop แล้วครั้งหนึ่ง แต่ session ใหม่อาจต้อง sign in อีก
- Supabase มี seed (27 เหตุการณ์, 6 ข่าว) และบัญชี `demo` เป็น admin; ข้อมูลทดสอบเก่ายังอยู่แค่ใน Docker

**ยังไม่ได้ทดสอบ:** ล็อกอินและอัปโหลดรูป (แจ้งจุดเสี่ยง, ปกข่าว) บนเว็บจริง — ผู้ใช้ต้องลองเอง (Claude พิมพ์รหัสผ่านบน netlify.app ไม่ได้)

**ค้างผู้ใช้:** เปลี่ยนรหัสผ่าน DB, SUPABASE_SECRET_KEY และ GISTDA_API_KEY เพราะเคยพิมพ์ในแชต แล้วแก้ทั้ง .env.local และ Netlify; ผู้ใช้บอกว่าจะเปลี่ยนเอง
ฟังก์ชัน `rls_auto_enable()` เรียกได้โดย anon (คำเตือนระดับต่ำจาก advisor) ยังไม่ได้ revoke

**Why:** ไม่อยากจ่ายเงิน ([[no-paid-map-services]]), ไม่เอา Vercel ไม่เอา VPS
**How to apply:** ทุกอย่างที่ต้องเขียนไฟล์หรือเปิดการเชื่อมต่อค้างใช้บน Netlify ไม่ได้ — ใช้ Supabase Storage/Realtime แทน; งานถัดไปคือเกมหลายผู้เล่น [[multiplayer-quiz-plan]]

Netlify deploy เองทุกครั้งที่ push ขึ้น main ใช้เวลาประมาณ 2–5 นาที ยืนยันแล้ว 2026-12-06 ไม่มี netlify CLI ในเครื่อง ถ้า deploy ล้ม ให้ผู้ใช้ส่ง log จากแท็บ Deploys มาให้ดู

ฟังก์ชัน Netlify (แพ็กเกจฟรี) รันที่สหรัฐ ย้าย region ไม่ได้ถ้าไม่จ่ายเงิน ทุก query ไป Supabase โตเกียวจึงช้า ~0.2–0.6 วิ ดู [[site-speed]]
