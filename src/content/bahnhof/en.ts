import type { Words } from '../words';

export const en: Words = {
  quarter: {
    name: 'Station',
    rule: 'Anything that pops on the tracks calls two trams, and they take everything on the line with them. Each track runs once per chain.',
    houses: ['Signal Box', 'Flower Shop', 'Waiting Room', 'Snack Bar', 'Bike Shop', 'Engine Shed', 'Post Office', 'Freight Hall', 'Station Hotel', 'Bus Terminal', 'Turntable', 'Grand Station'],
    gifts: { 12: 'After every chain, one extra particle joins the field, up to five over the limit' },
    wishes: ['Catch 50 particles with the tram', 'Use both tracks in one chain', 'Hit 3 particles with one Arrow', 'Build a chain of 45', 'Catch 5 particles in a single ride'],
    says: ['Today, something here will run on time.', 'Platform 1 is waiting. So is platform 2.', 'Three flat tires at once, now that’s business.', '45 letters, one round. We used to walk it.', 'Five guests at once, and I only have four pillows.'],
  },
  kinds: {
    pfeil: { name: 'Arrow', hint: 'flies away from whatever hits it and takes everything in its path' },
  },
  combos: {
    wind: { name: 'Compass Rose', text: 'Eight beams shoot out, one for every point of the compass.' },
    walze: { name: 'Steamroller', text: 'A roller thunders along the flight path right to the edge.' },
  },
  skills: {
    regen: { name: 'Spark Shower', text: 'A lot more sparks, and everything makes a little more power.' },
    knall: { name: 'Big Boom', text: 'Half the sparks, but huge ones.' },
    funke7: { name: 'Seventh Spark', text: 'Found in the conductor’s coat pocket.' },
    bahn: { name: 'Longer Line', text: 'The tram now runs all the way to the next stop.' },
    feld3: { name: 'Rail Yard', text: 'Two sidings gone, and suddenly there’s space.' },
    takt: { name: 'Rush Hour', text: 'Each track runs twice per chain. On time, honest.' },
    pfeil: { name: 'Arrow', text: 'Arrows ignore district borders and now fly along everywhere.' },
    pfeil_n: { name: 'Long Flight', text: 'Tailwind. Arrows get farther.' },
    mix5: { name: 'Fifth Crate', text: 'Room for one more kind of oddball in the field.' },
    s_x: { name: 'Piercing Shot', text: 'Splinters fly right through their target and hit whatever hides behind it.' },
    pfeil_x: { name: 'Ricochet', text: 'Arrows bounce off the edge and keep going.' },
    s_w: { name: 'Sharp Edges', text: 'Freshly ground. Shards are worth more now.' },
    wert2: { name: 'Silver Wire', text: 'The good cutlery is in the wiring now.' },
    gold2: { name: 'Golden Rain', text: 'Open an umbrella, flip it over, collect. Gold comes even more often.' },
    m_w: { name: 'Scrap Metal', text: 'The scrap dealer pays better for whatever sticks to a Magnet.' },
    kombo1: { name: 'Applause', text: 'The whole platform claps. Every combo pays a bigger bonus.' },
    wind: { name: 'Grand Compass Rose', text: 'All eight beams reach farther.' },
    walze: { name: 'Heavy Roller', text: 'A wider drum makes a flatter street.' },
    idle2: { name: 'Night Storage', text: 'Bigger tanks in the basement, so you can stay away for longer.' },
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
