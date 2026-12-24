import type { BotLevel } from '../../engine/index.ts';
import type { Understood, WantsMore } from '../playtest.ts';

const levels: Record<BotLevel, string> = { easy: 'ง่าย', normal: 'ปกติ', hard: 'ยาก' };
const wantsMore: Record<WantsMore, string> = { yes: 'อยาก', maybe: 'เฉย ๆ', no: 'ไม่' };
const understood: Record<Understood, string> = { tutorial: 'จบบทสอน', round: 'เล่นรอบแรก', never: 'ยังงงอยู่' };

export const th = {
  bots: ['ฟิ้ว', 'ซิ่ง', 'จรวด', 'เทอร์โบ', 'ปรู๊ด', 'ลมกรด', 'ดริฟต์'],
  levels,
  you: 'คุณ',
  and: ' และ ',
  close: 'ปิด',
  back: 'กลับ',
  next: 'ต่อไป',

  home: {
    tagline: ['เลขเดียวกัน เวลาเดียวกัน', 'ใครต่อ Combo เก่งกว่าชนะ'],
    play: 'เล่นกับบอท',
    friends: 'เล่นกับเพื่อน',
    soon: 'เร็ว ๆ นี้',
    howTo: 'วิธีเล่น',
    free: 'เล่นฟรี ไม่มีเงิน ของรางวัล หรือโฆษณา',
    version: (version: string) => `รุ่นทดสอบ ${version}`,
  },

  sound: {
    title: 'เปิดเสียงไหม?',
    why: 'มีเสียงรถแข่งทั้งเกม ดังแม้เครื่องอยู่ในโหมดเงียบ และเพลงจากแอปอื่นอาจหยุด',
    on: 'เล่นแบบมีเสียง',
    off: 'เล่นแบบเงียบ',
    check: 'เลือกมีเสียงแล้วจะได้ยินรถออกตัวทันที ถ้าไม่ได้ยิน ให้เพิ่มเสียงเครื่อง เปลี่ยนใจได้ที่ปุ่มลำโพง',
  },

  table: {
    title: 'โต๊ะนี้มีใครบ้าง',
    add: 'เพิ่มบอท',
    remove: (name: string) => `เอา${name}ออก`,
    level: (name: string) => `ฝีมือของ${name}`,
    length: 'หนึ่งเกมใช้เวลาประมาณ 8 นาที',
    start: 'เริ่มเกม',
  },

  pick: {
    title: 'เก็บ 1 ใบไว้เป็นใบถัดไป',
    why: 'อีก 3 ใบเริ่มเล่นทันที ใบที่เก็บจะเข้ามาแทนใบแรกที่กาครบ',
    chain: 'Wild เยอะ ต่อ Combo',
    treasure: 'Gem เยอะ คะแนนชัวร์',
    choose: 'แตะการ์ดที่อยากเก็บ',
    confirm: 'เก็บใบนี้ แล้วเริ่มเลย',
  },

  play: {
    round: (round: number, rounds: number) => `รอบ ${round}/${rounds}`,
    draw: (draw: number, draws: number) => `เลขที่ ${draw}/${draws}`,
    points: 'คะแนน',
    rank: (rank: number) => `อันดับ ${rank}`,
    timeLeft: (seconds: number) => `เหลือ ${seconds} วินาที`,
    bag: 'เหลือในถุง',
    bagItem: (number: number, left: number) => `เลข ${number} เหลือ ${left} ลูก`,
    nextCard: 'ใบถัดไป',
    dealt: 'สุ่มให้ใหม่',
    tokens: (count: number) => `มี ±1 อยู่ ${count} อัน`,
    pass: 'ข้ามเลขนี้',
    menu: 'พักเกม',
    scores: 'ดูตารางคะแนน',
    card: (n: number) => `การ์ดใบที่ ${n}`,
    marked: 'กาแล้ว',
    canMark: 'กาได้',
    canShift: 'กาได้ ใช้ ±1',
  },

  feel: {
    sound: 'เสียง',
    vibration: 'สั่น',
    on: 'เปิด',
    off: 'ปิด',
    mute: 'ปิดเสียง',
    unmute: 'เปิดเสียง',
    unheard: 'ไม่ได้ยินเสียง? เพิ่มเสียงเครื่อง ปิดโหมดเงียบ และดูว่าต่อหูฟังค้างไว้ไหม',
  },

  hint: {
    countdown: 'นี่คือการ์ดของคุณ เลขแรกกำลังมา',
    exact: (number: number) => `แตะเลข ${number} ได้ 1 ช่อง`,
    shift: (number: number) => `ไม่มี ${number} ใช้ ±1 กาช่องเส้นประ หรือข้าม`,
    wild: (count: number) => (count > 1 ? `Wild ×${count} กาช่องไหนก็ได้` : 'Wild! กาช่องไหนก็ได้อีก 1 ช่อง'),
    marked: 'กาแล้ว',
    gained: (points: string) => `เลขนี้ได้ +${points}`,
    pass: 'ข้ามเลขนี้ เก็บ ±1 ไว้',
    free: 'ไม่มีช่องให้กา รับ ±1 ฟรี',
    full: 'ไม่มีช่องให้กา และ ±1 เต็มแล้ว',
    timeUp: 'หมดเวลา ระบบเล่นให้',
  },

  menu: {
    title: 'พักเกมอยู่',
    resume: 'เล่นต่อ',
    leave: 'ออกจากเกม',
    sure: 'แตะอีกครั้งเพื่อออก',
  },

  scores: {
    title: 'ตารางคะแนน',
    round: (round: number) => `จบรอบ ${round}`,
    player: 'ผู้เล่น',
    inRound: (round: number) => `รอบ ${round}`,
    fullCards: 'เต็มใบ',
    bonus: 'โบนัส',
    total: 'รวม',
    up: (places: number) => `ขึ้น ${places} อันดับ`,
    down: (places: number) => `ลง ${places} อันดับ`,
    ready: 'ไปรอบต่อไป',
    auto: (seconds: number) => `เริ่มเองใน ${seconds} วินาที`,
    tap: 'แตะชื่อเพื่อดูคะแนนแต่ละรอบ',
  },

  final: {
    youWin: 'คุณชนะ!',
    /** `many` when champions share the win. Thai does not need it. */
    wins: (name: string, _many: boolean) => `${name}ชนะ!`,
    comboMaster: (lines: number) => `${lines} แถวจากเลขเดียว`,
    bingoMaster: (lines: number) => `ปิดได้ ${lines} แถว`,
    comebackKing: (places: number) => `ไต่ขึ้น ${places} อันดับ`,
    nobody: 'ยังไม่มีใครได้',
    rematch: 'เล่นอีกเกม',
    home: 'หน้าแรก',
    feedback: 'ส่งผลทดสอบ',
  },

  feedback: {
    title: 'ถามสั้น ๆ 2 ข้อ',
    more: 'อยากเล่นอีกเกมไหม',
    wantsMore,
    when: 'เริ่มเข้าใจกติกาตอนไหน',
    understood,
    privacy: 'ข้อความที่จะส่ง ไม่มีชื่อหรือข้อมูลส่วนตัว',
    copy: 'คัดลอกผล',
    copied: 'คัดลอกแล้ว วางส่งให้คนที่ชวนคุณได้เลย',
    manual: 'คัดลอกอัตโนมัติไม่ได้ กดค้างที่ข้อความเพื่อคัดลอก',
    share: 'ส่งผ่านแอป',
  },

  report: {
    game: (version: string, game: number) => `${version} เกมที่ ${game}`,
    table: (bots: string) => `โต๊ะ: 1 คน กับบอท ${bots}`,
    result: (rank: number, seats: number, total: string, cards: number, combo: number) =>
      `ผล: อันดับ ${rank}/${seats} ได้ ${total} คะแนน เต็มใบ ${cards} Combo ×${combo}`,
    length: (game: string) => `เวลา: ทั้งเกม ${game}`,
    tutorial: (time: string, skipped: boolean) => (skipped ? `กดข้ามบทสอนที่ ${time}` : `บทสอน ${time}`),
    firstMark: (time: string) => `เปิดลิงก์จนกาช่องแรก ${time}`,
    thinking: (median: string, slow: string, timeUps: number, passes: number) =>
      `ต่อเลข: ปกติ ${median} วิ ช้าสุด 10% เกิน ${slow} วิ หมดเวลา ${timeUps} ข้าม ${passes}`,
    answers: (more: string, when: string) => `อยากเล่นอีก: ${more} / เข้าใจกติกา: ${when}`,
    device: (size: string, phone: string) => `จอ: ${size} ${phone}`,
    feel: (sound: boolean, played: number, vibration: boolean) =>
      `เสียง: ${sound ? 'เปิด' : 'ปิด'} (เล่นไป ${played} ครั้ง) สั่น: ${vibration ? 'เปิด' : 'ปิด'}`,
  },

  tutorial: {
    title: 'บทสอน',
    skip: 'ข้าม',
    steps: {
      mark: {
        title: 'เลข 7 ออกแล้ว!',
        text: 'แตะเลข 7 บนการ์ดของคุณ',
        done: 'ใช่เลย ทุกคนได้เลขเดียวกันพร้อมกัน และกาได้คนละ 1 ช่อง',
      },
      line: {
        title: 'ครบ 3 ช่อง = BINGO!',
        text: 'แตะเลข 4 ให้ครบแถว แนวนอนหรือแนวตั้งก็นับ',
        done: 'ปิดแถวได้ 10 คะแนน แล้วได้โบนัสท้ายแถวด้วย แถวนี้คือ Gem +30',
      },
      combo: {
        title: 'ต่อให้ยาว = RUSH!',
        text: 'การ์ดใกล้เต็มแล้ว แตะเลข 3 เพื่อปิดแถวที่มี Wild',
        wild: 'ได้ Wild! กาต่อได้ทันที ช่องไหนก็ได้',
        done: 'แถวแรกได้ 10 แถวต่อไปได้ 20, 30 และการ์ดเต็มได้อีก 50 รวม 110 คะแนนจากเลขเดียว!',
      },
      shift: {
        title: 'เลข 5 แต่ไม่มี 5',
        text: 'ใช้ ±1 ที่เพิ่งได้มา แตะ 4 หรือ 6 แทน',
        done: 'เก็บ ±1 ได้สูงสุด 3 อัน ถ้ายังไม่อยากใช้ ให้กดข้าม',
      },
      ready: {
        title: 'พร้อมแล้ว!',
        points: ['เล่น 3 รอบ รอบละ 16 เลข', 'มีเวลาคิด 12 วินาทีต่อเลข', 'คะแนนรวมสูงสุดชนะ ไม่มีการหักคะแนน'],
        done: 'ไปเล่นกัน',
      },
    },
  },

  help: {
    title: 'วิธีเล่น',
    basics: [
      ['1 ช่อง', 'แตะช่องที่ตรงกับเลขที่ออก'],
      ['BINGO!', 'ครบแถวนอนหรือตั้ง ได้ 10 คะแนนกับโบนัสของแถว'],
      ['RUSH!', 'ปิดอีกแถวจากเลขเดิม ได้ 20, 30, 40, …'],
      ['YO!', 'กาครบทั้งใบ ได้ +50 แล้วเปลี่ยนใบใหม่'],
    ],
    wild: 'กาช่องไหนก็ได้อีก 1 ช่องทันที',
    shift: 'กาเลขที่มากหรือน้อยกว่า\u00a01 เก็บได้ 3\u00a0อัน',
    gem: '+30 คะแนน',
    more: [
      'ไม่มีช่องให้กาเลย ได้ ±1 ฟรี',
      'หมดเวลา ระบบเล่นให้โดยไม่ใช้ ±1',
      '3 รอบ รอบละ 16 เลข คะแนนสูงสุดชนะ',
    ],
    tutorial: 'ดูบทสอน',
  },

  rotate: 'หมุนมือถือเป็นแนวตั้งเพื่อเล่น',
};

export type Text = typeof th;
