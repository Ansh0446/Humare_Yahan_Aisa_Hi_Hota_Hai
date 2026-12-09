import { replay } from './engine/innings';
import { computeResult } from './engine/result';
import type { BallEv, Ev, MatchConfig } from './engine/types';

export type SoundName = 'six' | 'bowled' | 'runout' | 'wicket' | 'swap' | 'win';
const FILES: Record<SoundName, string> = { six: '/sounds/six.mp3', bowled: '/sounds/bowled.mp3', runout: '/sounds/runout.mp3', wicket: '/sounds/wicket.mp3', swap: '/sounds/swap.mp3', win: '/sounds/win.mp3' };

let ctx: AudioContext | null = null;
let current: { src: AudioBufferSourceNode; name: SoundName } | null = null;
/** The match-win celebration waits for whatever is playing instead of talking over it. */
let queuedWin = false;
const buffers = new Map<SoundName, AudioBuffer>();
const loading = new Map<SoundName, Promise<void>>();

const getCtx = () => {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
};

const load = (name: SoundName) => {
  const c = getCtx();
  if (!c) return Promise.resolve();
  let p = loading.get(name);
  if (!p) {
    p = fetch(FILES[name])
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('missing sound'))))
      .then((buf) => c.decodeAudioData(buf))
      .then((b) => void buffers.set(name, b))
      .catch(() => void loading.delete(name));
    loading.set(name, p);
  }
  return p;
};

/** Fetch the clips once (they get cached by the service worker, so they also work offline). */
export const preloadSounds = () => {
  (Object.keys(FILES) as SoundName[]).forEach((n) => void load(n));
};

/** Browsers only allow audio after a tap, so unlock the context on the first one. */
export const unlockSound = () => {
  const c = getCtx();
  if (c && c.state === 'suspended') void c.resume();
};

function start(c: AudioContext, name: SoundName, buf: AudioBuffer) {
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(c.destination);
  src.onended = () => {
    if (current?.src !== src) return; // it was replaced, not finished
    current = null;
    if (queuedWin) {
      queuedWin = false;
      playSound('win');
    }
  };
  src.start();
  current = { src, name };
}

const stopCurrent = () => {
  if (!current) return;
  current.src.onended = null;
  try {
    current.src.stop();
  } catch {
    /* already stopped */
  }
  current = null;
};

/**
 * Ball sounds and swap replace each other, so they never stack. The win celebration never cuts a sound off:
 * if something is still playing it starts right after it, and a new ball (e.g. after an undo) cancels it.
 */
export function playSound(name: SoundName) {
  const c = getCtx();
  if (!c) return;
  unlockSound();
  const go = () => {
    const buf = buffers.get(name);
    if (!buf) return;
    if (name === 'win') {
      if (current?.name === 'win') return; // already celebrating
      if (current) {
        queuedWin = true;
        return;
      }
      start(c, name, buf);
      return;
    }
    queuedWin = false;
    stopCurrent();
    start(c, name, buf);
  };
  if (buffers.has(name)) go();
  else void load(name).then(go);
}

/** True when these events end the match with a winner (a tie or no-result gets no celebration). */
export function winDecided(cfg: MatchConfig, events: Ev[]): boolean {
  if (cfg.noResult) return false;
  const r = computeResult(cfg, replay(cfg, events));
  return r.done && r.winner !== 'tie';
}

/** Which clip a freshly recorded ball deserves, if any. */
export function soundForBall(ev: BallEv): SoundName | null {
  if (ev.wicket) return ev.wicket.type === 'Bowled' ? 'bowled' : ev.wicket.type === 'Run out' ? 'runout' : 'wicket';
  if ((ev.kind === 'run' || ev.kind === 'nb') && ev.runs === 6) return 'six';
  return null;
}
