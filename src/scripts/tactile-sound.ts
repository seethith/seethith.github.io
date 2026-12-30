// Zero-dependency Web Audio tactile micro-sound synthesizer (opt-in via data-sound="on").
export type TactileKind = 'tap' | 'toggle' | 'chime';

let ctx: AudioContext | null = null;
let initialized = false;

function getContext(): AudioContext | null {
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function isSoundEnabled() {
  return document.documentElement.dataset.sound === 'on';
}

export function playTactile(kind: TactileKind = 'tap', force = false) {
  if (!force && !isSoundEnabled()) return;
  const audio = getContext();
  if (!audio) return;
  try {
    const now = audio.currentTime;
    if (kind === 'chime') {
      const freqs = [784, 1174.66];
      freqs.forEach((freq, i) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.032);
        gain.gain.setValueAtTime(0.0001, now + i * 0.032);
        gain.gain.linearRampToValueAtTime(0.024, now + i * 0.032 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.032 + 0.22);
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start(now + i * 0.032);
        osc.stop(now + i * 0.032 + 0.24);
      });
      return;
    }
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    if (kind === 'toggle') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(310, now + 0.022);
      gain.gain.setValueAtTime(0.036, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.02);
      gain.gain.setValueAtTime(0.038, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
    }
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.034);
  } catch {
    /* Never block UI interaction if audio synthesis fails. */
  }
}

export function initTactileSounds() {
  if (initialized) return;
  initialized = true;
  window.addEventListener('tactile', event => {
    const detail = event instanceof CustomEvent ? event.detail : undefined;
    const kind: TactileKind = detail?.kind === 'toggle' || detail?.kind === 'chime' ? detail.kind : 'tap';
    playTactile(kind, Boolean(detail?.force));
  });
  document.addEventListener('click', event => {
    if (!isSoundEnabled() || !(event.target instanceof Element)) return;
    if (event.target.closest('.palette-apply-button')) {
      playTactile('chime');
      return;
    }
    if (event.target.closest('.mode-option,.accent-option,.wallpaper-option,.sakura-option,.appearance-index button,.cmdk-trigger,.cmdk-item')) {
      playTactile('toggle');
      return;
    }
    if (event.target.closest('.palette-swatches button,.palette-caption .icon-button,.music-play-button,.music-track,.music-record,.music-icon-button,.directory-button,.now-cell-music')) {
      playTactile('tap');
    }
  });
}
