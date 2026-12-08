---
name: design-preferences
description: "User wants full-width, image-heavy pages with real disaster photos (openly licensed, credited) — not text-heavy or boxed layouts"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 55323edd-1964-4b32-88cc-cbea321c5e79
  modified: 2026-11-26T02:42:57.263Z
---

ผู้ใช้ชอบหน้าเว็บที่ใช้พื้นที่เต็มจอ (ไม่เว้นขอบซ้ายขวา แถบยาวชนขอบ) และเน้นรูปมากกว่าข้อความ โดยใช้รูปภัยพิบัติจริง
ผู้ใช้เห็นทันทีเมื่อการ์ดไหนไม่มีรูป และขอให้เติมรูปให้ครบ

**Why:** ผู้ใช้สั่งแก้หลายครั้ง: "ใช้พื้นที่ให้เต็มหน้า อย่าเว้นว่าง" "เน้นแสดงรูปมากกว่าเนื้อหา" "รูปบางส่วนมันหายไป"

**How to apply:**
- container ใช้ `max-w-[1920px]` กับ `md:px-8 xl:px-12`
- หารูปจาก Wikimedia Commons ผ่าน API: Public domain, CC BY หรือ CC BY-SA
- ขออนุญาตก่อนดาวน์โหลดทุกครั้ง พร้อมบอกชื่อไฟล์ ผู้ถ่าย สัญญา และขนาด (ดู [[workflow-rules]])
- แปลงเป็น WebP เก็บที่ `public/photos/`
- ลงทะเบียนรูปใน `app/_lib/photos.ts` และแสดง `PhotoCredit` ทุกที่ที่ใช้รูป ถ้าแก้รูปให้ใส่ `edited`

วันที่ 2026-12-03 ผู้ใช้บอกว่าหน้า `/menu` ที่พื้นครีมล้วน "น่าเบื่อ" และ "ดูไม่น่าเชื่อถือ" หน้ายาวๆ จึงควรสลับพื้นหลังแต่ละช่วง (รูป เขียวเข้ม ดำ ครีม) และใส่รูปถึงส่วนล่างของหน้าด้วย
