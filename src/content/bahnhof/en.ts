import type { Words } from '../words';

export const en: Words = {
  quarter: {
    name: 'Station',
    rule: 'Anything that pops on the tracks calls two trams, and they take everything on the line with them. Each track runs once per chain.',
    houses: ['Signal Box', 'Flower Shop', 'Waiting Room', 'Snack Bar', 'Bike Shop', 'Engine Shed', 'Post Office', 'Freight Hall', 'Station Hotel', 'Bus Terminal', 'Turntable', 'Grand Station'],
    gifts: { 12: 'After every chain, one extra particle joins the field, up to five over the limit' },
    wishes: ['Catch 50 particles with the tram', 'Use both tracks in one chain', 'Hit 3 particles with one Arrow', 'Build a chain of 45', 'Catch 5 particles in a single ride'],
  },
  kinds: {
    pfeil: { name: 'Arrow', hint: 'flies away from whatever hits it and takes everything in its path' },
  },
  combos: {
    wind: { name: 'Compass Rose', text: 'Eight beams shoot out in all directions.' },
    walze: { name: 'Steamroller', text: 'A roller runs along the flight path to the edge.' },
  },
  skills: {
    regen: { name: 'Spark Shower', text: 'A lot more sparks, and everything makes a little more power.' },
    knall: { name: 'Big Boom', text: 'Half the sparks, but huge ones.' },
    funke7: { name: 'Seventh Spark' },
    bahn: { name: 'Longer Line' },
    feld3: { name: 'Rail Yard' },
    takt: { name: 'Rush Hour', text: 'Each track runs twice per chain.' },
    pfeil: { name: 'Arrow', text: 'Now shows up in every district.' },
    pfeil_n: { name: 'Long Flight' },
    mix5: { name: 'Fifth Crate' },
    s_x: { name: 'Piercing Shot', text: 'Splinters fly through their target and hit whatever is behind it.' },
    pfeil_x: { name: 'Ricochet', text: 'Arrows bounce off the edge and keep going.' },
    s_w: { name: 'Sharp Edges' },
    wert2: { name: 'Silver Wire' },
    gold2: { name: 'Golden Rain' },
    m_w: { name: 'Scrap Metal' },
    kombo1: { name: 'Applause' },
    wind: { name: 'Grand Compass Rose' },
    walze: { name: 'Heavy Roller' },
    idle2: { name: 'Night Storage' },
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
