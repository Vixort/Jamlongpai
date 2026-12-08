---
name: weather-page
description: หน้าสภาพอากาศวันนี้ /weather เขียนโค้ดเสร็จ 2026-12-05 commit แล้ว (f448c3a); ขาด key TMD
metadata:
  node_type: memory
  type: project
  originSessionId: 4c606fe2-1141-4b6b-bb3c-32cc0d4deb25
  modified: 2026-12-05T11:40:03.231Z
---

2026-12-05: `/weather` เขียนเสร็จ commit แล้ว (f448c3a) แผนอยู่ที่ `docs/weather-plan.md` แคนวาส https://claude.ai/artifact/Va7hHMsDxvAUnJMFux1KJT
โค้ด: `apps/web/app/_lib/weather/` (cache.ts เก็บในหน่วยความจำ เพราะข้อมูลฝนของ ThaiWater ใหญ่ราว 5 MB เกินขนาดที่ fetch cache ของ Next รับได้, sources.ts, today.ts, levels.ts) และ `app/(site)/weather/` (page, HourlyStrip, WeatherMapPanel ใช้แผนที่ OpenFreeMap positron)
ทดสอบในเบราว์เซอร์แล้ว: ThaiWater, Open-Meteo และ RainViewer ได้ข้อมูลจริง ยังไม่ได้เห็นแผนที่ขึ้นจริง เพราะหน้าต่างเบราว์เซอร์ถูกซ่อน

ที่ยังค้าง: key TMD (`TMD_UID`/`TMD_UKEY` ใน .env.local) ถ้าไม่มีจะใช้ Open-Meteo แทน และไม่มีประกาศเตือน; 2026-12-05 สมัคร TMD ไม่ได้ทั้งสองระบบ (NWP ยืนยันอีเมลไม่ผ่าน และ api/register.php ขึ้นว่า "ไม่สามารถส่งเมล์ได้") ผู้ใช้คิดว่าเว็บไม่มีคนดูแลแล้ว จึงเปลี่ยนให้อากาศตอนนี้ใช้ RSS สาธารณะ `www.tmd.go.th/api/xml/weather-report?stationnumber=48455` และใส่ลิงก์ไปหน้าประกาศเตือน (RSS warning-news หยุดตั้งแต่ เม.ย. 2568); Air4Thai แก้แล้ว: ใบรับรองกลาง YR1 และ Root YR (เซ็นข้ามโดย ISRG Root X1) อยู่ใน `apps/web/certs/air4thai-chain.pem` ใช้คู่กับ root ของ Node ผ่าน node:https (ใบ YR1 หมดอายุ 2028-09); รูปแดดจัดสำหรับการ์ดความร้อน; `PM25_BANDS` ซ้ำกับหน้า /learn/pm25

Related: [[design-in-claude-design-first]], [[no-paid-map-services]], [[current-work]], [[browser-verify-tips]]
