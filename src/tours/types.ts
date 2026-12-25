import type { ReactNode } from 'react';
import type { Loaded } from '@/stores';

export type TourId = 'home' | 'find' | 'cars' | 'car' | 'compare' | 'price-check' | 'costs' | 'brands' | 'guide' | 'new' | 'scores';
export type Word = [text: string, start: number, end: number];
export interface TourLine { scene: string; start: number; end: number; words: Word[] }
export interface TourTiming { duration: number; lines: TourLine[] }

export interface Clock {
  /** when a line starts being spoken */
  start: (scene: string) => number;
  end: (scene: string) => number;
  /** when a word is spoken: word('score', 'hundred') */
  word: (scene: string, word: string, nth?: number) => number;
  duration: number;
}
export interface PlayTools {
  tl: gsap.core.Timeline;
  /** finds elements inside the stage */
  q: <T extends Element = HTMLElement>(selector: string) => T[];
  /** the stage itself */
  root: HTMLElement;
  clock: Clock;
  tall: boolean;
}
/**
 * One intro. "view" draws everything that will ever be on the stage; "play" adds the movements to a timeline.
 * The timeline is driven by the voice recording, so it can be paused, skipped through and rendered frame by frame.
 * That is why nothing here may move by itself: no CSS animations, no timers.
 */
export interface TourScene {
  view: (p: { tall: boolean; data: Loaded }) => ReactNode;
  play: (p: PlayTools) => void;
}
