import { ArrowRight } from 'lucide-react';
import { CarPic, picPaint } from '@/components/Pictures';
import { cap } from '@/lib/format';
import { carUrl, url } from '@/lib/pictures';
import type { Need } from './picks';

/** One common need: the car that wins, the two behind it, and the way to all the others. No scores here: the car at the top of the page is scored for the visitor's own budget, and these are not. */
export function NeedCard({ need }: { need: Need }) {
  const { win, figure, all } = need;
  return (
    <li className={`need paint${figure ? ' figure' : ''}`} style={picPaint(win.pics, need.view)}>
      <span className="ground" />
      <div className="need-top">
        <h3>{need.title}</h3>
        {figure && <a className="link small" href={url(figure.path)}>{figure.link} <ArrowRight className="icon" aria-hidden /></a>}
        {all && <a className="link small" href={all.href} aria-label={`All ${all.count} cars: ${need.title}`}>All {all.count} <ArrowRight className="icon" aria-hidden /></a>}
      </div>
      <a className="need-win" href={carUrl(win.id)} data-morph={win.id}><span><strong>{win.name}</strong>{cap(win.priceText)}</span></a>
      {figure && <p className="need-figure"><strong>{figure.value}</strong> {figure.unit}<small>{figure.note}</small></p>}
      <div className="need-pic"><CarPic pics={win.pics} name={win.name} shape={win.shape} view={need.view} decorative /></div>
      <p className="need-next"><span>Next best</span> {need.next.map((c) => <a key={c.id} href={carUrl(c.id)}>{c.name}{c.value && <> <b>{c.value}</b></>}</a>)}</p>
    </li>
  );
}
