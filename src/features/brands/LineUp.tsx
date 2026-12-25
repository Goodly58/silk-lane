/** Every car of a brand on one floor, from the shortest to the longest. A photo from the corner cannot be drawn to scale, so each one is as wide as its car is long, and the length is written under it. */
import { Outline, pickPic, shapeOf } from '@/components/Pictures';
import { nb } from '@/lib/format';
import { carUrl, cutSrc, type CarPics } from '@/lib/pictures';
import type { Car } from '@/lib/types';

/** Photos taken from close to the nose are nearly square. They stay below this height, in mm. */
const TALLEST = 2350;
interface Size { w: number; h: number }
function drawn(c: Car, pics?: CarPics): { size: Size; src?: string } {
  const L = c.L ?? 4700, H = c.H ?? 1680, p = pickPic(pics);
  if (!p) return { size: { w: L, h: H } };
  const h = Math.min(TALLEST, (L * p.h) / p.w);
  return { size: { w: (h * p.w) / p.h, h }, src: cutSrc(p.file, 's') };
}
export function LineUp({ cars, pics }: { cars: Car[]; pics: Record<string, CarPics> }) {
  const list = [...cars].filter((c) => c.status !== 'disc').sort((a, b) => (a.L ?? 0) - (b.L ?? 0));
  return (
    <div className="lineup stage" tabIndex={0} role="group" aria-label="All its cars, from the shortest to the longest. Scroll sideways to see more.">
      <ul>
        {list.map((c) => {
          const { size, src } = drawn(c, pics[c.id]);
          return (
            <li key={c.id} style={{ '--w': (size.w / 1000).toFixed(3), '--ar': (size.w / size.h).toFixed(3) } as React.CSSProperties}>
              <a href={carUrl(c.id)}>
                <span className="lu-car">{src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <Outline s={shapeOf(c)} />}</span>
                <strong>{nb(c.name)}</strong><small>{c.L ? `${(c.L / 1000).toFixed(2)} m` : 'Length not published'}</small>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
