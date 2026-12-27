import type { Words } from '../words';

export const en: Words = {
  quarter: {
    name: 'Harbor',
    rule: 'Water conducts: when something pops in a pool, the power jumps to the next particle in the same pool, no matter how far.',
    houses: ['Fish Stand', 'Boathouse', 'Net Store', 'Harbor Pub', 'Customs House', 'Shipyard', 'Cold Store', 'Fish Market', 'Shipping Office', 'Dry Dock', 'Container Crane', 'Lighthouse'],
    wishes: ['Hit 20 particles across water', 'Hit both pools in one chain', 'Build a chain of 25', 'Empty a whole pool', 'Pop 6 pairs of Twins'],
  },
  kinds: {
    aal: { name: 'Electric Eel', hint: 'zaps the next particle, and the next, and the next' },
    zwil: { name: 'Twin', hint: 'comes as a pair on a wire. Pop one and the other pops too' },
  },
  combos: {
    flut: { name: 'Tidal Wave', text: 'Chunk next to Electric Eel: a wave rolls across the whole field for the finale.' },
    echo: { name: 'Echo', text: 'Chunk next to Twin: the biggest explosions come back for the finale, even bigger.' },
  },
  skills: {
    aal: { name: 'Electric Eel', text: 'Electric Eels now swim along in every district.' },
    aal_n: { name: 'Long Jumps', text: 'Power jumps on from the Electric Eel more often.' },
    salz: { name: 'Salt Water', text: 'Every pool conducts more often per chain.' },
    feld2: { name: 'Harbor Basin', text: 'More particles, more room.' },
    idle1: { name: 'Tidal Plant', text: 'Finished districts deliver more idle power.' },
    b_w: { name: 'Chunk Power', text: 'Chunks make more power.' },
    zwil: { name: 'Twin', text: 'New in the field.' },
    flut: { name: 'Spring Tide', text: 'The Tidal Wave gets wider.' },
    echo: { name: 'Long Echo', text: 'More explosions come back, and even bigger.' },
    zwil_w: { name: 'Double Pay', text: 'Twins make more power.' },
    atem1: { name: 'Long Breath', text: 'The longer the chain, the better: late links make more power.' },
  },
  labels: {
    waterHits: 'Each pool conducts',
    eelJumps: 'Jumps per Electric Eel',
    value_aal: 'An Electric Eel counts as',
    value_zwil: 'A Twin counts as',
    floodHeight: 'Tidal Wave width',
    echoCount: 'Explosions in the Echo',
    echoSize: 'Echo size',
    breath: 'Extra power from link 20',
  },
};
