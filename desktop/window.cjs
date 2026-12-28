/** Wohin das Fenster beim Start kommt: dorthin, wo es war, aber immer ganz auf einen Bildschirm, den es noch gibt. */
const MIN = { width: 800, height: 600 };
const num = (v, or) => (Number.isFinite(v) ? Math.round(v) : or);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** So viel vom Fenster liegt auf diesem Bildschirm (Fläche). */
const shared = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));

/** areas: nutzbare Fläche je Bildschirm, der erste ist der Hauptbildschirm. */
exports.place = (saved, areas) => {
  const want = { x: num(saved.x, NaN), y: num(saved.y, NaN), width: Math.max(1, num(saved.width, 1280)), height: Math.max(1, num(saved.height, 760)) };
  const known = Number.isFinite(want.x) && Number.isFinite(want.y);
  const best = known ? areas.reduce((a, b) => (shared(want, b) > shared(want, a) ? b : a)) : areas[0];
  const stays = known && shared(want, best) > 0;
  // Kleine Laptops mit großer Schrift haben weniger Platz als die Mindestgröße.
  const minWidth = Math.min(MIN.width, best.width);
  const minHeight = Math.min(MIN.height, best.height);
  const width = clamp(want.width, minWidth, best.width);
  const height = clamp(want.height, minHeight, best.height);
  const x = stays ? clamp(want.x, best.x, best.x + best.width - width) : best.x + Math.floor((best.width - width) / 2);
  const y = stays ? clamp(want.y, best.y, best.y + best.height - height) : best.y + Math.floor((best.height - height) / 2);
  return { x, y, width, height, minWidth, minHeight };
};
