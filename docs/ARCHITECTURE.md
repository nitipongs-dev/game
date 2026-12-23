# Architecture

```
Phone browser (React PWA)            Cloud host (chosen before Phase 3)
+----------------------------+       +------------------------------+
| screens, animation, sound  |       | host adapter (thin)          |
| sends intent only:         |  WSS  |   sockets, timer, storage    |
|   mark { draw, card, cell }|<----->+------------------------------+
| keeps a random player key  |       | RoomCore (pure TypeScript)   |
+----------------------------+       |   lobby > pick > draw > end  |
| Solo: RoomCore + engine    |       +------------------------------+
| run in the browser,        |       | engine: rules, score, RNG,   |
| no server                  |       |   bots                       |
+----------------------------+       +------------------------------+
```

ตอนนี้มีเฉพาะ **engine** (Phase 1) ส่วนที่เหลือเป็นแผนของ Phase 2–3

## หลักการ

- **Server ตัดสินทุกอย่าง:** มือถือส่งแค่ว่าอยากกาช่องไหน server ตรวจกติกา จับเวลา และคิดคะแนน
- **Engine ไม่รู้จักโลกภายนอก:** ไม่อ่านนาฬิกา ไม่สุ่มเอง ไม่ต่อ network ค่าสุ่มทั้งหมดมาจาก seed ที่ส่งเข้าไป เล่นซ้ำด้วย seed เดิมจึงได้เกมเดิมเสมอ
- **ไม่ผูกกับ cloud host:** Solo ใช้ใน browser และโหมดออนไลน์ใช้บน server ด้วยโค้ดชุดเดียวกัน การเลือก host ทีหลังจึงเปลี่ยนแค่ adapter

## Engine

| ไฟล์ใน `src/engine/` | หน้าที่ |
|---|---|
| `config.ts` | ตัวเลขทั้งหมดของเกมและเวลา |
| `rng.ts`, `sha256.ts` | สุ่มจาก seed และทำ hash สำหรับตรวจย้อน |
| `cards.ts` | สร้างการ์ดและถุงเลข |
| `rules.ts` | ลำดับเกม ตรวจและทำตามคำสั่งของผู้เล่น |
| `scoring.ts`, `awards.ts` | คะแนน อันดับ การตัดสินเมื่อเสมอ และรางวัล |
| `view.ts` | ข้อมูลที่ผู้เล่นแต่ละคนเห็นได้ |
| `bots/` | bot 3 ระดับ และการเล่นแทนเมื่อหมดเวลา |

ลำดับการเรียก:

```
createGame > holdCard (ทุกที่นั่ง) > startRound
  > nextDraw > markCell หรือ passDraw (ทุกที่นั่ง) > nextDraw ... ครบ 16 เลข
  > endRound > startRound ... ครบ 3 รอบ > standings, awardsFor
```

คำสั่งจากผู้เล่นคืนค่าเป็นผลสำเร็จหรือเหตุผลที่ปฏิเสธ เพราะมือถือส่งอะไรมาก็ได้ ส่วนขั้นตอนของห้องที่เรียกผิดจังหวะจะ throw ทันที เพราะแปลว่าโค้ดของเรามี bug

## ความลับและความยุติธรรม

- เลขที่ยังไม่ออกและ seed อยู่ใน `state.secret` ที่เดียว `view.ts` สร้างข้อมูลให้ผู้เล่นและ bot ทีละช่องโดยไม่แตะส่วนนี้ และ `tests/engine/secrecy.test.ts` ตรวจเรื่องนี้ทุก commit
- เลขของแต่ละรอบ การ์ดแต่ละใบ และลำดับชนิดการ์ด ใช้ชุดสุ่มแยกกัน การ์ดที่เห็นจึงไม่บอกอะไรเกี่ยวกับเลขที่เหลือในถุง
- ตอนเริ่มเกม server ส่ง SHA-256 ของ seed ให้ทุกคน และเปิด seed ตอนจบ ใครก็ตรวจย้อนได้ว่าไม่มีการสลับเลขกลางเกม
- seed ของเกมออนไลน์ต้องมาจากตัวสุ่มระดับ cryptographic ยาวอย่างน้อย 128 bit

## ห้องออนไลน์ (Phase 3)

- **Sync:** ข้อความจาก server มีเลขลำดับ `seq` ถ้าขาดช่วงให้ขอ snapshot เต็ม คำสั่งจากมือถือมี `drawNo` กับ `actionId` ส่งซ้ำแล้วไม่กาซ้ำ
- **หลุดแล้วกลับมา:** กุญแจสุ่มที่เก็บในเครื่องพากลับที่นั่งเดิม Bot ระดับ Normal เล่นแทนเมื่อหลุดเกิน 10 วินาที และคืนให้ผู้เล่นในเลขถัดไป ถ้าเจ้าของห้องหลุด สิทธิ์ย้ายให้คนถัดไป
- **ห้อง:** รหัสเป็นตัวเลข 6 หลัก Rematch ใช้ห้องเดิม ห้องที่ไม่มีคนใช้ 30 นาทีถูกลบพร้อมข้อมูลทั้งหมด
- **Security และ privacy:** ไม่มี login ไม่มีช่องแชตข้อความ เก็บแค่ชื่อเล่นชั่วคราว จำกัดความถี่คำสั่ง ขนาดข้อความ 1 KB และจำนวนครั้งที่ลองรหัสห้อง

## Technology Stack

**ฝั่งมือถือ: React + Vite + TypeScript**

| ตัวเลือก | ข้อดี | ข้อเสีย | ค่าใช้จ่าย | ความยาก |
|---|---|---|---|---|
| **React + Vite (PWA)** | เปิดจากลิงก์ได้ทันที จัดข้อความไทยง่าย ใช้ engine ร่วมกับ server | iPhone สั่นไม่ได้ | ฟรี | ต่ำถึงกลาง |
| Phaser (canvas) | ทำ effect หนัก ๆ ง่าย | layout ข้อความไทยและ accessibility ต้องทำเอง | ฟรี | กลาง |
| Flutter / React Native | สั่นได้ ขึ้น store ได้ | ต้องติดตั้งก่อนเล่นและรอ store ตรวจ | ค่าสมาชิก store | สูง |

**ฝั่ง server: แนะนำ Cloudflare ตัดสินใจจริงก่อน Phase 3**

| ตัวเลือก | ข้อดี | ข้อเสีย | ค่าใช้จ่าย | ความยาก |
|---|---|---|---|---|
| **Cloudflare Durable Objects** | 1 ห้อง = 1 object ที่จำสถานะและจับเวลาเอง ไม่ต้องมีฐานข้อมูลแยก | adapter ใช้ได้กับ Cloudflare เท่านั้น | [ฟรี](https://developers.cloudflare.com/durable-objects/platform/pricing)อย่างน้อยราว 110 เกม/วัน (1) แล้วเริ่ม 5 USD/เดือน | กลาง |
| Vercel Functions + Redis | อยู่ที่เดียวกับหน้าเว็บได้ | [Hobby ตัดการเชื่อมต่อทุก 5 นาที](https://vercel.com/docs/functions/websockets) และต้องเพิ่ม Redis | ฟรีในโควตา | สูง |
| Node + Colyseus | มีระบบห้องและ reconnect สำเร็จรูป | ต้องดูแล server ที่เปิดตลอดเอง | [ราว 6–10 USD](https://findstack.com/resources/railway-vs-render-vs-fly-io) หรือ [Colyseus Cloud เริ่ม 15 USD](https://colyseus.io/pricing) ต่อเดือน | กลาง |
| Supabase Realtime | มีฐานข้อมูลและ login ในตัว | ไม่มี process ประจำห้องสำหรับจับเวลาและตัดสิน | [ฟรี 200 การเชื่อมต่อ แล้วเริ่ม 25 USD/เดือน](https://supabase.com/docs/guides/realtime/pricing) | สูง |

(1) คำนวณแบบแย่สุด คือเกมละ 15 นาทีและ server ไม่ได้พักเลย ราคาทั้งหมดต้องตรวจอีกครั้งก่อนตัดสินใจ
