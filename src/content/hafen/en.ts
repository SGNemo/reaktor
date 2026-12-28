import type { Words } from '../words';

export const en: Words = {
  quarter: {
    name: 'Harbor',
    rule: 'Water conducts. When something pops in a pool, the power jumps to the next particle in it, no matter how far.',
    houses: ['Fish Stand', 'Boathouse', 'Net Store', 'Harbor Pub', 'Customs House', 'Shipyard', 'Cold Store', 'Fish Market', 'Shipping Office', 'Dry Dock', 'Container Crane', 'Lighthouse'],
    wishes: ['Hit 20 particles across water', 'Hit both pools in one chain', 'Build a chain of 25', 'Empty a whole pool', 'Pop 6 pairs of Twins'],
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
    aal: { name: 'Electric Eel', text: 'Now shows up in every district.' },
    aal_n: { name: 'Long Jumps' },
    salz: { name: 'Salt Water' },
    feld2: { name: 'Harbor Basin' },
    idle1: { name: 'Tidal Plant' },
    b_w: { name: 'Full Load' },
    zwil: { name: 'Twin', text: 'Now shows up in every district.' },
    flut: { name: 'Spring Tide' },
    echo: { name: 'Long Echo' },
    zwil_w: { name: 'Double Pay' },
    atem1: { name: 'Long Breath' },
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
