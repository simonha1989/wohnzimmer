// Solarertrag aus Wettermodellen, Satellit, Sonnenstand und Horizont. Anlage und Ort stehen nicht hier, sondern im persönlichen Link.
(function (global) {
"use strict";
let ROOF = { latitude: 47, longitude: 11, kwp: 0, tilt: 0, faces: 180, gain: 1, sky: 1, heat: 0.0035 }, HOUR = 3600000, QUARTER = HOUR / 4;
// Höhe des Horizonts in Grad, je 5 Grad ab Norden; kommt aus dem persönlichen Link
let RIDGE = Array(72).fill(0);
const MELT = 0.22;
const MODELS = ["meteoswiss_icon_ch1", "meteoswiss_icon_ch2", "icon_d2", "meteofrance_arome_france", "ecmwf_ifs025"];
const num = v => (typeof v === "number" && isFinite(v) ? v : null), plus = v => Math.max(0, num(v) ?? 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), avg = l => l.reduce((a, v) => a + v, 0) / l.length;
const tryJson = async url => { try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch (e) { return null; } };
const R = Math.PI / 180;
function sunAt(t) {
  const d = t / 86400000 - 10957.5, g = (357.529 + 0.98560028 * d) * R, L = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), h = ((18.697374558 + 24.06570982441908 * d) % 24 * 15 + ROOF.longitude) * R - Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), b = ROOF.latitude * R;
  return { up: Math.asin(Math.sin(b) * Math.sin(dec) + Math.cos(b) * Math.cos(dec) * Math.cos(h)), to: (Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(b) - Math.sin(b) * Math.cos(h)) / R + 360) % 360 };
}
const overRidge = s => { const i = Math.floor(s.to / 5) % 72, k = s.to / 5 - Math.floor(s.to / 5); return s.up / R + 0.27 > RIDGE[i] * (1 - k) + RIDGE[(i + 1) % 72] * k; };
// Was die Module in einem Zeitraum vom direkten Licht haben: Winkel zur Sonne, Bergkamm, Spiegelung am Glas, Schatten der Reihe davor
function beam(from, to) {
  let flat = 0, hit = 0, free = 0;
  for (let i = 0; i < 5; i++) {
    const s = sunAt(from + (to - from) * (i + 0.5) / 5), high = Math.sin(s.up); if (high <= 0.01) continue;
    const turn = Math.cos((s.to - ROOF.faces) * R), c = high * Math.cos(ROOF.tilt * R) + Math.cos(s.up) * Math.sin(ROOF.tilt * R) * turn; flat += high; if (c <= 0) continue;
    const glass = clamp(1 - 0.05 * (1 / c - 1), 0, 1), slope = turn > 0.05 ? Math.tan(s.up) / turn : 9, dark = clamp((0.2 - 0.38 * slope) / (slope + 0.118) / 1.03, 0, 1);
    free += c * glass; if (overRidge(s)) hit += c * glass * (1 - 0.75 * Math.min(1, dark * 2));
  }
  return flat > 0 ? { high: flat / 5, hit: Math.min(4, hit / flat), free: Math.min(4, free / flat) } : null;
}
// Licht auf den Modulen: direktes Licht, Himmel (um die Sonne herum heller, auch das nimmt der Berg weg), Widerschein von Hängen und Schnee
function onRoof(dir, dif, b, ground) {
  if (!b) return dif * ROOF.sky;
  const near = 0.5 * clamp(dir / b.high / 1380, 0, 0.8);
  return dir * b.hit + dif * ((1 - near) * ROOF.sky + near * b.hit) + (dir + dif) * 0.08 * ground;
}
// Leistung in kW: warme und schwach beleuchtete Module liefern weniger, der Wechselrichter braucht selbst etwas
function power(light, temp, wind, cover) {
  if (light < 2) return 0;
  const cell = temp + light / (25 + 6.84 * wind / 3.6), weak = 1 - 0.04 * Math.max(0, Math.log10(1000 / light));
  return Math.max(0, ROOF.kwp * light / 1000 * ROOF.gain * weak * (1 - ROOF.heat * (cell - 25)) * cover * 0.97 - 0.03);
}
// Aufteilung in direktes und gestreutes Licht, wenn eine Quelle nur die Summe kennt (nach Erbs)
function split(all, high) {
  const k = clamp(all / Math.max(40, 1380 * high), 0, 1), f = k <= 0.22 ? 1 - 0.09 * k : k <= 0.8 ? 0.9511 - 0.1604 * k + 4.388 * k ** 2 - 16.638 * k ** 3 + 12.336 * k ** 4 : 0.165;
  return [all * (1 - f), all * f];
}
function roofPower(om, more, geo, air, sat, now) {
  const h = om.hourly, mh = more?.hourly ?? {}, at = new Map((mh.time ?? []).map((t, i) => [t * 1000, i]));
  const g = new Map((geo?.timestamps ?? []).map((t, i) => [Date.parse(t), num(geo.features?.[0]?.properties?.parameters?.ssrd_p50?.data?.[i])])), dust = new Map((air?.hourly?.time ?? []).map((t, i) => [t * 1000, num(air.hourly.aerosol_optical_depth?.[i])]));
  // Satellit: alle 10 Minuten ein Bild, rund 20 Minuten alt
  const seen = (sat?.hourly?.time ?? []).map((t, i) => ({ at: t * 1000, all: num(sat.hourly.shortwave_radiation?.[i]), dir: plus(sat.hourly.direct_radiation?.[i]) })).filter(e => e.all != null && e.at <= now);
  const look = (from, to) => { const l = seen.filter(e => e.at > from && e.at <= to); return l.length ? { n: l.length, dir: avg(l.map(e => e.dir)), dif: avg(l.map(e => Math.max(0, e.all - e.dir))) } : null; };
  let snow = 0, trend = 1;
  const last = seen.length ? seen[seen.length - 1].at : 0, out = [];
  h.time.forEach((sec, i) => {
    const t = sec * 1000, from = t - HOUR, temp = num(h.temperature_2m[i]) ?? 5, rain = plus(h.precipitation[i]), whole = beam(from, t);
    // Schnee am Dach: bleibt bei 6,7 Grad lange liegen, taut ab Plusgraden und mit der Sonne
    const flakes = clamp((3.5 - temp) / 2.5, 0, 1); snow = Math.max(0, snow + rain * flakes - rain * (1 - flakes) * 0.8 - Math.max(0, temp) * MELT * (whole && whole.high > 0.1 ? 1.6 : 0.6));
    if (t < now - 20 * HOUR || t > now + 190 * HOUR || !whole) return;
    const votes = MODELS.map(m => { const k = at.get(t), a = num(mh["direct_radiation_" + m]?.[k]), b = num(mh["diffuse_radiation_" + m]?.[k]); return a != null && b != null ? [a, b] : null; }).filter(Boolean);
    if (!votes.length) votes.push([plus(h.direct_radiation[i]), plus(h.diffuse_radiation[i])]);
    if (g.get(t) != null) votes.push(split(g.get(t), whole.high));
    let dir = avg(votes.map(v => v[0])), dif = avg(votes.map(v => v[1]));
    const real = look(from, t), clear = clamp(1 - 0.35 * Math.max(0, (dust.get(t) ?? 0) - 0.15), 0.7, 1);
    dir *= clear;
    if (real && dir + dif > 15) {
      // Vergangene Stunden nach dem Satelliten, mit den Modellen gemittelt; wie weit sie daneben lagen, wirkt noch etwas nach
      // bei tiefer Sonne sieht der Satellit schlecht, dann zählt er nicht
      const w = 0.25 * clamp((whole.high - 0.1) / 0.12, 0, 1) * real.n / 6; trend = clamp(1 + w * 1.5 * ((real.dir + real.dif) / (dir + dif) - 1), 0.6, 1.5); dir = dir * (1 - w) + real.dir * w; dif = dif * (1 - w) + real.dif * w;
    } else if (t > now && last) { const k = 1 + (trend - 1) * clamp(1 - (t - last) / (3 * HOUR), 0, 1); dir *= k; dif *= k; }
    const ground = temp < 2 || snow > 0.5 ? 0.45 : 0.2, cover = snow > 0.8 ? Math.max(0.1, 1 - (snow - 0.8) / 3.5) : 1;
    for (let q = 0; q < 4; q++) {
      const end = from + (q + 1) * QUARTER, b = beam(end - QUARTER, end); if (!b) continue;
      const k = b.high / whole.high, kw = power(onRoof(dir * k, dif * k, b, ground), temp, num(h.wind_speed_10m?.[i]) ?? 5, cover); if (kw > 0) out.push([end / 60000, Math.round(kw * 1000) / 1000]);
    }
  });
  return out;
}
global.Dach = { teile: split, rechne: roofPower, sonne: sunAt, frei: overRidge, lage(k) { ROOF = { ...ROOF, latitude: k.lat, longitude: k.lon, ...k.pv }; RIDGE = Array.isArray(k.berg) && k.berg.length === 72 ? k.berg : Array(72).fill(0); } };
})(window);
