# ฐานข้อมูล (PostgreSQL + PostGIS)

ตอนนี้ใช้ PostgreSQL ในเครื่องผ่าน Docker ย้ายขึ้นฐานข้อมูลบนเซิร์ฟเวอร์ (Supabase หรือ Postgres ใดก็ได้) ทีหลังได้ด้วย migration ชุดเดียวกัน

## เตรียมเครื่องครั้งแรก (Arch Linux)

ต้องใช้ sudo

```bash
sudo pacman -S docker docker-compose
sudo systemctl enable --now docker.service
sudo usermod -aG docker $USER   # แล้ว log out / log in ใหม่ เพื่อใช้ docker โดยไม่ต้อง sudo
```

ถ้า `docker.service` เปิดไม่ขึ้นพร้อม error `Extension addrtype ... missing kernel module?` แปลว่า pacman อัปเดต kernel ไปแล้วแต่เครื่องยังรัน kernel เก่า ให้รีบูตหนึ่งครั้ง

ถ้ายังไม่ได้ log in ใหม่หลัง `usermod` ใช้ `newgrp docker` เปิด shell ที่มีสิทธิ์กลุ่ม docker ไปก่อนได้

image `postgis/postgis:17-3.5` ใหญ่ราว 890 MB (ดาวน์โหลดครั้งเดียว) และสร้าง extension ของ PostGIS ที่ไม่ได้ใช้มาด้วย เช่น schema `tiger` (ข้อมูลที่อยู่ของสหรัฐฯ ว่างเปล่า) และ `topology` ไม่กระทบอะไร

## เปิดฐานข้อมูลและสร้างตาราง

```bash
cp .env.example .env.local   # ถ้ายังไม่มี .env.local (ถ้ามีแล้ว ให้เพิ่มแค่บรรทัด DATABASE_URL)
pnpm db:up        # เปิด Postgres 17 + PostGIS ที่พอร์ต 5433 (ครั้งแรกจะดาวน์โหลด image postgis/postgis:17-3.5)
pnpm db:migrate   # สร้าง/อัปเดตตาราง
pnpm db:seed      # ใส่หรืออัปเดตเหตุการณ์ภัยจริงจาก events.ts และข่าวโครงการ (เพิ่มเฉพาะ slug ที่ยังไม่มี)
```

- `pnpm db:seed:demo` สร้างบัญชีทดลอง `demo` (หรือ `demo@jamlongpai.test`) รหัสผ่านอยู่ใน `.env.local` บรรทัด `DEMO_PASSWORD` ถ้ายังไม่มีจะสุ่มให้และเขียนเพิ่มลงไฟล์ รันซ้ำจะรีเซ็ตรหัสของบัญชีให้ตรงกับไฟล์ (ใช้กับฐานข้อมูลในเครื่องเท่านั้น)
- `pnpm db:role <ชื่อผู้ใช้หรืออีเมล> moderator` ให้สิทธิ์ตรวจรายงานจุดเสี่ยง (บทบาท: user, moderator, editor, admin, agency) หรือเปลี่ยนที่ `/admin/users`
- `pnpm db:studio` เปิดหน้าดูข้อมูลในเบราว์เซอร์ (Drizzle Studio)
- `pnpm db:down` ปิดฐานข้อมูล ข้อมูลยังอยู่ใน volume `jamlongpai_jlp-pgdata`
- ลบข้อมูลทั้งหมดแล้วเริ่มใหม่: `docker compose down -v`

## แก้ตาราง

1. แก้ `packages/db/src/schema.ts`
2. `pnpm db:generate` เขียนไฟล์ migration ใหม่ใน `packages/db/migrations/`
3. ตรวจไฟล์ SQL ที่ได้ แล้ว `pnpm db:migrate`

ข้อควรระวัง: drizzle-kit ไม่ใส่ SRID ให้คอลัมน์ `geometry` ต้องแก้ใน SQL ให้เป็น `geometry(point, 4326)` เอง (ดู `0001_init.sql`)

## ตารางตอนนี้

| ตาราง             | ใช้ทำอะไร                                                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `users`           | บัญชีผู้ใช้: username, email (ไม่ซ้ำแบบไม่สนตัวพิมพ์), รหัสผ่านแบบ hash, บทบาท (user / moderator / editor / admin / agency), เวลาที่ยอมรับนโยบาย |
| `sessions`        | การเข้าสู่ระบบแต่ละเครื่อง เก็บ SHA-256 ของ token ไม่เก็บ IP                                                                     |
| `auth_identities` | ผูกบัญชีกับ Google / ThaiID ในอนาคต                                                                                         |
| `hazard_events`   | เหตุการณ์ภัยจริงของ `/history` พร้อมแหล่งที่มา ตัวเลข และรูป (`details`) แก้ที่ `packages/db/src/events.ts` แล้วรัน `pnpm db:seed` |
| `news`            | ข่าวสาร: draft / published / hidden                                                                                      |
| `risk_reports`    | จุดเสี่ยงที่สมาชิกแจ้ง (N1): ประเภท รายละเอียด ความลึก เวลาที่พบ พิกัด WGS84 ชื่อไฟล์รูป สถานะ ข้อความจากผู้ตรวจ จำนวนคนยืนยัน |
| `report_confirms` | "ฉันก็เจอ" หนึ่งครั้งต่อคนต่อรายงาน                                                                                      |
| `report_reviews`  | การตัดสินของผู้ตรวจแต่ละครั้ง + เช็กลิสต์ที่ติ๊ก (ใช้กับกฎผู้ตรวจ 2 คน)                                                             |
| `agencies`        | หน่วยงานที่รับเรื่อง แก้ที่ `/admin/forward?tab=agencies` เลิกใช้ได้ ไม่ลบ |
| `report_forwards` | ส่งต่อรายงานไหนให้หน่วยงานไหน ทางไหน เมื่อไร เลขรับเรื่อง |
| `audit_log`       | บันทึกการทำงานในหน้า admin เพิ่มได้อย่างเดียว ไม่แก้ไม่ลบ                                                                        |

ร่างตารางเก่าใน `supabase/migrations/0001_init.sql` (areas, risk_layers ฯลฯ) ยังไม่ได้ย้ายมา จะย้ายเมื่อทำหน้าที่ต้องใช้ (P4, P10)
