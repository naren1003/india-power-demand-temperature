'use client';
import { useEffect, useMemo, useState } from 'react';
import { makeModel } from '../lib/model';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STOPS = [[59, 110, 168], [242, 227, 179], [184, 56, 43]];
const heat = (f) => {
  const x = f * 2, i = Math.min(1, Math.floor(x)), k = x - i, a = STOPS[i], b = STOPS[i + 1];
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`;
};
const mw = (n) => Math.round(n).toLocaleString('en-IN');
const sign = (n) => (n >= 0 ? '+' : '−') + mw(Math.abs(n));

function Curve({ model, s, hum }) {
  const W = 640, H = 230, P = { l: 52, r: 14, t: 14, b: 30 };
  const ts = [];
  for (let t = model.tMin; t <= model.tMax; t++) ts.push(t);
  const ys = ts.map((t) => model.predict(s.m, s.w, s.h, hum, t));
  const lo = Math.min(...ys), hi = Math.max(...ys);
  const x = (t) => P.l + ((t - model.tMin) / (model.tMax - model.tMin)) * (W - P.l - P.r);
  const y = (v) => H - P.b - ((v - lo) / (hi - lo || 1)) * (H - P.t - P.b);
  const d = ts.map((t, i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)},${y(ys[i]).toFixed(1)}`).join('');
  const now = model.predict(s.m, s.w, s.h, hum, s.t);
  const warm = model.predict(s.m, s.w, s.h, hum, s.t + s.warm);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Predicted demand against temperature">
      {[10, 20, 30, 40].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={P.t} y2={H - P.b} className="grid" />
          <text x={x(t)} y={H - 10} textAnchor="middle">{t}°C</text>
        </g>
      ))}
      <text x={P.l - 8} y={y(hi) + 4} textAnchor="end">{mw(hi)}</text>
      <text x={P.l - 8} y={y(lo) + 4} textAnchor="end">{mw(lo)}</text>
      <path d={d} className="line" />
      {s.warm > 0 && <line x1={x(s.t)} y1={y(now)} x2={x(s.t + s.warm)} y2={y(warm)} className="shift" />}
      <circle cx={x(s.t)} cy={y(now)} r="5" className="dot" />
      {s.warm > 0 && <circle cx={x(Math.min(s.t + s.warm, model.tMax))} cy={y(warm)} r="5" className="dot warm" />}
    </svg>
  );
}

export default function Page() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [s, setS] = useState({ t: 38, m: 6, w: 2, h: 15, hum: null, warm: 0 });
  useEffect(() => {
    fetch('/delhi_grid.json').then((r) => r.json()).then(setData).catch(() => setErr(true));
  }, []);
  const model = useMemo(() => (data ? makeModel(data) : null), [data]);

  if (err) return <main className="wrap"><p>Could not load delhi_grid.json. Copy it into the public folder and reload.</p></main>;
  if (!model) return <main className="wrap"><p>Loading the model…</p></main>;

  const set = (k) => (e) => setS({ ...s, [k]: Number(e.target.value) });
  const hum = s.hum ?? model.meta.humidity_default_by_month[s.m];
  const base = model.predict(s.m, s.w, s.h, hum, s.t);
  const warmed = model.predict(s.m, s.w, s.h, hum, s.t + s.warm);
  const here = model.slope(s.m, s.w, s.h, hum, s.t);
  const avg = model.daySlope(s.m, s.w, hum, s.t);

  const cols = [];
  for (let t = model.tMin; t <= model.tMax - 1; t += 2) cols.push(t);
  const cells = MONTHS.map((_, mi) => cols.map((t) => model.predict(mi + 1, s.w, s.h, hum, t)));
  const flat = cells.flat(), lo = Math.min(...flat), hi = Math.max(...flat);
  const M = model.meta.metrics;

  return (
    <main className="wrap">
      <header>
        <h1>Delhi power demand and temperature</h1>
        <p>A Random Forest trained on hourly Delhi demand and weather. Change the conditions to see predicted demand in MW.</p>
      </header>
      <div className="layout">
        <aside className="panel controls">
          <label>Temperature <b>{s.t}°C</b>
            <input type="range" min={model.tMin} max={model.tMax} step="0.5" value={s.t} onChange={set('t')} /></label>
          <label>Humidity <b>{Math.round(hum)}%</b>
            <input type="range" min="5" max="100" step="1" value={hum} onChange={set('hum')} /></label>
          <label>Hour <b>{String(s.h).padStart(2, '0')}:00</b>
            <input type="range" min="0" max="23" step="1" value={s.h} onChange={set('h')} /></label>
          <label>Month
            <select value={s.m} onChange={(e) => setS({ ...s, m: Number(e.target.value), hum: null })}>
              {MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>
          <label>Day of week
            <select value={s.w} onChange={set('w')}>{DAYS.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
          <label>Extra warming <b>+{s.warm}°C</b>
            <input type="range" min="0" max="4" step="0.5" value={s.warm} onChange={set('warm')} /></label>
          <p className="note">Humidity resets to the typical level for the month you pick.</p>
        </aside>

        <div className="stack">
          <section className="hero">
            <div className="big">{mw(base)} <span>MW</span></div>
            <p>Predicted demand at {String(s.h).padStart(2, '0')}:00 on a {DAYS[s.w]} in {MONTHS[s.m - 1]}, {s.t}°C, {Math.round(hum)}% humidity.</p>
          </section>

          <section className="panel">
            <h2>Demand by temperature and month</h2>
            <p className="note">Same hour, weekday and humidity as above. Click a cell to jump to it.</p>
            <div className="hm" style={{ '--cols': cols.length }}>
              <span />
              {cols.map((t, i) => <span key={t} className="cl">{i % 3 === 0 ? t : ''}</span>)}
              {MONTHS.map((n, mi) => (
                <div key={n} className="row">
                  <span className="rl">{n}</span>
                  {cols.map((t, ci) => (
                    <button key={t} aria-label={`${n}, ${t}°C, ${mw(cells[mi][ci])} MW`} title={`${n}, ${t}°C: ${mw(cells[mi][ci])} MW`}
                      className={mi + 1 === s.m && Math.abs(t - s.t) < 1 ? 'cell sel' : 'cell'}
                      style={{ background: heat((cells[mi][ci] - lo) / (hi - lo || 1)) }}
                      onClick={() => setS({ ...s, m: mi + 1, t, hum: null })} />
                  ))}
                </div>
              ))}
            </div>
            <div className="legend"><span>{mw(lo)} MW</span><i /><span>{mw(hi)} MW</span></div>
          </section>

          <section className="panel">
            <h2>Demand curve</h2>
            <p className="note">Temperature from {model.tMin}°C to {model.tMax}°C, all other inputs as set.</p>
            <Curve model={model} s={s} hum={hum} />
          </section>

          <div className="two">
            <section className="panel">
              <h2>Sensitivity to temperature</h2>
              <div className="stat">{sign(here)} MW per °C</div>
              <p className="note">At these exact inputs, {((here / base) * 100).toFixed(1)}% of demand per °C.</p>
              <div className="stat small">{sign(avg)} MW per °C</div>
              <p className="note">Averaged over all 24 hours of this {DAYS[s.w]} at {s.t}°C. Calculated from the model's predictions at nearby temperatures. It is not a fitted linear coefficient.</p>
            </section>
            <section className="panel">
              <h2>If it were warmer</h2>
              <div className="stat">{mw(warmed)} MW</div>
              <p className="note">{s.warm === 0 ? 'Move the extra warming slider to compare.' : `At ${s.t + s.warm}°C: ${sign(warmed - base)} MW (${((warmed / base - 1) * 100).toFixed(1)}%) versus ${s.t}°C.`}</p>
            </section>
          </div>

          <section className="panel about">
            <h2>About this model</h2>
            <p>Inputs: temperature, humidity, hour, month, day of week and year. Predictions are pre-computed from the trained model and read from a file, so nothing runs on a server.</p>
            <table>
              <thead><tr><th></th><th>Mean error</th><th>R²</th></tr></thead>
              <tbody>
                {['train', 'validation', 'test'].map((k) => (
                  <tr key={k}><td>{k[0].toUpperCase() + k.slice(1)}</td><td>{mw(M[k].mae_mw)} MW</td><td>{M[k].r2.toFixed(2)}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="note">The test set is January and February 2026 only, so its score says nothing about summer. Validation (July 2024 to December 2025) is the fairer guide. The model also cannot predict beyond the temperatures and years it saw in training.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
