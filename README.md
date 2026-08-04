# 🎮 Party Hub

เกมปาร์ตี้เรียลไทม์เล่นกับเพื่อนผ่านมือถือ/คอมพิวเตอร์ — ไม่ต้องสมัครสมาชิก เข้าห้องด้วยรหัส 4 หลัก เล่นเลยทันที

**เว็บจริง:** https://phoorinsinthong.github.io/partyhub2/

---

## 🧩 มีเกมอะไรบ้าง (19 เกม)

| ประเภท | เกม |
|---|---|
| 🕵️ บอร์ดเกม & บลัฟ | สปายฟอล (Spyfall), หมาป่า (Werewolf ดิจิทัล), หมาป่า GM (ไพ่จริง), Insider, วาดรูปทายคำ, ศิลปินปลอม (Fake Artist), ใบ้คำ (Taboo) |
| 🍺 ปาร์ตี้ & วงเหล้า | วงเหล้า (Drinking), จริงหรือกล้า, บอมบ์คำ, ไม่เคย..., เลือกข้าง |
| 💰 คาสิโน & การ์ด | ป๊อกเด้ง, โป๊กเกอร์, สลาฟ, แบล็คแจ็ค |
| 🧠 ลับสมอง | ควิซ, คำนวนเร็ว, เลขเป้า |

*เกมต้องการผู้เล่นขั้นต่ำต่างกัน (ดูได้จากหน้า Lobby)*

---

## 🛠️ เทคโนโลยี

- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS + Framer Motion
- **Routing:** React Router (HashRouter), base path `./`
- **Backend:** Firebase Realtime Database (อัปเดตเรียลไทม์) + Anonymous Auth
- **PWA:** vite-plugin-pwa (ใช้ได้แบบ offline บางส่วน, install เป็นแอปได้)
- **UI:** ภาษาไทยทั้งหมด

---

## 📁 โครงสร้างโปรเจกต์

```
src/
  pages/          Home, Lobby, GameRoom (หน้า/flow หลัก)
  games/          หนึ่งโฟลเดอร์ต่อเกม (index.tsx + phases + logic + data)
  components/     UI ร่วม (AvatarPicker, Scoreboard, PersonalStats, ...)
  hooks/          useGame, usePresence, useGameUpdate, useGameTimer, ...
  contexts/       GameContext (สถานะห้อง/ผู้เล่นร่วม)
  utils/          gameRegistry, gameData, avatars, rateLimit, feedback, ...
  firebase.ts     Firebase init + authReady promise
scripts/          งาน automation (เช่น check-hook-imports)
.github/workflows CI + Deploy อัตโนมัติ
docs/adr/         บันทึกการตัดสินใจทางสถาปัตยกรรม (ADR)
```

---

## 🚀 เริ่มพัฒนาท้องถิ่น

```bash
npm install
npm run dev        # Vite dev server (เปิดได้ทันทีโดยใช้ Firebase config เริ่มต้น)
npm run build      # build production ไป dist/
npm run preview    # preview build
npm run test       # รัน vitest (unit test logic)
npm run check:smoke  # static guard: ตรวจ missing React hook imports
npm run lint       # eslint
```

### Firebase config
ค่า Firebase มี default อยู่ในโค้ดแล้ว (`src/firebase.ts`) แต่ถ้าต้องการชี้ไป database ของตัวเอง ให้ตั้งค่า pass `.env`:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_DATABASE_URL=...
VITE_FIREBASE_PROJECT_ID=...
...
```

> ⚠️ `authReady` ใน `firebase.ts` รอ `signInAnonymously` ก่อนอ่าน/เขียน (มี timeout ~10 วิ)

---

## 🤝 วิธีเล่น / สร้างห้อง

1. เปิดเว็บ ตั้งชื่อเล่น + เลือก avatar → เข้าสู่ระบบ
2. กด **สร้างห้องใหม่** →ได้รหัส 4 หลัก แชร์ให้เพื่อน (หรือสแกน QR)
3. ใน Lobby **Host เลือกเกม** แล้วกด **START MISSION**
4. ทุกคนเล่นพร้อมกันแบบเรียลไทม์ ระบบเก็บคะแนน + สถิติส่วนตัว

---

## 🔁 การเผยแพร่ (CI/CD)

- ทุก push/PR ถึง `main` → **CI** ([main.yml](.github/workflows/main.yml)) รัน: `lint` → `check:smoke` → `test` → `build`
- ทุก push ถึง `main` → **Deploy** ([deploy.yml](.github/workflows/deploy.yml)) build และอัปเดตไป **GitHub Pages** อัตโนมัติ

> Deploy อัตโนมัติจาก branch `main` ผ่าน GitHub Pages Actions

---

## 🧱 Pattern สำคัญ (สำหรับ dev)

- **Id ของเกม** ใน `src/utils/gameRegistry.tsx` ต้องตรงกับลิสต์ใน Lobby (`src/pages/lobby/GameSelector.tsx`)
- `recordWin(roomId, winnerName, gameId)` — `gameId` เป็นภาษาอังกฤษเสมอ (เช่น `'drawing'`)
- Personal stats ใช้ `useEffect` จับ `phase === 'finished'` + `personalRecordedRef` กันบันทึกซ้ำ
- `advancingRef`/`xxxRef` กัน double-tap บน action async กับ Firebase
- Room cleanup: probabilistic (33%) + age-based + host disconnect
- Rate limit: สร้างห้อง 3 ครั้ง/60 วิ, เข้าห้อง 5 ครั้ง/60 วิ
- **เพิ่มเกมใหม่:** ไม่มี logic module → สร้าง `<name>Logic.ts` + test; มี UI phases เป็นโฟลเดอร์แยก

---

## 🧪 Testing

```bash
npm run test      # vitest run
npm run check:smoke  # static guard (missing React hook imports)
```

- Unit test เน้น game logic (pure function) อยู่ในโฟลเดอร์เกม
- Add test สำหรับ logic module ใหม่ทุกรายการ — CI จะ fail ถ้า guard/test ไม่ผ่าน

---

## 📜 สถาปัตยกรรม/เอกสารเพิ่มเติม

- [CLAUDE.md](CLAUDE.md) — คู่มือ dev/โค้ดเบสสำหรับ agent
- [CONTEXT.md](CONTEXT.md) — domain language + constraints
- [GEMINI.md](GEMINI.md), [SYSTEM_PROMPT.md](SYSTEM_PROMPT.md) — context สำหรับ AI tool อื่น
- [docs/adr/](docs/adr/) — Architecture Decision Records
