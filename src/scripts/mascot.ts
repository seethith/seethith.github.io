import type { Live2DRenderer } from './live2d-renderer';

let corePromise: Promise<void> | undefined;
function loadCore() {
  if ('Live2DCubismCore' in window) return Promise.resolve();
  if (!corePromise) {
    corePromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/live2d/live2dcubismcore.min.js';
      script.async = true;
      const timeout = setTimeout(() => fail(), 20000);
      const fail = () => {
        clearTimeout(timeout);
        script.remove();
        corePromise = undefined;
        reject(new Error('Live2D Core could not load'));
      };
      script.onload = () => { clearTimeout(timeout); resolve(); };
      script.onerror = fail;
      document.head.append(script);
    });
  }
  return corePromise;
}

export function initMascot(mascot: HTMLElement) {
  const find = <T extends Element>(selector: string) => mascot.querySelector<T>(selector)!;
  const stage = find<HTMLElement>('.mascot-stage');
  const desktopHost = find<HTMLElement>('.mascot-desktop-host');
  const mobileHost = find<HTMLElement>('.mascot-mobile-host');
  const dialog = find<HTMLDialogElement>('.mascot-dialog');
  const launcher = find<HTMLButtonElement>('.mascot-launcher');
  const character = find<HTMLButtonElement>('.mascot-character');
  const canvas = find<HTMLCanvasElement>('.mascot-canvas');
  const bubble = find<HTMLParagraphElement>('.mascot-bubble');
  const loading = find<HTMLElement>('.mascot-loading');
  const loadingText = find<HTMLElement>('.mascot-loading-text');
  const retry = find<HTMLButtonElement>('.mascot-retry');
  const stageViewport = matchMedia('(min-width: 360px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const greetings = ['你好呀。', '左边可以听歌 ♪', '慢慢逛。'];
  let renderer: Live2DRenderer | undefined;
  let pending: Promise<void> | undefined;
  let failed = false;
  let greeting = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let slot: HTMLElement | null = null;
  let stageInView = false;
  let stageObserver: IntersectionObserver | undefined;
  let pageReady = false;
  let switchingPage = false;
  let lastTheme = document.documentElement.dataset.theme;
  let lastWallpaper = document.documentElement.dataset.wallpaper;
  let lastCustomAccent = document.documentElement.dataset.customAccent;
  let lastPlaying = false;
  let lastTrackTitle = '';
  const enabled = () => document.documentElement.dataset.mascot === 'on';
  const onStage = () => !!slot && stageInView && stageViewport.matches && !dialog.open && !switchingPage;
  const visible = () => pageReady && enabled() && (onStage() || dialog.open) && !document.hidden && !switchingPage;

  function findStage() {
    stageObserver?.disconnect();
    slot = document.querySelector<HTMLElement>('.stage-mascot-slot');
    stageInView = false;
    if (slot) {
      const rect = slot.getBoundingClientRect();
      stageInView = rect.width > 0 && rect.bottom > 88 && rect.top < innerHeight;
      stageObserver = new IntersectionObserver(([entry]) => {
        stageInView = !!entry?.isIntersecting;
        sync();
      }, { rootMargin: '-88px 0px 0px 0px', threshold: 0 });
      stageObserver.observe(slot);
    }
    sync();
  }

  function dismissBubble() {
    clearTimeout(timer);
    bubble.hidden = true;
    bubble.textContent = '';
  }

  async function ensureLoaded() {
    if (renderer || pending || failed || !visible()) return pending;
    loading.hidden = false;
    loadingText.textContent = '正在准备看板娘…';
    retry.hidden = true;
    mascot.dataset.state = 'loading';
    pending = (async () => {
      try {
        await loadCore();
        const { createLive2D } = await import('./live2d-renderer');
        renderer = await createLive2D(canvas);
        loading.hidden = true;
        character.disabled = false;
        mascot.dataset.state = 'ready';
        renderer.resize();
        renderer.setActive(visible(), reducedMotion.matches);
      } catch (error) {
        failed = true;
        mascot.dataset.state = 'error';
        loadingText.textContent = '看板娘暂时没能加载';
        retry.hidden = false;
        console.warn('Live2D mascot unavailable:', error);
      } finally { pending = undefined; }
    })();
    return pending;
  }

  function sync() {
    if (!enabled()) {
      if (dialog.open) dialog.close();
      dismissBubble();
    }
    const host = dialog.open ? mobileHost : onStage() && enabled() ? slot! : desktopHost;
    if (stage.parentElement !== host) host.append(stage);
    mascot.dataset.presentation = onStage() ? 'stage' : 'compact';
    if (renderer) {
      renderer.resize();
      renderer.setActive(visible(), reducedMotion.matches);
    } else void ensureLoaded();
    mascot.dataset.paused = String(!visible() || reducedMotion.matches);
  }

  function say(text: string, animate = false, duration = 3600) {
    if (!visible() || !renderer) return;
    dismissBubble();
    bubble.textContent = text;
    bubble.hidden = false;
    if (animate && !reducedMotion.matches) renderer.greet();
    timer = setTimeout(dismissBubble, duration);
  }

  function greet() {
    dismissBubble();
    bubble.textContent = greetings[greeting++ % greetings.length] ?? '你好呀。';
    bubble.hidden = false;
    if (!reducedMotion.matches) renderer?.greet();
    timer = setTimeout(dismissBubble, 3500);
  }
  character.addEventListener('click', greet);
  character.addEventListener('keydown', event => {
    if (!renderer || reducedMotion.matches || !visible()) return;
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 0.7], ArrowDown: [0, -0.7], Home: [0, 0],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    renderer.look(...direction);
  });
  mascot.querySelectorAll('.mascot-close').forEach(button => button.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('mascotchange', { detail: false }));
    sync();
    document.querySelector<HTMLElement>('.appearance-toggle')?.focus({ preventScroll: true });
  }));
  launcher.addEventListener('click', () => { dialog.showModal(); sync(); });
  find<HTMLButtonElement>('.mascot-minimize').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { dismissBubble(); sync(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  retry.addEventListener('click', () => { failed = false; void ensureLoaded(); });

  // A gently clamped target keeps eyes and head moving naturally across the page.
  document.addEventListener('pointermove', event => {
    if (!renderer || !visible() || reducedMotion.matches || event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect();
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));
    const center = rect.left + rect.width / 2;
    const reach = event.clientX < center ? Math.max(center * 0.75, 240) : Math.max(innerWidth - center, 80);
    renderer.look(clamp((event.clientX - center) / reach),
      clamp((rect.top + rect.height * 0.35 - event.clientY) / (innerHeight * 0.65)));
  }, { passive: true });
  document.addEventListener('pointerleave', () => renderer?.look(0, 0));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') dismissBubble(); });
  document.addEventListener('pointerdown', event => {
    if (event.target instanceof Node && !mascot.contains(event.target) && !stage.contains(event.target)) dismissBubble();
  });
  document.addEventListener('astro:before-swap', () => {
    switchingPage = true;
    stageObserver?.disconnect();
    if (dialog.open) dialog.close();
    dismissBubble();
    // Return the same canvas to the persistent root before Astro removes the hero.
    desktopHost.append(stage);
    renderer?.setActive(false, reducedMotion.matches);
  });
  document.addEventListener('astro:after-swap', () => { switchingPage = false; findStage(); });
  window.addEventListener('appearancechange', () => {
    sync();
    const nextTheme = document.documentElement.dataset.theme;
    const nextWallpaper = document.documentElement.dataset.wallpaper;
    const nextCustomAccent = document.documentElement.dataset.customAccent;
    if (pageReady && visible() && renderer) {
      if (nextCustomAccent && nextCustomAccent !== lastCustomAccent) {
        say('换上了新的主题色，眼光不错哦。', true, 3600);
      } else if (nextTheme && nextTheme !== lastTheme) {
        say(nextTheme === 'dark' ? '夜色降临了，开盏小灯吧。' : '天亮啦，空气清透起来了。', false, 3600);
      } else if (nextWallpaper && nextWallpaper !== lastWallpaper) {
        const line = nextWallpaper === 'ink' ? '黑白线条的世界，我也安静下来了。'
          : nextWallpaper === 'glow' ? '柔光渐变很舒服呢。'
          : '界面变得好清爽呀。';
        say(line, false, 3400);
      }
    }
    lastTheme = nextTheme;
    lastWallpaper = nextWallpaper;
    lastCustomAccent = nextCustomAccent;
  });
  window.addEventListener('musicchange', event => {
    if (!(event instanceof CustomEvent) || !event.detail) return;
    const { title, playing } = event.detail as { title?: string; playing?: boolean };
    const isPlaying = Boolean(playing);
    const trackTitle = title ?? '';
    if (pageReady && visible() && renderer && isPlaying && (!lastPlaying || trackTitle !== lastTrackTitle)) {
      if (trackTitle) say(`正在听《${trackTitle}》呢 ♪`, false, 3600);
    }
    lastPlaying = isPlaying;
    lastTrackTitle = trackTitle;
  });
  window.addEventListener('sakura-burst', () => {
    say('哇，起风了——是樱花雨！', true, 4200);
  });
  window.addEventListener('skychange', event => {
    if (!(event instanceof CustomEvent) || !event.detail) return;
    const sky = event.detail.sky as string;
    const lines: Record<string, string> = {
      dawn: '清晨的海风好凉爽呢。',
      day: '午后的光线很通透，适合慢慢写点什么。',
      dusk: '逢魔时刻到了，天边最温柔的颜色。',
      night: '夜深了，连海浪都安静下来了。',
      auto: '已经恢复跟随现在的真实时间啦。',
    };
    const line = lines[sky];
    if (line) say(line, sky === 'dusk', 3600);
  });
  document.addEventListener('visibilitychange', sync);
  stageViewport.addEventListener('change', findStage);
  reducedMotion.addEventListener('change', sync);
  new ResizeObserver(() => { if (visible()) renderer?.resize(); }).observe(character);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    renderer?.setActive(false, false);
    mascot.dataset.state = 'error';
    loadingText.textContent = '画面暂时中断，请刷新后重试';
    loading.hidden = false;
    retry.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    loading.hidden = true;
    mascot.dataset.state = 'ready';
    sync();
  });
  // Paint the homepage first. Disabled/collapsed mascots load no model assets.
  const start = () => { pageReady = true; findStage(); };
  if (document.readyState === 'complete') setTimeout(start, 200);
  else window.addEventListener('load', () => setTimeout(start, 200), { once: true });
}
