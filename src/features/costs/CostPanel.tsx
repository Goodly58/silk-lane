/** "What a year costs" on a car's page. Follows the version chosen there, and shares its sliders with the rest of the site. */
import { useStore } from '@nanostores/react';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useReady } from '@/components/Actions';
import { $pageTrim } from '@/features/car/state';
import { ownership, SERVICE_PER_YEAR, type CostInputs, type Ownership } from '@/lib/cost';
import { VAT } from '@/lib/engine';
import { url } from '@/lib/pictures';
import { $data, loadCars } from '@/stores';
import { aed, biggest, brandWord, costCar, energyLabel, PARTS, partLabel, ten, type CostCar, type PartKey } from './model';
import OnTheRoad from './OnTheRoad';
import { Assumptions, CostControls, FarNote, insuranceNote, priceNote, SmallMoney, useSettled, WarrantyNote, years } from './parts';
import { useCostInputs } from './state';
import './costs.css';

// Only the build has the data at hand. It writes the first version of this panel, and a short record of the car for the browser to start from.
const site = import.meta.env.SSR ? await import('@/lib/data') : null;
function firstRecord(id: string) {
  if (site) return JSON.stringify(costCar(site.carById[id], site.defaultScores[id]?.car.trimIndex));
  return document.querySelector<HTMLElement>(`[data-cost-car="${id}"]`)?.dataset.record ?? '';
}

export const perKm = (x: number) => `AED ${x.toFixed(2)}`;
const power = (c: CostCar) => (c.pt === 'BEV' ? 'an electric car' : c.pt === 'HEV' ? 'a hybrid' : c.plug ? 'a plug-in hybrid' : c.diesel ? 'a diesel car' : 'a petrol car');
function energyText(c: CostCar, o: Ownership, a: CostInputs) {
  const home = `AED ${a.homeTariff.toFixed(2)}`, out = `AED ${a.publicTariff.toFixed(2)}`, fuel = `AED ${(c.diesel ? a.diesel : a.petrol).toFixed(2)} a litre`;
  const litres = o.litres.toFixed(1).replace(/\.0$/, '');
  if (c.pt === 'BEV') return a.home <= 0 ? `All of it at public fast chargers, for ${out} a unit.` : a.home >= 100 ? `All of it at home, for ${home} a unit.` : `${a.home}% at home for ${home} a unit, the rest at public fast chargers for ${out}.`;
  const use = o.fuelGuessed ? `Its fuel use is not published, so we count ${litres} litres for 100 km, at ${fuel}.` : `${litres} litres for 100 km, at ${fuel}.`;
  if (!c.plug) return use;
  return `About ${Math.round(o.electricShare * 100)}% of your km on electricity. ${o.fuelGuessed ? use : `After that it uses ${use}`}`;
}

export default function CostPanel({ car: id }: { car: string }) {
  const [record] = useState(() => firstRecord(id));
  const [first] = useState<CostCar | null>(() => (record ? JSON.parse(record) : null));
  const loaded = useStore($data), trim = useStore($pageTrim), a = useCostInputs(), ready = useReady(), data = ready ? loaded : null;
  const [open, setOpen] = useState(false), [typed, setTyped] = useState<number | null>(null);
  const ins = useRef<HTMLDivElement>(null);
  useEffect(() => { loadCars().catch(() => { /* the first version of the panel stays */ }); }, []);

  const main = data?.byId[id];
  const car = main && trim != null ? costCar(main, trim) : (first ?? (main ? costCar(main) : null));
  const price = car?.priceFrom ?? typed;
  const o = car && price ? ownership({ ...car, priceFrom: price }, a) : null;
  const said = useSettled(o ? `About ${aed(ten(o.perYear))} a year, or ${aed(ten(o.perMonth))} a month.` : '');
  if (!car) return <section id="costs" className="section wrap cost"><h2>What a year costs</h2></section>;

  const top = o && biggest(o), value = (k: PartKey) => (o ? o[k] / a.years : 0);
  const vatYear = car.vatUnknown && o ? ownership({ ...car, priceFrom: price! * VAT }, a)! : null;
  const showInsurance = () => { setOpen(true); requestAnimationFrame(() => ins.current?.querySelector('input')?.focus()); };
  const text: Record<PartKey, React.ReactNode> | null = o && {
    loss: <>You may get back about {aed(ten(o.resale))} after {years(a.years)}. This is an estimate, from how other {brandWord(car)} cars sell second-hand here.</>,
    insurance: <>Counted at {a.insPct}% of the car&rsquo;s value a year. {insuranceNote(a.insPct)} <button type="button" className="cost-link" onClick={showInsurance}>Change it</button></>,
    energy: energyText(car, o, a),
    service: <>Our usual figure for {power(car)}, {aed(car.pt === 'BEV' ? SERVICE_PER_YEAR.electric : car.plug ? SERVICE_PER_YEAR.plug : SERVICE_PER_YEAR.petrol)} a year. Ask the dealer for the real price list.</>,
  };

  return (
    <section id="costs" className="section wrap cost" aria-labelledby="costs-h" data-cost-car={id} data-record={record}>
      <div className="cost-year">
        <div>
          <h2 id="costs-h">What a year costs</h2>
          {o ? (
            <>
              <p className="cost-sum">{aed(ten(o.perYear))}</p>
              <dl className="cost-per"><div><dt>A month</dt><dd>{aed(ten(o.perMonth))}</dd></div><div><dt>A km</dt><dd>{perKm(o.perKm)}</dd></div></dl>
              <p className="quiet">The average over {years(a.years)} for {car.trimName ? `the ${car.trimName}` : `the ${car.name}`}, bought at {aed(price)}. {car.priceFrom ? priceNote(car, vatYear && ten(vatYear.perYear)) : ''}</p>
            </>
          ) : <p className="cost-none">{car.trims.length > 1 ? 'This trim has no price yet.' : 'There is no price yet.'} Type the price you expect, and we work out the rest.</p>}
          {car.priceFrom == null && <div className="cost-try"><SmallMoney label="Price to try" value={typed} onChange={setTyped} placeholder="150,000" /></div>}
          <CostControls a={a} plugs={car.pt === 'BEV' || car.plug} />
          <WarrantyNote car={car} a={a} />
        </div>
        {o && text && (
          <div>
            <p className="cost-say">{top === 'loss' ? <>Lost value is the biggest part, {Math.round((o.loss / o.total) * 100)}% of the total. You pay it on the day you sell, so it is easy to forget.</> : <>{partLabel(top!, [car])} is the biggest part, {Math.round((o[top!] / o.total) * 100)}% of the total. Lost value comes after it.</>}</p>
            <ul className="cost-parts">
              {PARTS.map((k) => (
                <li key={k}>
                  <strong>{k === 'energy' ? energyLabel(car) : partLabel(k, [car])}</strong><b>{aed(ten(value(k)))}</b>
                  <div className="track" aria-hidden><i style={{ '--v': (value(k) / value(top!)) * 100 } as React.CSSProperties} /></div>
                  <p>{text[k]}</p>
                </li>
              ))}
            </ul>
            <Assumptions a={a} cars={[car]} price={price} open={open} onToggle={setOpen} insuranceRef={ins} />
            <p className="small quiet">Not counted: registration, tolls, parking, tyres and loan interest.</p>
            <FarNote km={a.km} />
            <p><a className="link" href={url(`/costs/?cars=${id}${car.trims.length > 1 ? `&trims=${car.trimIndex + 1}` : ''}`)}>Compare it with other cars<ArrowRight className="icon" aria-hidden /></a></p>
          </div>
        )}
      </div>
      <p className="sr" aria-live="polite">{said}</p>
      <OnTheRoad key={`${id}-${car.trimIndex}`} car={car} level={3} guess={typed} />
    </section>
  );
}
