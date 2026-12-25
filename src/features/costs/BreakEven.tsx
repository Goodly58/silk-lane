/** "When does plugging in become cheaper?" Yearly cost against distance, for the petrol cars and the ones with a plug. */
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CostInputs } from '@/lib/cost';
import { int, listOf } from '@/lib/format';
import { crossing, yearCost } from './distance';
import { aed, isPetrol, KM, ten, type CostCar } from './model';

const thousand = (km: number) => int(Math.round(km / 1000) * 1000);
/** What the lines say about one car with a plug, against every petrol car. */
function sentences(p: CostCar, petrol: CostCar[], a: CostInputs) {
  const found = petrol.map((f) => ({ f, c: crossing(p, f, a), gap: ten((yearCost(p, a, a.km) - yearCost(f, a, a.km)) / 12) }));
  const names = (kind: string, and: string) => listOf(found.filter((x) => x.c.kind === kind).map((x) => `the ${x.f.name}`), and), always = names('always', 'and'), never = names('never', 'or');
  const now = listOf(found.map((x) => (x.gap ? `${aed(Math.abs(x.gap))} a month ${x.gap < 0 ? 'less' : 'more'} than the ${x.f.name}` : `the same as the ${x.f.name}`)));
  return (
    <>
      {found.map(({ f, c }) => (c.kind === 'from' ? <span key={f.id}>It becomes cheaper than the {f.name} from about <strong>{thousand(c.km)} km a year</strong>. </span> : c.kind === 'until' ? <span key={f.id}>It is cheaper than the {f.name} only below about <strong>{thousand(c.km)} km a year</strong>. </span> : null))}
      {always && <>It is cheaper than {always} <strong>at any distance</strong> up to {int(KM.max)} km a year. </>}
      {never && <>It <strong>never catches up</strong> with {never}, not even at {int(KM.max)} km a year. </>}
      At your {int(a.km)} km it costs {now}.
    </>
  );
}

/** Spreads labels so they do not sit on top of each other, keeping their order. "tall" is the height each one needs. */
function spread(ys: number[], tall: number[], lo: number, hi: number) {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y), out = [...ys], gap = (n: number) => (tall[order[n].i] + tall[order[n - 1].i]) / 2;
  for (let n = 1; n < order.length; n++) order[n].y = Math.max(order[n].y, order[n - 1].y + gap(n));
  for (let n = order.length - 1; n >= 0; n--) order[n].y = Math.min(order[n].y, n === order.length - 1 ? hi : order[n + 1].y - gap(n + 1));
  for (const o of order) out[o.i] = Math.max(lo, o.y);
  return out;
}
const LETTERS = 'ABCDE';

function Lines({ cars, a }: { cars: CostCar[]; a: CostInputs }) {
  const box = useRef<HTMLDivElement>(null), [W, setW] = useState(820), [hover, setHover] = useState<number | null>(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width)))); o.observe(box.current!); return () => o.disconnect(); }, []);
  const small = W < 560, m = { l: small ? 40 : 62, r: small ? 34 : 178, t: 34, b: 44 }, H = small ? 300 : 360;
  const xs = Array.from({ length: 23 }, (_, n) => KM.min + n * 2500), rows = cars.map((c) => ({ c, plug: !isPetrol(c), pts: xs.map((km) => yearCost(c, a, km)) }));
  const all = rows.flatMap((r) => r.pts), lo0 = Math.min(...all), hi0 = Math.max(...all);
  const step = [1000, 2000, 5000, 10000, 20000, 50000].find((s) => (hi0 - lo0) / s <= 5) ?? 100000;
  const lo = Math.floor(lo0 / step) * step, hi = Math.ceil(hi0 / step) * step;
  const X = (km: number) => m.l + ((km - KM.min) / (KM.max - KM.min)) * (W - m.l - m.r), Y = (v: number) => m.t + (1 - (v - lo) / (hi - lo || 1)) * (H - m.t - m.b);
  const ticksY = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, n) => lo + n * step), ticksX = small ? [10000, 30000, 50000] : [10000, 20000, 30000, 40000, 50000, 60000];
  const dots = rows.filter((r) => r.plug).flatMap((p) => rows.filter((r) => !r.plug).map((f) => ({ x: crossing(p.c, f.c, a), c: p.c }))).filter((d) => d.x.kind === 'from' || d.x.kind === 'until') as { x: { kind: 'from'; km: number }; c: CostCar }[];
  const at = hover ?? a.km, ends = spread(rows.map((r) => Y(r.pts[r.pts.length - 1])), rows.map((r) => (small ? 24 : Math.ceil((r.c.name.length * 8.4) / 158) * 17 + 8)), m.t, H - m.b);
  const move = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), km = KM.min + ((e.clientX - r.left - m.l) / (W - m.l - m.r)) * (KM.max - KM.min); setHover(Math.round(Math.min(KM.max, Math.max(KM.min, km)) / 1000) * 1000); };
  return (
    <figure className="lines">
      <figcaption>
        <strong>{hover == null ? `At your ${int(at)} km a year` : `At ${int(at)} km a year`}</strong>
        <ul>{rows.map((r, n) => <li key={r.c.id}><i className={r.plug ? 'plug' : 'petrol'} aria-hidden /><b>{aed(ten(yearCost(r.c, a, at)))}</b> {small && <span className="lines-letter">{LETTERS[n]}</span>}{r.c.name}</li>)}</ul>
      </figcaption>
      <div ref={box} className="lines-box" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Cost of a year against distance, from ${int(KM.min)} to ${int(KM.max)} km a year. The sentences next to it say the same in words.`}>
          {ticksY.map((v) => <g key={v}><line className="grid" x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} /><text x={m.l - 10} y={Y(v) + 5} textAnchor="end">{small ? `${v / 1000}k` : int(v)}</text></g>)}
          {ticksX.map((v) => <text key={v} x={X(v)} y={H - m.b + 24} textAnchor="middle">{small ? `${v / 1000}k` : int(v)}</text>)}
          <text x={m.l - (small ? 34 : 52)} y={16}>AED a year</text><text x={(m.l + W - m.r) / 2} y={H - 2} textAnchor="middle">km a year</text>
          <line className={`you${hover == null ? '' : ' moved'}`} x1={X(at)} x2={X(at)} y1={m.t - 8} y2={H - m.b} />
          {rows.map((r, n) => (
            <g key={r.c.id} className={r.plug ? 'plug' : 'petrol'}>
              <polyline points={r.pts.map((v, i) => `${X(xs[i]).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')} />
              <path className="lead" d={`M${X(KM.max) + 4},${Y(r.pts[r.pts.length - 1])} L${X(KM.max) + 14},${ends[n]}`} />
              <circle cx={X(at)} cy={Y(yearCost(r.c, a, at))} r="5" />
            </g>
          ))}
          {dots.map((d) => <g key={`${d.c.id}-${d.x.km}`} className="cross"><circle cx={X(d.x.km)} cy={Y(yearCost(d.c, a, d.x.km))} r="8" /></g>)}
        </svg>
        {rows.map((r, n) => <span key={r.c.id} className="lines-end" aria-hidden style={{ left: X(KM.max) + (small ? 14 : 20), top: ends[n], width: m.r - (small ? 10 : 20) }}>{small ? <span className="lines-letter">{LETTERS[n]}</span> : r.c.name}</span>)}
      </div>
      <p className="lines-key small quiet"><span><i className="plug" aria-hidden />with a plug</span><span><i className="petrol" aria-hidden />petrol or hybrid</span>{dots.length > 0 && <span><i className="cross" aria-hidden />where plugging in becomes cheaper</span>}</p>
    </figure>
  );
}

export default function BreakEven({ cars, extra, a, onAdd }: { cars: CostCar[]; extra: CostCar | null; a: CostInputs; onAdd?: (id: string) => void }) {
  const list = extra ? [...cars, extra] : cars, plugs = list.filter((c) => !isPetrol(c)), petrol = list.filter(isPetrol);
  if (!plugs.length || !petrol.length) return null;
  return (
    <section className="section" id="distance" aria-labelledby="distance-h">
      <div className="section-head">
        <h2 id="distance-h">When does plugging in become cheaper?</h2>
        <p>{a.home > 0 ? 'Charging at home costs less than petrol, so a car with a plug gains with every km. The more you drive, the more it makes up for a higher price.' : 'At public fast chargers, electricity costs almost as much as petrol. Without a charger at home, a car with a plug gains slowly.'}</p>
      </div>
      {extra && (
        <div className="lines-extra">
          <p>{isPetrol(extra) ? 'None of these runs on petrol alone, so here is the closest petrol car we list' : 'None of these has a plug, so here is the closest one we list that does'}: the <strong>{extra.name}</strong>, {aed(extra.priceFrom)}.</p>
          {onAdd && <button type="button" className="btn plain compact" onClick={() => onAdd(extra.id)}><Plus className="icon" aria-hidden />Add it above</button>}
        </div>
      )}
      <div className="lines-grid">
        <ul className="lines-say">{plugs.map((p) => <li key={p.id}><h3>{p.name}</h3><p>{sentences(p, petrol, a)}</p></li>)}</ul>
        <Lines cars={list} a={a} />
      </div>
    </section>
  );
}
