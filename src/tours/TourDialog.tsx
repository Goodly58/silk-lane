/**
 * The page intro: a short voiced film drawn live in the page.
 * It uses the visitor's own light or dark theme, stays sharp at any size, and its captions light up word by word.
 */
import { useStore } from '@nanostores/react';
import gsap from 'gsap';
import { Captions, FileText, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFocusBack } from '@/components/focus';
import { url } from '@/lib/pictures';
import { loadCars, type Loaded } from '@/stores';
import { captionsFor, clockFor, SCRIPTS, TIMINGS } from './clock';
import { blendColours } from './kit';
import { scenes } from './scenes';
import { $tours } from './store';
import type { TourId, TourScene } from './types';
import './tour.css';
import './film.css';

const SPEEDS = [1, 1.25, 0.8];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function TourDialog({ id, onClose }: { id: TourId; onClose: () => void }) {
  const { title, lines } = SCRIPTS[id];
  const { duration, lines: timed } = TIMINGS[id];
  const prefs = useStore($tours), focusBack = useFocusBack();
  const calm = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [film, setFilm] = useState<{ scene: TourScene; data: Loaded } | null>(null);
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(0);
  const scene = film?.scene ?? null;
  const [tall, setTall] = useState(() => matchMedia('(max-width: 639px)').matches);
  const [playing, setPlaying] = useState(false);
  const [silent, setSilent] = useState(!prefs.sound);
  const [blocked, setBlocked] = useState(false);
  const [done, setDone] = useState(false);
  const [speed, setSpeed] = useState(0);
  const [showText, setShowText] = useState(calm);
  const [captionsOn, setCaptionsOn] = useState(true);

  const audio = useRef<HTMLAudioElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const time = useRef(0);
  const bar = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const captions = useMemo(() => captionsFor(id, tall ? 30 : 44), [id, tall]);

  // Once opened, an intro counts as seen, however soon it is closed.
  useEffect(() => { const t = $tours.get(); if (!t.seen.includes(id)) $tours.set({ ...t, seen: [...t.seen, id] }); }, [id]);
  useEffect(() => {
    let on = true;
    Promise.all([scenes[id](), loadCars(), document.fonts.ready]).then(([m, data]) => on && setFilm({ scene: m.default, data })).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, [id]);
  // Movements are measured in pixels, so they are worked out again when the window changes size.
  useEffect(() => {
    if (!stage.current) return;
    let timer: ReturnType<typeof setTimeout>;
    const ro = new ResizeObserver(([e]) => { clearTimeout(timer); timer = setTimeout(() => setWidth(Math.round(e.contentRect.width)), 120); });
    ro.observe(stage.current);
    return () => { ro.disconnect(); clearTimeout(timer); };
  }, []);
  useEffect(() => {
    const mq = matchMedia('(max-width: 639px)');
    const on = () => setTall(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  /** Shows everything as it should be at time t: picture, captions and progress. */
  const [cap, setCap] = useState<[number, number]>([0, -1]);
  const show = useCallback((t: number) => {
    time.current = t;
    tl.current?.time(Math.min(t, duration - 0.001));
    bar.current?.style.setProperty('--at', String(t / duration));
    if (slider.current) slider.current.value = String(t);
    if (label.current) label.current.textContent = `${mmss(t)} / ${mmss(duration)}`;
    let c = captions.findIndex((x) => t < x.end);
    if (c < 0) c = captions.length - 1;
    let w = -1;
    captions[c].words.forEach((x, i) => { if (t >= x[1] - 0.04) w = i; });
    setCap((p) => (p[0] === c && p[1] === w ? p : [c, w]));
  }, [captions, duration]);

  // Build the timeline once the scene is on the page, and again if the shape changes.
  useLayoutEffect(() => {
    if (!scene || !stage.current) return;
    const root = stage.current;
    const film = root.querySelector<HTMLElement>('.film');
    if (film) {   // start every build from the scene's first colour, not from where the last one stopped
      film.removeAttribute('data-h');
      film.dataset.tint ??= `${film.style.getPropertyValue('--h')}|${film.style.getPropertyValue('--c')}`;
      const [h, c] = film.dataset.tint.split('|');
      if (h) { film.style.setProperty('--h', h); film.style.setProperty('--c', c); }
    }
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ paused: true });
      scene.play({ tl: t, q: <T extends Element>(s: string) => Array.from(root.querySelectorAll<T>(s)), root, clock: clockFor(id), tall });
      blendColours(t);
      t.set({}, {}, duration);
      tl.current = t;
    }, root);
    show(time.current);
    return () => { ctx.revert(); tl.current = null; };
  }, [scene, tall, width, id, duration, show]);

  const play = useCallback(async () => {
    const a = audio.current;
    if (!a) return;
    if (time.current >= duration - 0.1) { a.currentTime = 0; show(0); }
    setDone(false);
    try { await a.play(); setPlaying(true); } catch {
      // Browsers only allow sound after a tap, so start silently and offer the sound.
      a.muted = true; setSilent(true); setBlocked(true);
      try { await a.play(); setPlaying(true); } catch { setPlaying(false); }
    }
  }, [duration, show]);
  const pause = useCallback(() => { audio.current?.pause(); setPlaying(false); }, []);
  const seek = useCallback((t: number) => {
    const v = Math.max(0, Math.min(duration - 0.05, t));
    if (audio.current) audio.current.currentTime = v;
    setDone(false);
    show(v);
  }, [duration, show]);

  // It starts by itself once. Turning the phone or changing the window must not start a paused film again.
  const started = useRef(false);
  useEffect(() => { if (scene && !calm && !started.current) { started.current = true; void play(); } }, [scene, calm, play]);
  useEffect(() => { if (audio.current) audio.current.muted = silent; }, [silent]);
  useEffect(() => { if (audio.current) audio.current.playbackRate = SPEEDS[speed]; }, [speed]);

  // The recording is the clock. Between its updates we count ourselves, so movement stays smooth.
  useEffect(() => {
    if (!playing) return;
    let raf = 0, lastAudio = -1, at = performance.now();
    const step = (now: number) => {
      const a = audio.current;
      if (!a) return;
      if (a.currentTime !== lastAudio) { lastAudio = a.currentTime; at = now; }
      const t = lastAudio + Math.min(0.25, ((now - at) / 1000) * a.playbackRate);
      show(Math.min(t, duration));
      if (a.ended || t >= duration) { setPlaying(false); setDone(true); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration, show]);

  const turnOnSound = () => {
    setSilent(false); setBlocked(false);
    $tours.set({ ...$tours.get(), sound: true });
    if (audio.current) audio.current.muted = false;
    if (time.current < 8) seek(0);
    void play();
  };
  const keys = (e: React.KeyboardEvent) => {
    const onControl = (e.target as HTMLElement).closest('button, input, a');
    if (e.key === ' ' && !onControl) { e.preventDefault(); if (playing) pause(); else void play(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); seek(time.current + 3); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); seek(time.current - 3); }
    if (e.key === 'm') { if (silent) turnOnSound(); else setSilent(true); }
  };
  // Lets our own script render the film frame by frame for the README.
  useEffect(() => { if (scene) (window as unknown as { __tour?: unknown }).__tour = { seek: (t: number) => { pause(); if (audio.current) audio.current.currentTime = t; show(t); }, duration }; }, [scene, duration, pause, show]);

  const c = captions[Math.min(cap[0], captions.length - 1)]; // a wider window has fewer, longer captions
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="tour-overlay" />
        <Dialog.Content className="tour" onKeyDown={keys} aria-describedby={undefined} onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }} onCloseAutoFocus={focusBack}>
          <header className="tour-head">
            <Dialog.Title className="tour-title">{title}</Dialog.Title>
            <Dialog.Close className="tour-icon" aria-label="Close the intro"><X size={20} /></Dialog.Close>
          </header>

          <div className="tour-screen" onClick={() => (playing ? pause() : void play())}>
            <div ref={stage} className="tour-stage" data-shape={tall ? 'tall' : 'wide'} aria-hidden="true">
              {film?.scene.view({ tall, data: film.data })}
            </div>
            {failed && <p className="tour-failed">The film did not load. You can still read it below.</p>}
            {!playing && scene && (
              <button type="button" className="tour-big" onClick={(e) => { e.stopPropagation(); void play(); }} aria-label={done ? 'Watch again' : 'Play'}>
                {done ? <RotateCcw size={30} /> : <Play size={34} />}
              </button>
            )}
            {blocked && silent && playing && (
              <button type="button" className="tour-sound" onClick={(e) => { e.stopPropagation(); turnOnSound(); }}><Volume2 size={18} /> Turn on the sound</button>
            )}
          </div>

          <div className="tour-caption" data-off={!captionsOn || undefined} aria-hidden="true">
            {captionsOn && (
              <p key={cap[0]}>
                {c.words.map((w, i) => <span key={i} data-state={i === cap[1] ? 'now' : i < cap[1] ? 'said' : 'next'}>{w[0]} </span>)}
              </p>
            )}
          </div>

          <div className="tour-controls">
            <button type="button" className="tour-icon" onClick={() => (playing ? pause() : void play())} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={20} /> : <Play size={20} />}</button>
            <div ref={bar} className="tour-bar">
              <div className="tour-parts" aria-hidden="true">
                {timed.map((l, i) => {
                  const from = i ? l.start / duration : 0, to = i + 1 < timed.length ? timed[i + 1].start / duration : 1;
                  return <i key={l.scene} style={{ '--from': from, '--to': to } as React.CSSProperties} />;
                })}
              </div>
              <input ref={slider} type="range" min={0} max={duration} step={0.1} defaultValue={0} aria-label="Position in the intro" onChange={(e) => seek(Number(e.target.value))} />
            </div>
            <span ref={label} className="tour-time">0:00 / {mmss(duration)}</span>
            <button type="button" className="tour-icon" onClick={() => (silent ? turnOnSound() : (setSilent(true), $tours.set({ ...$tours.get(), sound: false })))} aria-label={silent ? 'Turn the sound on' : 'Turn the sound off'}>{silent ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>
            <button type="button" className="tour-icon" aria-pressed={captionsOn} onClick={() => setCaptionsOn((v) => !v)} aria-label="Captions"><Captions size={20} /></button>
            <button type="button" className="tour-icon tour-speed" onClick={() => setSpeed((s) => (s + 1) % SPEEDS.length)} aria-label={`Speed ${SPEEDS[speed]}`}>{SPEEDS[speed]}x</button>
            <button type="button" className="tour-icon" aria-pressed={showText} onClick={() => setShowText((v) => !v)} aria-label="Read the text instead"><FileText size={20} /></button>
          </div>

          {(showText || failed) && (
            <ol className="tour-text">
              {lines.map((l, i) => <li key={l.scene}><button type="button" onClick={() => { seek(timed[i].start); void play(); }}>{l.text}</button></li>)}
            </ol>
          )}

          <footer className="tour-foot">
            <label className="tour-stop"><input type="checkbox" checked={prefs.off} onChange={(e) => $tours.set({ ...$tours.get(), off: e.target.checked })} /> Don't show intros on other pages</label>
            <Dialog.Close className="tour-go">{done ? "Let's go" : 'Skip'}</Dialog.Close>
          </footer>
          <audio ref={audio} src={url(`/tours/${id}.m4a`)} preload="auto" onEnded={() => { show(duration); setPlaying(false); setDone(true); }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
