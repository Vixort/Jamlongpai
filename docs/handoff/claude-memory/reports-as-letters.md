---
name: reports-as-letters
description: "หน้า รายงานของฉัน เปิดจดหมาย และแจ้งจุดเสี่ยง เป็นแบบจดหมาย เขียนโค้ดเสร็จ 2026-12-04 ยังไม่ commit"
metadata:
  type: project
---

`/reports/mine`, `/reports/mine/[id]` และ `/report` เป็นแบบจดหมายตามแคนวาส https://claude.ai/artifact/Cwx1unbj9F3pTwm6JJE3jw เขียนโค้ดและตรวจในเบราว์เซอร์แล้ว (จอใหญ่และมือถือ) **ยังไม่ commit**

- ชิ้นส่วนร่วมอยู่ที่ `_components/reports/letter.tsx` ลายมือใช้ฟอนต์ Mali ผ่าน `font-hand` (ตัวแปรอยู่ใน layout ของ reports และ map เท่านั้น)
- แท็บ "รายงานของฉัน" อยู่บน navbar เฉพาะคนที่เข้าสู่ระบบ
- `/report?kind=<ประเภท>` เปิดเขียนทันทีพร้อมแสตมป์ที่เลือก

**Why:** ผู้ใช้ขอให้หน้ารายงานน่ารัก เข้าใจง่าย และทั้งสองหน้าเข้าชุดกัน
**How to apply:** หน้าใหม่ที่เกี่ยวกับรายงานให้ใช้ชิ้นส่วนจดหมายชุดนี้ ดู [[design-in-claude-design-first]], [[current-work]]
