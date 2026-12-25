/** On the "not found" page: reads the address and offers the pages it was most likely meant for. */
import { ArrowRight, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import { priceText } from '@/components/CarCard';
import { brandUrl, carUrl } from '@/lib/pictures';
import type { Loaded } from '@/stores';
import { loadCars } from '@/stores';

const words = (s: string) => decodeURIComponent(s).toLowerCase().replace(/([a-z])(\d)/g, '$1 $2').split(/[^a-z0-9]+/).filter((w) => w.length > 1 || /\d/.test(w));
function guess(d: Loaded, address: string) {
  const asked = [...new Set(words(address))].filter((w) => !['silk', 'lane', 'cars', 'car', 'brands', 'brand', 'html', 'index', 'uae', 'ev', 'decider', 'www'].includes(w));
  if (!asked.length) return { cars: [], brands: [] };
  const rate = (name: string) => { const own = words(name); return asked.reduce((a, w) => a + (own.includes(w) ? 2 : own.some((o) => o.startsWith(w) || (w.length > 3 && w.startsWith(o) && o.length > 2)) ? 1 : 0), 0) - own.length * 0.05; };
  const cars = d.cars.map((c) => ({ c, n: rate(`${c.id} ${c.name}`) })).filter((x) => x.n >= 1.5).sort((a, b) => b.n - a.n), top = cars[0]?.n ?? 0;
  const brands = [...new Map(d.cars.map((c) => [c.brand.id, c.brand])).values()].map((b) => ({ b, n: rate(`${b.id} ${b.name}`) })).filter((x) => x.n >= 1.5).sort((a, b) => b.n - a.n);
  return { cars: cars.filter((x) => x.n > top - 0.6).slice(0, 3).map((x) => x.c), brands: brands.slice(0, 2).map((x) => x.b) };
}
export default function LostHelp() {
  const [data, setData] = useState<Loaded | null>(null), [address, setAddress] = useState('');
  useEffect(() => {
    // Old links kept the car after a # or a ?
    const here = `${location.pathname} ${location.hash} ${new URLSearchParams(location.search).get('car') ?? ''}`;
    setAddress(here);
    if (words(here).length > 2) loadCars().then(setData, () => {});
  }, []);
  const hit = data ? guess(data, address) : { cars: [], brands: [] };
  return (
    <div className="lost">
      <button type="button" className="btn" onClick={() => dispatchEvent(new Event('silk:search'))}><Search className="icon" aria-hidden />Search the site</button>
      <div aria-live="polite">
        {(hit.cars.length > 0 || hit.brands.length > 0) && data && (
          <div className="lost-guess">
            <h2>Were you looking for this?</h2>
            <ul>
              {hit.cars.map((c) => (
                <li key={c.id} className="paint" style={picPaint(data.pics[c.id])}>
                  <span className="lost-pic"><span className="ground" /><CarPic pics={data.pics[c.id]} name={c.name} shape={shapeOf(c)} sameSize decorative /></span>
                  <a href={carUrl(c.id)}><strong>{c.name}</strong><small>{priceText(c)}</small></a><ArrowRight className="icon" aria-hidden />
                </li>
              ))}
              {hit.brands.map((b) => <li key={b.id} className="lost-brand"><a href={brandUrl(b.id)}><strong>{b.name}</strong><small>The brand and all of its cars</small></a><ArrowRight className="icon" aria-hidden /></li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
