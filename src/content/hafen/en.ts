import type { Words } from '../words';

export const en: Words = {
  quarter: {
    name: 'Harbor',
    rule: 'Water conducts. When something pops in a pool, the power jumps to the next particle in it, no matter how far.',
    houses: ['Fish Stand', 'Boathouse', 'Net Store', 'Harbor Pub', 'Customs House', 'Shipyard', 'Cold Store', 'Fish Market', 'Shipping Office', 'Dry Dock', 'Container Crane', 'Lighthouse'],
    wishes: ['Hit 20 particles across water', 'Hit both pools in one chain', 'Build a chain of 25', 'Empty a whole pool', 'Pop 6 pairs of Twins'],
    says: ['My feet are wet anyway. Bring on the power!', 'One net left, one net right, and both of them empty.', 'Every item gets declared separately. I’m counting.', 'That pool has to be empty, the ice comes tomorrow.', 'My captains are brothers. They want two of everything.'],
  },
  kinds: {
    aal: { name: 'Electric Eel', hint: 'zaps the next particle, and the next, and the next' },
    zwil: { name: 'Twin', hint: 'comes as a pair on a wire. Pop one and the other pops too' },
  },
  combos: {
    flut: { name: 'Tidal Wave', text: 'A wave rolls right across the whole field.' },
    echo: { name: 'Echo', text: 'The biggest explosions go off again, only bigger.' },
  },
  skills: {
    aal: { name: 'Electric Eel', text: 'The Electric Eel has learned every canal in town and swims along in all districts.' },
    aal_n: { name: 'Long Jumps', text: 'Power from an Electric Eel jumps one particle farther.' },
    salz: { name: 'Salt Water', text: 'Salty water conducts better, so each pool fires more often per chain.' },
    feld2: { name: 'Harbor Basin', text: 'They moved the quay wall. Plenty of room now.' },
    idle1: { name: 'Tidal Plant', text: 'Tide in, tide out, power on. Finished districts deliver more on their own.' },
    b_w: { name: 'Full Load', text: 'Chunks come with a proper filling now.' },
    zwil: { name: 'Twin', text: 'Two of a kind who do everything together. Popping included.' },
    flut: { name: 'Spring Tide', text: 'Full moon. The Tidal Wave rolls in wider.' },
    echo: { name: 'Long Echo', text: 'It bounces off the harbor walls more often, and louder.' },
    zwil_w: { name: 'Double Pay', text: 'Twins now insist on two salaries.' },
    atem1: { name: 'Long Breath', text: 'From the 20th particle in a chain, every one is worth more.' },
  },
  labels: {
    waterHits: 'Each pool conducts',
    eelJumps: 'Jumps per Electric Eel',
    value_aal: 'An Electric Eel counts as',
    value_zwil: 'A Twin counts as',
    floodHeight: 'Tidal Wave width',
    echoCount: 'Explosions in the Echo',
    echoSize: 'Echo size',
    breath: 'Extra power from particle 20',
  },
};
