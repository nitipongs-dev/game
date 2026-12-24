# BINGO RUSH YO!

เกมปาร์ตี้บนมือถือสำหรับ 2–8 คน ทุกคนเห็นเลขเดียวกันพร้อมกันแต่ถือการ์ดคนละชุด ใครต่อ Combo เก่งกว่าชนะ เล่นฟรี ไม่มีเงินจริง ของรางวัล หรือโฆษณา

*A free mobile party game for 2 to 8 players. Everyone gets the same number at the same moment, on different cards. No real money, prizes or ads.*

**ลองเล่น:** https://bingo-rush-yo.vercel.app

**สถานะ:** เล่นกับ bot บนมือถือได้ครบเกม พร้อมเสียงรถแข่ง การสั่น และภาพฉลอง (Phase 2 และ 4 จาก 5) กำลังให้คนจริงลองเล่น ลองเสียงและการสั่นบน Android แล้ว รอลองบน iPhone โหมดออนไลน์ (Phase 3) พักไว้ก่อน

## เอกสาร

| ไฟล์ | เนื้อหา |
|---|---|
| [docs/RULES.th.md](docs/RULES.th.md), [docs/RULES.en.md](docs/RULES.en.md) | กติกาฉบับเต็ม ไทยและอังกฤษ |
| [docs/GDD.md](docs/GDD.md) | แนวคิดเกม ระบบคะแนน หน้าจอ และขอบเขต MVP |
| [docs/BALANCE.md](docs/BALANCE.md) | ผลจำลอง 2, 4 และ 8 คน |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | โครงสร้างระบบและการเลือก Technology Stack |
| [docs/PLAYTEST.md](docs/PLAYTEST.md) | วิธีให้คนจริงลองเล่น และวิธีอ่านผล |
| [docs/ROADMAP.md](docs/ROADMAP.md) | แผน 5 Phase และเกณฑ์ผ่านของแต่ละ Phase |

## รันบนเครื่อง

ต้องมี Node 22.18 ขึ้นไป

```
npm ci
npm run dev        # เปิดเกมใน browser
npm run check      # ตรวจ type, test ทั้งหมด เทียบผลจำลองกับแผน และเล่นเกมจริงใน Chromium
```

รันแยกได้ด้วย `npm run typecheck`, `npm test`, `npm run sim` และ `npm run e2e` (ครั้งแรกต้องติดตั้ง browser ด้วย `npx playwright install chromium`) ส่วน `npm run sounds` บันทึกทุกเสียงของเกมเป็นไฟล์ WAV ไว้ฟัง
