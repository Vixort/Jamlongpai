---
name: site-speed
description: "เร่งความเร็วเว็บ 2026-12-06 commit dbaa59b ยังไม่ push; ตัวเลขก่อนแก้ไว้เทียบ, วิธีวัด, ทางเลือกที่เหลือ"
metadata:
  node_type: memory
  type: project
  originSessionId: d11a78ca-2d00-4cd3-8eda-9cf347a8181f
  modified: 2026-12-08T01:56:40.745Z
---

ผู้ใช้บ่นว่าเว็บโหลดช้ามากทั้งหน้าแรกและตอนเปลี่ยนหน้า แก้แล้ว commit **dbaa59b** บน main (ยังไม่ push ณ 2026-12-08)

**ตัวเลขก่อนแก้ (ไว้เทียบหลัง deploy)** วัดด้วย curl ttfb ที่ https://jamlongpai-web.netlify.app
- ครั้งแรก (เครื่องเย็น): `/` 5.2 วิ, /learn 4.1, /weather 4.3; หน้าอื่น 0.6–1.0
- อุ่นแล้ว: 0.1–0.9 วิ; ไฟล์ static ~0.4 วิ (รวม TLS)
- /api/me ที่ต้อง query DB 0.65–1.07 วิ เทียบกับไม่ query 0.37–0.48 วิ
- คำสั่งวัด: `curl -s -o /dev/null -w "%{time_starttransfer}" URL`; ดู header `cache-status`, `cache-control`

**สาเหตุ**
- proxy.ts (Node) ทำงานทุกหน้า ทำให้หน้า static ก็ต้องปลุกฟังก์ชัน
- ฟังก์ชัน Netlify อยู่สหรัฐ, Supabase อยู่โตเกียว: ย้าย region ฟังก์ชันได้เฉพาะแพ็กเกจเสียเงิน (ผู้ใช้ไม่จ่าย [[no-paid-map-services]])
- ไฟล์ใน public/ ได้ max-age=0

**ที่แก้ใน dbaa59b**: proxy matcher เหลือ `/` + /menu /report /reports /account /admin (ต้องตรงกับ MEMBER); `unstable_cache` ข่าว (tag `news`, news-actions เรียก `updateTag`) และ hazard events 5 นาที (cache คืน Date เป็น string ต้องแปลงกลับ); /menu ดึงเนื้อหาพร้อมกับ requireUser; `headers()` ใน next.config ให้รูป/json ใน photos home places textures games news เก็บ 1 วัน; ฟอนต์ mono preload:false

**ถัดไป**: หลังผู้ใช้สั่ง push ให้วัดซ้ำด้วยคำสั่งเดิมแล้วเทียบ และเช็กว่า Netlify ส่ง Cache-Control ของ next.config จริง; ทางเลือกที่ยังไม่ทำ: ping กันเครื่องเย็นทุก 5–10 นาที, ให้โฮสต์กับ DB อยู่ภูมิภาคเดียวกัน

หมายเหตุ: netlify.toml ตัวจริงอยู่ที่ `apps/web/netlify.toml` (ที่ root ไม่มี อย่าสร้าง) ดู [[hosting-netlify-supabase]]
