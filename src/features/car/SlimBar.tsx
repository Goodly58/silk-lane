/** A slim bar with the name, the version and the price, once the top of the page has scrolled away. */
import { useEffect, useState } from 'react';
import { CarPic, picPaint, shapeOf } from '@/components/Pictures';
import { aed } from '@/lib/format';
import type { CarPics } from '@/lib/pictures';
import { usePageCar, type CarData } from './state';

export default function SlimBar({ data, pics, sections }: { data: CarData; pics: CarPics; sections: { id: string; label: string }[] }) {
  const { car, trim } = usePageCar(data), [on, setOn] = useState(false), [here, setHere] = useState('');
  useEffect(() => {
    const top = document.querySelector('.car-hero');
    if (!top) return;
    let wait = 0;
    // the last section that started above a line a third of the way down is the one being read
    const look = () => {
      wait = 0;
      setOn(top.getBoundingClientRect().bottom < 60);
      let id = '';
      for (const el of document.querySelectorAll('main section[id]')) { if (el.getBoundingClientRect().top > innerHeight * 0.34) break; id = el.id; }
      setHere(id);
    };
    const ask = () => { wait ||= requestAnimationFrame(look); };
    look();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    return () => { cancelAnimationFrame(wait); removeEventListener('scroll', ask); removeEventListener('resize', ask); };
  }, []);
  return (
    <div className={`slim${on ? ' on' : ''} no-print`} inert={!on}>
      <div className="wrap">
        <span className="mini paint" style={picPaint(pics)}><span className="ground" /><CarPic pics={pics} name={car.name} shape={shapeOf(trim)} sameSize decorative /></span>
        <div className="slim-name"><strong>{car.name}</strong><span>{trim.priceFrom == null ? 'Price not out yet' : aed(trim.priceFrom)}{trim.trimName && (car.trims?.length ?? 0) > 1 && <i>, {trim.trimName}</i>}</span></div>
        <nav aria-label="On this page">{sections.map((s) => <a key={s.id} href={`#${s.id}`} aria-current={here === s.id ? 'true' : undefined}>{s.label}</a>)}</nav>
        {trim.priceFrom != null && <a className="btn compact" href="#quote">Check a quote</a>}
      </div>
    </div>
  );
}
