import type { Words } from '../words';

export const en: Words = {
  quarter: {
    name: 'Station',
    rule: 'Mind the trams: when something pops on the tracks, two trams set off from there and take everything on the line with them. Each track runs once per chain.',
    houses: ['Signal Box', 'Flower Shop', 'Waiting Room', 'Snack Bar', 'Bike Shop', 'Engine Shed', 'Post Office', 'Freight Hall', 'Station Hotel', 'Bus Terminal', 'Turntable', 'Grand Station'],
    gifts: { 12: 'After every chain, one extra particle joins the field, up to five over the limit' },
    wishes: ['Catch 50 particles with the tram', 'Use both tracks in one chain', 'Hit 3 particles with one Arrow', 'Build a chain of 45', 'Catch 5 particles in a single ride'],
  },
  kinds: {
    pfeil: { name: 'Arrow', hint: 'flies away from whatever hits it and takes everything in its path' },
  },
  combos: {
    wind: { name: 'Compass Rose', text: 'Arrow next to Shard: eight beams shoot out in all directions for the finale.' },
    walze: { name: 'Steamroller', text: 'Arrow next to Chunk: a roller follows the Arrow’s path right to the edge for the finale.' },
  },
  skills: {
    regen: { name: 'Spark Shower', text: 'A lot more sparks, and everything makes a little more power.' },
    knall: { name: 'Big Boom', text: 'Half the sparks, but huge ones.' },
    funke7: { name: 'Seventh Spark', text: 'One more spark per run.' },
    bahn: { name: 'Longer Line', text: 'The trams go farther.' },
    feld3: { name: 'Rail Yard', text: 'More particles, more room.' },
    takt: { name: 'Rush Hour', text: 'Each track runs twice per chain.' },
    pfeil: { name: 'Arrow', text: 'Arrows now fly along in every district.' },
    pfeil_n: { name: 'Long Flight', text: 'Arrows fly farther.' },
    mix5: { name: 'Fifth Crate', text: 'Room for one more special particle in the field.' },
    s_x: { name: 'Piercing Shot', text: 'Splinters fly right through their target and hit whatever is behind it.' },
    pfeil_x: { name: 'Ricochet', text: 'Arrows bounce off the edge and keep flying.' },
    s_w: { name: 'Shard Power', text: 'Shards make more power.' },
    wert2: { name: 'Silver Wire', text: 'Every particle makes more power.' },
    gold2: { name: 'Golden Rain', text: 'Gold shows up even more often.' },
    m_w: { name: 'Magnet Power', text: 'Magnets make more power.' },
    kombo1: { name: 'Applause', text: 'Every combo pays a bigger bonus.' },
    wind: { name: 'Grand Compass Rose', text: 'The beams reach farther.' },
    walze: { name: 'Heavy Roller', text: 'The Steamroller gets wider.' },
    idle2: { name: 'Night Storage', text: 'Idle power keeps adding up for longer while the game is closed.' },
  },
  labels: {
    tramRange: 'Distance per tram',
    trams: 'Rides per track',
    arrowRange: 'Arrow flight range',
    windRange: 'Beam length',
    rollWidth: 'Roller width',
    value_pfeil: 'An Arrow counts as',
  },
};
