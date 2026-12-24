import type { Text } from './th.ts';

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

export const en: Text = {
  bots: ['Whoosh', 'Vroom', 'Rocket', 'Turbo', 'Zoom', 'Gale', 'Drift'],
  levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  you: 'You',
  and: ' and ',
  close: 'Close',
  back: 'Back',
  next: 'Next',

  home: {
    tagline: ['Same number, same moment.', 'The best combos win.'],
    play: 'Play vs bots',
    friends: 'Play with friends',
    soon: 'Coming soon',
    howTo: 'How to play',
    free: 'Free to play. No money, prizes or ads.',
    version: (version) => `Test version ${version}`,
  },

  sound: {
    title: 'Play with sound?',
    why: 'You will hear race cars, even in silent mode. Music from other apps may stop.',
    on: 'Play with sound',
    off: 'Play in silence',
    check: 'With sound, a car takes off right away. If you hear nothing, turn up the volume. The speaker button changes it any time.',
  },

  table: {
    title: 'Who is at the table?',
    add: 'Add a bot',
    remove: (name) => `Remove ${name}`,
    level: (name) => `Skill of ${name}`,
    length: 'One game takes about 8 minutes',
    start: 'Start',
  },

  pick: {
    title: 'Keep one for later',
    why: 'The other three are in play now. This one comes in when you fill your first card.',
    chain: 'More Wilds',
    treasure: 'More Gems',
    choose: 'Tap the card to keep',
    confirm: 'Keep this one and start',
  },

  play: {
    round: (round, rounds) => `Round ${round}/${rounds}`,
    draw: (draw, draws) => `Number ${draw}/${draws}`,
    points: 'points',
    rank: (rank) => `Rank ${rank}`,
    timeLeft: (seconds) => `${plural(seconds, 'second', 'seconds')} left`,
    bag: 'Left in bag',
    bagItem: (number, left) => `Number ${number}: ${left} left`,
    nextCard: 'Next card',
    dealt: 'A random one',
    tokens: (count) => `You have ${count} ±1`,
    pass: 'Pass',
    menu: 'Pause',
    scores: 'See the scoreboard',
    card: (n) => `Card ${n}`,
    marked: 'marked',
    canMark: 'can be marked',
    canShift: 'can be marked with ±1',
  },

  feel: {
    sound: 'Sound',
    vibration: 'Vibration',
    on: 'on',
    off: 'off',
    mute: 'Turn the sound off',
    unmute: 'Turn the sound on',
    unheard: 'No sound? Turn up the volume, turn off silent mode, and check for connected earphones.',
  },

  hint: {
    countdown: 'Your cards. The first number is coming.',
    exact: (number) => `Tap one ${number}`,
    shift: (number) => `No ${number}. Use a ±1 on a dashed cell, or pass.`,
    wild: (count) => (count > 1 ? `Wild ×${count}! Mark any cells` : 'Wild! Mark any one cell'),
    marked: 'Marked',
    gained: (points) => `+${points} from this number`,
    pass: 'Passed. You keep your ±1.',
    free: 'Nothing to mark. Have a free ±1!',
    full: 'Nothing to mark, and your ±1 are full.',
    timeUp: 'Time is up. The game played for you.',
  },

  menu: {
    title: 'Paused',
    resume: 'Keep playing',
    leave: 'Leave the game',
    sure: 'Tap again to leave',
  },

  scores: {
    title: 'Scoreboard',
    round: (round) => `End of round ${round}`,
    player: 'Player',
    inRound: (round) => `R${round}`,
    fullCards: 'Cards',
    bonus: 'Bonus',
    total: 'Total',
    up: (places) => `Up ${plural(places, 'place', 'places')}`,
    down: (places) => `Down ${plural(places, 'place', 'places')}`,
    ready: 'Next round',
    auto: (seconds) => `Starts by itself in ${seconds}s`,
    tap: 'Tap a name to see each round',
  },

  final: {
    youWin: 'You win!',
    wins: (name, many) => `${name} ${many ? 'win' : 'wins'}!`,
    comboMaster: (lines) => `${plural(lines, 'line', 'lines')}, one number`,
    bingoMaster: (lines) => `${plural(lines, 'line', 'lines')} closed`,
    comebackKing: (places) => `Up ${plural(places, 'place', 'places')}`,
    nobody: 'Nobody this time',
    rematch: 'Play again',
    home: 'Home',
    feedback: 'Give feedback',
  },

  feedback: {
    title: 'Two quick questions',
    more: 'Would you play another game?',
    wantsMore: { yes: 'Yes', maybe: 'Maybe', no: 'No' },
    when: 'When did the rules make sense?',
    understood: { tutorial: 'Tutorial', round: 'Round 1', never: 'Still lost' },
    privacy: 'This is what you send. No names, no personal data.',
    copy: 'Copy',
    copied: 'Copied. Paste it to the person who invited you.',
    manual: 'Copying was blocked. Press and hold the text to copy it.',
    share: 'Share',
  },

  report: {
    game: (version, game) => `${version} game ${game}`,
    table: (bots) => `Table: 1 person with bots ${bots}`,
    result: (rank, seats, total, cards, combo) =>
      `Result: rank ${rank}/${seats}, ${total} points, ${cards} full cards, combo ×${combo}`,
    length: (game) => `Time: game ${game}`,
    tutorial: (time, skipped) => (skipped ? `tutorial skipped at ${time}` : `tutorial ${time}`),
    firstMark: (time) => `link to first mark ${time}`,
    thinking: (median, slow, timeUps, passes) =>
      `Per number: usually ${median}s, slowest 10% over ${slow}s, ${timeUps} time-outs, ${passes} passes`,
    answers: (more, when) => `Another game: ${more} / Rules made sense: ${when}`,
    device: (size, phone) => `Screen: ${size} ${phone}`,
    feel: (sound, played, vibration) =>
      `Sound: ${sound ? 'on' : 'off'} (${played} played), vibration: ${vibration ? 'on' : 'off'}`,
  },

  tutorial: {
    title: 'Tutorial',
    skip: 'Skip',
    steps: {
      mark: {
        title: 'A 7 comes out!',
        text: 'Tap the 7 on your card',
        done: 'That is it. Everyone gets the same number at the same moment and marks one cell.',
      },
      line: {
        title: 'Three marks = BINGO!',
        text: 'Tap the 4 to close the line. Rows and columns both count.',
        done: 'A line is worth 10, plus the bonus at its end. This one is a Gem: +30',
      },
      combo: {
        title: 'Keep going = RUSH!',
        text: 'Your card is nearly full. Tap the 3 to close the line with the Wild.',
        wild: 'You got a Wild! Mark any cell, right now',
        done: '10 for the first line, then 20 and 30, and 50 for the full card. 110 points from one number!',
      },
      shift: {
        title: 'A 5, but you have no 5',
        text: 'Use the ±1 you just won. Tap the 4 or the 6 instead',
        done: 'You can hold three ±1. If you would rather keep them, press Pass.',
      },
      ready: {
        title: 'You are ready!',
        points: ['3 rounds of 16 numbers', '12 seconds to think about each number', 'The most points win. You never lose any.'],
        done: 'Let us play',
      },
    },
  },

  help: {
    title: 'How to play',
    basics: [
      ['1 cell', 'Tap one cell that matches the number'],
      ['BINGO!', 'A full row or column: 10 points and its bonus'],
      ['RUSH!', 'More lines with one number: 20, 30, 40, …'],
      ['YO!', 'A full card: +50, and a new card comes in'],
    ],
    wild: 'Mark any cell, right away',
    shift: 'Mark one higher or one lower. Keep up to 3',
    gem: '+30 points',
    more: [
      'Nothing to mark? You get a free ±1',
      'Out of time? The game plays for you',
      '3 rounds of 16 numbers, most points win',
    ],
    tutorial: 'Play the tutorial',
  },

  rotate: 'Turn your phone upright to play',
};
