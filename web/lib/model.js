// Reads the pre-computed grid exported from the notebook (delhi_grid.json).
// Grid axis order: month(1-12), day_of_week(0=Mon), hour(0-23), humidity level, temperature level.
export function makeModel(d) {
  const T = d.meta.temperature_levels, H = d.meta.humidity_levels, g = d.grid_mw;
  const nT = T.length, nH = H.length;
  const at = (m, w, h, hi, ti) => g[((((m - 1) * 7 + w) * 24 + h) * nH + hi) * nT + ti];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // bilinear interpolation over temperature (1 degC steps) and humidity
  const predict = (m, w, h, hum, t) => {
    const tf = clamp(t, T[0], T[nT - 1]) - T[0];
    const t0 = Math.min(Math.floor(tf), nT - 2), tw = tf - t0;
    const hc = clamp(hum, H[0], H[nH - 1]);
    let h0 = 0;
    while (h0 < nH - 2 && H[h0 + 1] <= hc) h0++;
    const hw = (hc - H[h0]) / (H[h0 + 1] - H[h0]);
    const row = (hi) => (1 - tw) * at(m, w, h, hi, t0) + tw * at(m, w, h, hi, t0 + 1);
    return (1 - hw) * row(h0) + hw * row(h0 + 1);
  };

  // modeled MW change per +1 degC (central difference)
  const slope = (m, w, h, hum, t) => (predict(m, w, h, hum, t + 1) - predict(m, w, h, hum, t - 1)) / 2;
  const daySlope = (m, w, hum, t) => {
    let s = 0;
    for (let h = 0; h < 24; h++) s += slope(m, w, h, hum, t);
    return s / 24;
  };

  return { meta: d.meta, predict, slope, daySlope, tMin: T[0], tMax: T[nT - 1] };
}
