# Roadmap

| Phase | สิ่งที่ได้ | สถานะ |
|---|---|---|
| 1. Game Design & Rule Validation | กติกา คะแนน bot และตัวจำลอง | เสร็จ |
| 2. Playable Prototype with AI Bots | เล่น Solo บนมือถือได้ครบเกม | สร้างเสร็จ รอผล [playtest](PLAYTEST.md) |
| 3. Online Multiplayer 2–8 Players | สร้างห้องและเล่นออนไลน์ | ยังไม่เริ่ม |
| 4. Scoreboard, Animation & Sound Effects | ภาพ เสียง รางวัล และตารางคะแนนเต็ม | ยังไม่เริ่ม |
| 5. Game Balancing, Testing & Deployment | เปิดใช้งานจริง | ยังไม่เริ่ม |

จบแต่ละ Phase แล้วหยุดรายงานผลทดสอบ และเริ่ม Phase ถัดไปเมื่อเจ้าของโครงการอนุมัติ Effort คือเวลาทำงานของ Claude Code โดยประมาณ ไม่รวมเวลารีวิวและ playtest

## Phase 1: Game Design & Rule Validation (20–30 นาที)
- **Scope:** engine กติกาและคะแนน bot 3 ระดับ และตัวจำลอง ยังไม่มีหน้าจอ
- **Deliverables:** `src/engine/`, `tools/sim.ts`, ชุดทดสอบ และเอกสารใน `docs/`
- **Dependencies:** อนุมัติแผน
- **Acceptance:** ทดสอบกติกาผ่านทุกข้อ ผลจำลอง 2/4/8 คนต่างจากแผนไม่เกิน 5% และมี test ยืนยันว่า bot ไม่ใช้เลขที่ยังไม่ออก

## Phase 2: Playable Prototype with AI Bots (30–40 นาที)
- **Scope:** เล่น Solo ครบเกมบนมือถือ ทุกหน้าจอแบบเรียบ ภาษาไทยและอังกฤษ tutorial ไม่เกิน 90 วินาที
- **Deliverables:** `src/web/`, `src/room/core.ts`, ลิงก์สาธารณะ และปุ่มคัดลอกสถิติเกมที่ไม่มีชื่อผู้เล่นสำหรับส่งผล playtest
- **Dependencies:** Phase 1 ผ่าน ยืนยันชื่อเกม และผู้ทดสอบอย่างน้อย 5 คนที่ไม่เคยเห็นเกม
- **Acceptance:** คนใหม่อย่างน้อย 4 ใน 5 คนเล่นเองได้ภายใน 2 นาทีและอยากเล่นต่ออีกเกม ไม่ต้องเลื่อนจอที่ 360×560 ถึง 430×932 และ Solo จบราว 8 นาที
- **Decision Gate:** ปรับกติกาตามผล playtest แล้วเลือก cloud host จากราคาและข้อจำกัดล่าสุด

## Phase 3: Online Multiplayer 2–8 Players (35–45 นาที)
- **Scope:** Create/Join ด้วยรหัส ลิงก์ และ QR, Lobby ออนไลน์, คนเล่นร่วมกับ bot, reconnect, bot เล่นแทน, Rematch
- **Deliverables:** `src/protocol/`, adapter ของ host ที่เลือกใน `src/room/adapters/`, ลิงก์ทดสอบออนไลน์ และชุดทดสอบ 8 เครื่องพร้อมกัน
- **Dependencies:** Phase 2 ผ่าน และเลือก cloud host แล้ว
- **Acceptance:** 8 เครื่องเล่นจบเกมโดยคะแนนตรงกันทุกเครื่อง หลุดแล้วกลับเข้าที่เดิมภายใน 3 วินาทีหลังเน็ตมา คำสั่งผิดกติกาถูกปฏิเสธ และข้อมูลที่ส่งออกไม่มีเลขที่ยังไม่ออก

## Phase 4: Scoreboard, Animation & Sound Effects (25–30 นาที)
- **Scope:** ตารางคะแนนเต็ม รางวัล 4 แบบ ภาพ เสียง และการสั่นครบ 4 เหตุการณ์
- **Deliverables:** งานภาพและเสียงที่สร้างเองทั้งหมด (SVG, CSS, WebAudio)
- **Dependencies:** Phase 3 ผ่าน
- **Acceptance:** คะแนนบนตารางตรงกับ engine ทุกเกมทดสอบ ปิดเสียงแล้วเงียบจริงและจำค่าไว้ และ animation ไม่ทำให้เกมช้ากว่าเวลาที่ตั้งไว้

## Phase 5: Game Balancing, Testing & Deployment (30–40 นาที)
- **Scope:** ปรับค่าจากเกมจริง ทดสอบโหลด ทดสอบบน iPhone และ Android จริง เปิดใช้งานจริง
- **Deliverables:** เวอร์ชัน production, `docs/RUNBOOK.md` (deploy, rollback, ดูโควตา) และรายงานความสมดุล
- **Dependencies:** Phase 4 ผ่าน และเกมจริงอย่างน้อย 5 เกม
- **Acceptance:** เกม 4 คนขึ้นไปเฉลี่ย 10–15 นาที หมดเวลากาไม่เกิน 5% ของเลขที่ออก 50 ห้องพร้อมกันไม่ค้างใน load test และคำสั่งจากมือถือในไทยตอบกลับไม่เกิน 300 ms ที่ p95

## ค่าใช้จ่ายในการเปิดใช้งาน

| รายการ | ค่าใช้จ่าย |
|---|---|
| Host ระดับครอบครัวและเพื่อน | ฟรี |
| Host เมื่อเกินโควตาฟรีของ Cloudflare | เริ่ม 5 USD/เดือน รองรับราว 3,400 เกม/เดือน |
| โดเมนของตัวเอง (ไม่จำเป็น) | .com ราว 12 USD/ปี |
