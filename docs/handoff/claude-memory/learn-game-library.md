---
name: learn-game-library
description: หน้า /learn คลังเกมแบบ Kahoot และกระเป๋าแสตมป์ /stamps เขียนโค้ดเสร็จ 2026-12-04 ยังไม่ commit; คำถามและเฉลยยังไม่ได้ตรวจกับหน่วยงาน
metadata:
  node_type: memory
  type: project
  originSessionId: ad805f30-c2a4-4a2d-b128-ad81f3f0f4f4
  modified: 2026-12-04T02:43:37.980Z
---

ผู้ใช้ขอ (2026-12-04) ให้หน้าเรียนรู้เป็นเหมือนคลังเกม มีเกมให้เล่นแบบ Kahoot/ควิซ สวยและใช้ง่าย

Canvas: https://claude.ai/artifact/P5GyQeoT8CQdiZQCwkhgQb มีหน้าคลังเกม, เกมตอบคำถาม ก ข ค ง, จริงหรือลือ, เรียงปีภัยไทย, กระเป๋าหนีน้ำ และจอมือถือ ฉากซ้อม 3D เดิม 7 ฉากอยู่ในคลังด้วย เล่นจบได้แสตมป์ของเกมนั้นเอง รวม 12 ดวง (17 เมื่อรวม [[big-2d-games]]) เก็บที่หน้า `/stamps` (กระเป๋าแสตมป์ ในเมนูบน) แยกแผ่นตามภัย ผู้ใช้ขอให้รู้สึกเหมือนเก็บความสำเร็จ; canvas มีจอ Stamps และ StampsPhone แต่จอคลังเกม (Main) ในนั้นยังเป็นรุ่นเก่า 5 ดวง

**Why:** หน้าเดิมเป็นรายการบทเรียน 4 การ์ด อ่านได้จริงบทเดียว

**How to apply:** โค้ดอยู่ที่ `apps/web/app/(site)/learn/` (หน้าคลัง), `(play)/learn/play/[game]/` (5 เกม), `_lib/games.ts` (รายชื่อเกมและแสตมป์) คำถามและเฉลยเขียนจากความรู้ทั่วไป ต้องตรวจกับ ปภ. และกรมอุตุฯ ก่อนเผยแพร่ แสตมป์ผูกบัญชีแล้ว (2026-12-06, commit 8b1cce5 ยังไม่ push): ตาราง `user_stamps` (migration 0007 ลง Supabase แล้ว), `/api/stamps` GET/POST, `_lib/stamps.ts` `useStampBag()`; ไม่ล็อกอินเล่นได้แต่ไม่ได้แสตมป์ ขึ้น `SignInForStamps` แทน; ของเก่าใน localStorage `jlp-stamp-bag` ไม่ได้ย้าย; บัญชี demo มีแถว rumor จากการทดสอบ ห้องเล่นพร้อมกันแบบใส่รหัสยังไม่ได้ออกแบบ เกมเรียงปีไม่ใช้เหตุไฟไหม้และอุบัติเหตุ เพื่อให้เกียรติผู้เสียชีวิต

Related: [[design-in-claude-design-first]], [[feature-backlog]], [[site-motion]]
