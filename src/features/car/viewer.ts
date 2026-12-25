/** The full-screen photo viewer. PhotoSwipe is only downloaded when somebody opens a photo. */
import { photoSrc } from '@/lib/pictures';
import { shotLabel, standWords, type Shot } from './angles';

export async function openViewer(shots: Shot[], index: number, name: string, onMove: (i: number) => void) {
  const [{ default: PhotoSwipe }] = await Promise.all([import('photoswipe'), import('photoswipe/style.css')]);
  const box = new PhotoSwipe({
    dataSource: shots.map((s) => ({ src: photoSrc(s.photo.file), msrc: photoSrc(s.photo.file, 's'), w: s.photo.w, h: s.photo.h, alt: `${name}, ${shotLabel(s).toLowerCase()}` })),
    index, bgOpacity: 1, wheelToZoom: true, loop: shots.length > 2, showHideAnimationType: 'fade', secondaryZoomLevel: 2, maxZoomLevel: 4,
    paddingFn: (v) => (v.x > 700 ? { top: 56, bottom: 104, left: 80, right: 80 } : { top: 56, bottom: 128, left: 0, right: 0 }),
    closeTitle: 'Close', zoomTitle: 'Zoom', arrowPrevTitle: 'Previous photo', arrowNextTitle: 'Next photo', errorMsg: 'This photo did not load.',
  });
  box.on('uiRegister', () => {
    box.ui?.registerElement({
      name: 'words', order: 9, isButton: false, appendTo: 'root',
      onInit: (el) => {
        const link = (text: string, href?: string) => {
          if (!href) return document.createTextNode(text);
          const a = document.createElement('a');
          a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
          return a;
        };
        const draw = () => {
          const s = shots[box.currIndex], p = s?.photo;
          if (!p) return;
          const top = document.createElement('strong'), credit = document.createElement('span');
          top.textContent = `${name}. ${shotLabel(s)}${s.of > 1 ? `, ${s.n + 1} of ${s.of}` : ''}. ${s.group === 'details' ? '' : `${standWords(p)}.`}`.trim();
          credit.append('Photo: ', link(p.author, p.source), ', ', link(p.license, p.license_url), ', ', link('see the original', p.source), '.');
          el.replaceChildren(top, credit);
          if (p.note) { const n = document.createElement('span'); n.textContent = p.note; el.append(n); }
        };
        el.setAttribute('aria-live', 'polite');
        box.on('change', draw);
        draw();
      },
    });
  });
  box.on('change', () => onMove(box.currIndex));
  box.init();
}
