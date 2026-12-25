import { Component, createRef, type ReactNode } from 'react';

interface Props {
  /** cars move to their new places when this changes, and only then */
  move: string;
  /** false while the page is still loading: nothing should fly around then */
  lively: () => boolean;
  /** go back to the top of the list after a change, if the visitor has scrolled past it */
  rewind: () => boolean;
  className?: string;
  children: ReactNode;
}
type Places = Map<string, { x: number; y: number; tag: string }>;
const EASE = 'cubic-bezier(0.3, 0.75, 0.25, 1)';

/**
 * Slides cars to their new places when the list changes. Only the ones on screen before or after are measured, so 256 cars cost no more than twelve.
 * The browser runs these animations by itself, away from the page's own work, and leaves nothing behind on the elements.
 */
export class Flip extends Component<Props> {
  box = createRef<HTMLDivElement>();
  running: Animation[] = [];
  onScreen(): [HTMLElement, DOMRect][] {
    const out: [HTMLElement, DOMRect][] = [], all = this.box.current?.querySelectorAll<HTMLElement>('[data-id]') ?? [];
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight + 80) break;
      if (r.bottom > -80) out.push([el, r]);
    }
    return out;
  }
  getSnapshotBeforeUpdate(prev: Props): Places | null {
    if (prev.move === this.props.move || !this.props.lively() || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    return new Map(this.onScreen().map(([el, r]) => [el.dataset.id!, { x: r.left, y: r.top, tag: el.tagName }]));
  }
  componentDidUpdate(prev: Props, _: unknown, before: Places | null) {
    if (prev.move === this.props.move) return;
    if (this.props.rewind()) {
      const top = this.box.current!.parentElement!.closest<HTMLElement>('.results')!.getBoundingClientRect().top;
      if (top < 0) scrollBy({ top, behavior: 'instant' });
    }
    if (!before) return;
    this.running.forEach((x) => x.cancel());
    this.running = this.onScreen().flatMap(([el, r], i) => {
      const old = before.get(el.dataset.id!), was = old?.tag === el.tagName ? old : undefined;
      if (!was) return el.animate([{ opacity: 0, transform: el.tagName === 'TR' ? 'none' : 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: EASE, delay: Math.min(i, 6) * 30, fill: 'backwards' });
      const x = was.x - r.left, y = was.y - r.top;
      return Math.abs(x) + Math.abs(y) < 2 ? [] : el.animate([{ transform: `translate(${x}px, ${y}px)`, zIndex: 1 }, { transform: 'none', zIndex: 1 }], { duration: 450, easing: EASE });
    });
  }
  render() { return <div ref={this.box} className={this.props.className}>{this.props.children}</div>; }
}
