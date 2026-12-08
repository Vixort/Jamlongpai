---
name: about-page-redesign
description: "หน้า /about ใหม่ เขียนโค้ดเสร็จ 2026-12-05 ยังไม่ commit ยังขาดชื่อทีมและช่องทางติดต่อ"
metadata:
  type: project
---

`/about` เขียนตามแคนวาส https://claude.ai/artifact/JrMjGuT8ot7oVg16wyuk8J แล้ว (2026-12-05) **ยังไม่ commit**
ไฟล์: `app/(site)/about/page.tsx` และ `FloodSoi.tsx` (ซอยที่กดให้น้ำขึ้นได้) ตรวจในเบราว์เซอร์แล้วทั้งจอใหญ่และมือถือ typecheck กับ Biome ผ่าน
ข้อ "ใครทำเว็บนี้ ติดต่อที่ไหน" ถูกตัดออกจนกว่าผู้ใช้จะให้ชื่อทีมและช่องทางติดต่อ `ComingSoon.tsx` ไม่มีหน้าไหนใช้แล้ว แต่ยังไม่ได้ลบ

**Why:** ผู้ใช้อยากให้คนใหม่เข้าใจว่าเว็บทำอะไร อ่านแล้วจบ และมีสรุป
**How to apply:** เมื่อได้ชื่อทีมและช่องทางติดต่อ ให้เพิ่มเข้าไปในรายการ FAQ ของ page.tsx ดู [[current-work]]
