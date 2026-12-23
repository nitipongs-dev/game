# BINGO RUSH YO!

เกมปาร์ตี้บนมือถือสำหรับ 2–8 คน ทุกคนเห็นเลขเดียวกันพร้อมกันแต่ถือการ์ดคนละชุด ใครต่อ Combo เก่งกว่าชนะ เล่นฟรี ไม่มีเงินจริง ของรางวัล หรือโฆษณา

*A free mobile party game for 2 to 8 players. Everyone gets the same number at the same moment, on different cards. No real money, prizes or ads.*

**สถานะ:** Phase 1 จาก 5 กติกา คะแนน bot และตัวจำลองใช้งานได้แล้ว ยังไม่มีหน้าจอให้เล่น

## เอกสาร

| ไฟล์ | เนื้อหา |
|---|---|
| [docs/RULES.th.md](docs/RULES.th.md), [docs/RULES.en.md](docs/RULES.en.md) | กติกาฉบับเต็ม ไทยและอังกฤษ |
| [docs/GDD.md](docs/GDD.md) | แนวคิดเกม ระบบคะแนน หน้าจอ และขอบเขต MVP |
| [docs/BALANCE.md](docs/BALANCE.md) | ผลจำลอง 2, 4 และ 8 คน |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | โครงสร้างระบบและการเลือก Technology Stack |
| [docs/ROADMAP.md](docs/ROADMAP.md) | แผน 5 Phase และเกณฑ์ผ่านของแต่ละ Phase |

## รันบนเครื่อง

ต้องมี Node 22.18 ขึ้นไป

```
npm ci
npm run check      # ตรวจ type, test ทั้งหมด และเทียบผลจำลองกับแผน
```

รันแยกได้ด้วย `npm run typecheck`, `npm test` และ `npm run sim`
