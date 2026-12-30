// Flagship interactive motion: Chiaroscuro mouse-lamp, Dual-world edition & plate sync,
// Color Curtain live dye, Floating 35mm index preview, scroll progress ring, and cursor pill.
let dispose: (() => void) | undefined;
let currentMain: HTMLElement | null = null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

const customAccentKey = 'buluku-custom-accent';

type Pigment = { name: string; hex: string; light: boolean };

const curatedDrapes: Pigment[][] = [
  [
    { name: '藍鉄', hex: '#253C59', light: false },
    { name: '浅葱', hex: '#608998', light: false },
    { name: '白緑', hex: '#C6D2C2', light: true },
    { name: '鳥の子', hex: '#EFE0C6', light: true },
    { name: '鉛丹', hex: '#C96B52', light: false },
  ],
  [
    { name: '墨紫', hex: '#2D2638', light: false },
    { name: '藤灰', hex: '#6F617D', light: false },
    { name: '桜鼠', hex: '#C6ACB8', light: true },
    { name: '象牙', hex: '#EAE0D6', light: true },
    { name: '枯金', hex: '#B98C5E', light: false },
  ],
  [
    { name: '深松', hex: '#1B312B', light: false },
    { name: '青苔', hex: '#4B6B5B', light: false },
    { name: '柳染', hex: '#A8B99B', light: true },
    { name: '米絹', hex: '#EBE1CB', light: true },
    { name: '柿紅', hex: '#C45B40', light: false },
  ],
  [
    { name: '玄鉄', hex: '#1B2432', light: false },
    { name: '暮海', hex: '#415A77', light: false },
    { name: '薄雲', hex: '#94ABC0', light: true },
    { name: '霞暖', hex: '#E6C2A5', light: true },
    { name: '朱殷', hex: '#B83B2A', light: false },
  ],
];

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function applySiteAccent(hex: string | null) {
  const root = document.documentElement;
  if (!hex) {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-rgb');
    root.style.removeProperty('--on-accent');
    delete root.dataset.customAccent;
    try { sessionStorage.removeItem(customAccentKey); } catch {}
    window.dispatchEvent(new Event('appearancechange'));
    return;
  }
  const rgb = hexToRgb(hex);
  if (!rgb) return;
  const [r, g, b] = rgb;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  root.style.setProperty('--accent', hex);
  root.style.setProperty('--accent-rgb', `${r},${g},${b}`);
  root.style.setProperty('--on-accent', lum > 0.62 ? '#181a1f' : '#f4f0e8');
  root.dataset.customAccent = hex;
  try { sessionStorage.setItem(customAccentKey, hex); } catch {}
  window.dispatchEvent(new Event('appearancechange'));
}

export function disposePageMotion() {
  dispose?.();
  dispose = undefined;
  currentMain = null;
}

export function initPageMotion() {
  const main = document.querySelector<HTMLElement>('main');
  if (!main || currentMain === main) return;
  disposePageMotion();
  currentMain = main;
  const abort = new AbortController();
  const signal = abort.signal;
  const animations = new Set<Animation>();
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>('.site-header');
  const stageHero = main.querySelector<HTMLElement>('.stage-hero');
  const footerClock = document.querySelector<HTMLElement>('[data-footer-clock]');
  const footerFarewell = document.querySelector<HTMLElement>('[data-footer-farewell]');
  const scrollRing = document.querySelector<SVGGeometryElement>('[data-scroll-ring]');
  const cursorPill = document.querySelector<HTMLElement>('.cursor-pill');

  let scrollFrame = 0;
  let cursorFrame = 0;
  let lampFrame = 0;
  let previewFrame = 0;
  let clockTimer = 0;

  const ringLength = scrollRing?.getTotalLength ? scrollRing.getTotalLength() : 128;
  if (scrollRing) {
    scrollRing.style.strokeDasharray = `${ringLength}`;
    scrollRing.style.strokeDashoffset = `${ringLength}`;
  }

  // --- 1. Top-Right 1-Click Darkroom / Washi Edition Switcher ---
  const editionBtn = document.querySelector<HTMLButtonElement>('[data-edition-switch]');
  editionBtn?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('appearance-command', { detail: { type: 'toggle-theme', anchor: editionBtn } }));
    window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'toggle' } }));
  }, { signal });

  // --- 2. Chiaroscuro Interactive Mouse-Lamp in Darkroom Hero ---
  const darkHero = main.querySelector<HTMLElement>('[data-b-hero]');
  const lampCoords = main.querySelector<HTMLElement>('[data-b-coords]');
  let lx = 54, ly = 44, ltx = 54, lty = 44;
  root.style.setProperty('--lamp-x', '54%');
  root.style.setProperty('--lamp-y', '44%');
  const stepLamp = () => {
    lampFrame = 0;
    lx += (ltx - lx) * 0.14;
    ly += (lty - ly) * 0.14;
    root.style.setProperty('--lamp-x', `${lx.toFixed(2)}%`);
    root.style.setProperty('--lamp-y', `${ly.toFixed(2)}%`);
    if (Math.abs(ltx - lx) > 0.08 || Math.abs(lty - ly) > 0.08) {
      lampFrame = requestAnimationFrame(stepLamp);
    }
  };
  darkHero?.addEventListener('pointermove', event => {
    if (reduced.matches || !finePointer.matches || event.pointerType === 'touch') return;
    if (root.dataset.theme !== 'dark') return;
    const rect = darkHero.getBoundingClientRect();
    ltx = Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100));
    lty = Math.max(0, Math.min(100, (event.clientY - rect.top) / rect.height * 100));
    if (lampCoords) lampCoords.textContent = `${Math.round(ltx)}% · ${Math.round(lty)}%`;
    if (!lampFrame) lampFrame = requestAnimationFrame(stepLamp);
  }, { passive: true, signal });

  // --- 4. Live Clock & Farewell ---
  const syncClock = () => {
    const now = new Date();
    const hour = now.getHours();
    const hh = String(hour).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    if (footerClock) footerClock.textContent = `${hh}:${mm}`;
    if (footerFarewell) {
      footerFarewell.textContent = hour >= 5 && hour < 11 ? '清晨的海风，正吹散薄雾。'
        : hour >= 11 && hour < 17 ? '午后晴朗，适合慢慢做点小东西。'
        : hour >= 17 && hour < 21 ? '愿此刻的晚风，也刚好温柔。'
        : '夜深了，记得早点休息。';
    }
  };
  syncClock();
  clockTimer = window.setInterval(syncClock, 30000);

  // --- 5. Full-Width Color Curtain (Copy & Live Site Accent Dye) ---
  const curtainRoot = main.querySelector<HTMLElement>('[data-color-curtain]');
  if (curtainRoot) {
    const drapesEl = curtainRoot.querySelector<HTMLElement>('[data-curtain-drapes]');
    const msgEl = curtainRoot.querySelector<HTMLElement>('[data-curtain-msg]');
    const rollBtn = curtainRoot.querySelector<HTMLButtonElement>('[data-curtain-roll]');
    const resetBtn = curtainRoot.querySelector<HTMLButtonElement>('[data-curtain-reset]');
    let drapeSetIndex = 0;

    const syncResetVisibility = () => {
      if (resetBtn) resetBtn.hidden = !root.dataset.customAccent;
    };
    syncResetVisibility();
    window.addEventListener('appearancechange', syncResetVisibility, { signal });

    const bindDrapes = () => {
      drapesEl?.querySelectorAll<HTMLButtonElement>('.f-drape').forEach(btn => {
        btn.addEventListener('click', async () => {
          const hex = btn.dataset.hex;
          const name = btn.dataset.name ?? '';
          if (!hex) return;
          applySiteAccent(hex);
          window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'chime' } }));
          try { await navigator.clipboard.writeText(hex); } catch {}
          if (msgEl) msgEl.textContent = `已复制「${name}」${hex} · 已试作全站强调色`;
        }, { signal });
      });
    };
    bindDrapes();

    rollBtn?.addEventListener('click', () => {
      drapeSetIndex = (drapeSetIndex + 1) % curatedDrapes.length;
      const next = curatedDrapes[drapeSetIndex]!;
      if (drapesEl) {
        drapesEl.innerHTML = next.map(item =>
          `<button type="button" class="f-drape${item.light ? ' f-drape-light' : ''}" style="--drape:${item.hex}" data-hex="${item.hex}" data-name="${item.name}"><span class="f-drape-name">${item.name}</span><span class="f-drape-hex mono">${item.hex}</span></button>`
        ).join('');
        bindDrapes();
      }
      window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'tap' } }));
      if (msgEl) msgEl.textContent = '已切换和色幕布 · 点击任意色带微染全站';
    }, { signal });

    resetBtn?.addEventListener('click', () => {
      applySiteAccent(null);
      window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'toggle' } }));
      if (msgEl) msgEl.textContent = '已恢复默认强调色';
    }, { signal });
  }

  // --- 5. Right-Rail Ex Libris Double-Layer Specimen Card (Y-Axis Only, Never Obscures Titles) ---
  const indexList = main.querySelector<HTMLElement>('[data-float-index]');
  const exCard = main.querySelector<HTMLElement>('[data-exlibris-card]');
  const exPlates = [...(exCard?.querySelectorAll<HTMLElement>('[data-exlibris-plate]') ?? [])];
  const exCode = exCard?.querySelector<HTMLElement>('[data-exlibris-code]');
  const exTitle = exCard?.querySelector<HTMLElement>('[data-exlibris-title]');
  const exDesc = exCard?.querySelector<HTMLElement>('[data-exlibris-desc]');
  const exFoot = exCard?.querySelector<HTMLElement>('[data-exlibris-foot]');
  let exY = 0, exTargetY = 0, exVis = false;
  const hidePreview = () => {
    exVis = false;
    cancelAnimationFrame(previewFrame);
    previewFrame = 0;
    exCard?.removeAttribute('data-show');
  };
  const stepPreview = () => {
    previewFrame = 0;
    if (!exCard || !exVis) return;
    exY += (exTargetY - exY) * 0.18;
    exCard.style.transform = `translate3d(0, ${exY.toFixed(1)}px, 0)`;
    if (Math.abs(exTargetY - exY) > 0.35) {
      previewFrame = requestAnimationFrame(stepPreview);
    }
  };
  if (indexList && exCard) {
    indexList.querySelectorAll<HTMLLIElement>('li').forEach(li => {
      const activateRow = () => {
        if (reduced.matches || !finePointer.matches) return;
        const id = li.dataset.exId ?? 'github';
        exPlates.forEach(plate => {
          plate.toggleAttribute('data-active', plate.dataset.exlibrisPlate === id);
        });
        if (exCode) exCode.textContent = li.dataset.exCode ?? '';
        if (exTitle) exTitle.textContent = li.dataset.exTitle ?? '';
        if (exDesc) exDesc.textContent = li.dataset.exDesc ?? '';
        if (exFoot) exFoot.textContent = li.dataset.exFoot ?? '';

        const stageRect = indexList.getBoundingClientRect();
        const rowRect = li.getBoundingClientRect();
        const cardH = exCard.offsetHeight || 256;
        const rowCenter = rowRect.top - stageRect.top + rowRect.height / 2;
        const maxY = Math.max(0, stageRect.height - cardH);
        exTargetY = Math.max(-16, Math.min(maxY + 16, rowCenter - cardH / 2));

        if (!exVis) {
          exY = exTargetY;
          exCard.style.transform = `translate3d(0, ${exY.toFixed(1)}px, 0)`;
        }
        exVis = true;
        exCard.setAttribute('data-show', '');
        if (!previewFrame) previewFrame = requestAnimationFrame(stepPreview);
      };
      li.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        activateRow();
      }, { signal });
    });
    indexList.addEventListener('pointerleave', hidePreview, { signal });
  }

  // --- 7. Contextual Monitor Cursor Tag ---
  let curX = 0, curY = 0, tgtX = 0, tgtY = 0, pillVisible = false;
  const hideCursorPill = () => {
    pillVisible = false;
    cancelAnimationFrame(cursorFrame);
    cursorFrame = 0;
    cursorPill?.removeAttribute('data-show');
  };
  const stepCursorPill = () => {
    cursorFrame = 0;
    if (!cursorPill || !pillVisible) return;
    curX += (tgtX - curX) * 0.22;
    curY += (tgtY - curY) * 0.22;
    cursorPill.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
    if (Math.abs(tgtX - curX) > 0.3 || Math.abs(tgtY - curY) > 0.3) {
      cursorFrame = requestAnimationFrame(stepCursorPill);
    }
  };
  if (cursorPill) {
    document.addEventListener('pointermove', event => {
      if (reduced.matches || !finePointer.matches || event.pointerType === 'touch') {
        if (pillVisible) hideCursorPill();
        return;
      }
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-cursor]') : null;
      const label = target?.dataset.cursor;
      if (!label) {
        if (pillVisible) hideCursorPill();
        return;
      }
      tgtX = event.clientX + 16;
      tgtY = event.clientY + 16;
      if (!pillVisible) {
        curX = tgtX; curY = tgtY; pillVisible = true;
        cursorPill.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
        cursorPill.setAttribute('data-show', '');
      }
      if (cursorPill.textContent !== label) cursorPill.textContent = label;
      if (!cursorFrame) cursorFrame = requestAnimationFrame(stepCursorPill);
    }, { passive: true, signal });
    document.addEventListener('pointerleave', hideCursorPill, { signal });
    window.addEventListener('blur', hideCursorPill, { signal });
  }

  // --- 8. Scroll State & Square Perimeter Scroll Ring ---
  const updateScroll = () => {
    scrollFrame = 0;
    const y = window.scrollY;
    header?.toggleAttribute('data-scrolled', y > 24);
    stageHero?.toggleAttribute('data-scrolled', y > 36);
    if (scrollRing) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, y / maxScroll));
      scrollRing.style.strokeDashoffset = `${ringLength * (1 - ratio)}`;
    }
  };
  updateScroll();
  const scheduleScroll = () => {
    if (pillVisible) hideCursorPill();
    if (exVis) hidePreview();
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  };
  window.addEventListener('scroll', scheduleScroll, { passive: true, signal });
  window.addEventListener('resize', scheduleScroll, { passive: true, signal });

  // --- 9. Subtle Reveal Animations ---
  function reveal(element: HTMLElement) {
    if (reduced.matches || root.hasAttribute('data-route-moving')) return;
    const animation = element.animate([
      { opacity: 0, transform: 'translateY(18px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], {
      duration: 600,
      delay: Math.min(Number(element.dataset.delay) || 0, 220),
      easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both',
    });
    animations.add(animation);
    animation.onfinish = () => { animation.cancel(); animations.delete(animation); };
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      reveal(entry.target as HTMLElement);
    }
  }, { threshold: 0.08 });
  if (!reduced.matches) {
    main.querySelectorAll<HTMLElement>('[data-reveal]').forEach(el => observer.observe(el));
    main.querySelectorAll<HTMLElement>('.article-index h1,.article-header,.lab-heading').forEach(el => observer.observe(el));
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    hideCursorPill();
    hidePreview();
    for (const animation of animations) animation.finish();
  }, { signal });
  finePointer.addEventListener('change', () => { hideCursorPill(); hidePreview(); }, { signal });

  dispose = () => {
    abort.abort();
    observer.disconnect();
    hideCursorPill();
    hidePreview();
    cancelAnimationFrame(scrollFrame);
    cancelAnimationFrame(lampFrame);
    window.clearInterval(clockTimer);
    animations.forEach(animation => animation.cancel());
  };
}

reduced.addEventListener('change', () => { disposePageMotion(); initPageMotion(); });
window.addEventListener('pagehide', disposePageMotion);
window.addEventListener('pageshow', initPageMotion);
