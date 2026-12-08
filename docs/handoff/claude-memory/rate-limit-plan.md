---
name: rate-limit-plan
description: แผนกันยิง request รัว 5 ชั้น (0–4); ระยะ 1–2 เสร็จ commit 697fa62 2026-12-06 ยังไม่ push; ระยะ 0, 3, 4 ยังไม่ทำ
metadata:
  type: project
---

ผู้ใช้อยากกันโดนยิง request รัว เพื่อไม่เสีย credit ของ Netlify/Supabase แผนมี 5 ชั้น:

- **ระยะ 0 (ยังไม่ทำ ผู้ใช้ต้องตั้งเอง):** แจ้งเตือนการใช้งานของ Netlify และอยู่แผนฟรี; Spend cap ของ Supabase
- **ระยะ 1 (เสร็จ 697fa62):** `/weather` เปลี่ยนจาก force-dynamic เป็น `revalidate = 600` (ต้องไม่มี `cache: 'no-store'` ใน `get()` ของ `_lib/weather/cache.ts` ไม่งั้นกลับเป็น dynamic); `useMe.ts` ใช้คำตอบ `/api/me` ซ้ำได้ 1 นาที แต่ถามใหม่ทันทีเมื่อออกจาก /login /signup /account
- **ระยะ 2 (เสร็จ 697fa62):** `_lib/auth/rate-limit.ts` `hit/blocked/clear` เป็น async: นับในหน่วยความจำก่อน ถ้ายังไม่เกินค่อยถาม Postgres `rate_hit(key, limit, windowSec)` (migration 0008, ตาราง UNLOGGED `rate_hits`, revoke จาก anon/authenticated) ถ้า DB ล่มใช้แค่ตัวนับในเครื่อง; `clientIp()`/`clientIpFrom(req)` อ่าน `x-nf-client-connection-ip` (เดิมอ่านค่าแรกของ x-forwarded-for ซึ่งปลอมได้)
  - ลิมิต: signup 5/ชม./IP; login ทุกครั้ง 60/15 นาที/IP + ผิด 10/บัญชี 30/IP; เปลี่ยนรหัสผ่าน 10/15 นาที; ส่งรายงาน 10/ชม. (ก่อน DB และก่อนย่อรูปด้วย sharp); แก้รายงาน 20/ชม.; confirm 60/ชม.; POST /api/stamps 30/นาที (ตอบ 429 + Retry-After); saveFloodRound 6/นาที
  - ทดสอบแล้ว: ฟังก์ชัน SQL, 429 ของ stamps ในแอปที่รันในเครื่อง, typecheck, build; ยังไม่ได้ลองโดนล็อก login จริงในเบราว์เซอร์
- **ระยะ 3 (ยังไม่ทำ):** ช่อง honeypot + เวลากรอกขั้นต่ำในฟอร์ม signup และแจ้งจุดเสี่ยง; ถ้ายังโดนอยู่ค่อยเพิ่ม Cloudflare Turnstile (ฟรี)
- **ระยะ 4 (ยังไม่ทำ):** Realtime ของน้ำมา! ห้องเชื่อม Supabase ตรงจาก client จึงจำกัดฝั่ง server ไม่ได้: throttle ข้อความ host/มือถือ, ปิดห้องที่ไม่มีคนเล่น, ตั้ง events-per-second ใน Supabase
- ยังไม่ได้เช็กว่า rate limit ระดับ edge ของ Netlify ใช้ได้ในแผนฟรีหรือไม่; Cloudflare proxy ต้องมีโดเมนของตัวเอง (ตอนนี้ใช้ *.netlify.app)

**Why:** ผู้ใช้ไม่อยากเสียเงินกับ host (ดู [[no-paid-map-services]], [[hosting-netlify-supabase]])
**How to apply:** เส้นทางใหม่ที่เขียนข้อมูลหรือกิน CPU ให้เรียก `await hit(...)` ก่อนแตะ DB; หน้าสาธารณะให้เป็น static/ISR
