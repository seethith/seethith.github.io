import { useEffect, useRef, useState } from 'react';

type Mode = 'halftone' | 'atkinson' | 'bayer' | 'woodblock';
type PaperPreset = 'washi' | 'darkroom' | 'vermilion' | 'cyanotype';

const modes: { id: Mode; label: string; en: string; desc: string }[] = [
  { id: 'halftone', label: '漫画网点', en: '45° SCREENTONE', desc: '经典 45° 日式漫画网点，按明暗生成疏密墨点。' },
  { id: 'atkinson', label: '复古抖动', en: 'ATKINSON 1-BIT', desc: '保留高光通透度的经典 1-bit 艺术印刷抖动。' },
  { id: 'bayer', label: '秩序网纹', en: 'BAYER MATRIX', desc: '规则十字网纹，呈现铜版画与老杂志印刷质感。' },
  { id: 'woodblock', label: '木刻版画', en: 'SUMI WOODCUT', desc: '高反差墨块叠加边缘勾线，照片秒变黑白版画。' },
];

const papers: { id: PaperPreset; label: string; bg: [number, number, number]; fg: [number, number, number]; hexBg: string; hexFg: string }[] = [
  { id: 'washi', label: '暖宣纸 × 松烟墨', bg: [242, 237, 228], fg: [24, 26, 31], hexBg: '#f2ede4', hexFg: '#181a1f' },
  { id: 'darkroom', label: '暗室黑 × 象牙银', bg: [9, 11, 15], fg: [238, 233, 222], hexBg: '#090b0f', hexFg: '#eee9de' },
  { id: 'vermilion', label: '宣纸 × 朱砂红印', bg: [242, 237, 228], fg: [184, 59, 42], hexBg: '#f2ede4', hexFg: '#b83b2a' },
  { id: 'cyanotype', label: '蓝晒青图', bg: [18, 35, 58], fg: [236, 241, 246], hexBg: '#12233a', hexFg: '#ecf1f6' },
];

const bayer4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function clamp255(v: number) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export default function HalftoneLab() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState('内置示例 · 黑白线稿');
  const [sourceLoaded, setSourceLoaded] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [mode, setMode] = useState<Mode>('halftone');
  const [paper, setPaper] = useState<PaperPreset>('washi');
  const [contrast, setContrast] = useState(18);
  const [exposure, setExposure] = useState(0);
  const [scale, setScale] = useState(6);
  const [invert, setInvert] = useState(false);
  const [grain, setGrain] = useState(true);
  const [showOriginal, setShowOriginal] = useState(false);
  const [status, setStatus] = useState('拖入图片、点击上传，或直接 ⌘V / Ctrl+V 粘贴截图');

  // Sync default paper with site theme on first mount
  useEffect(() => {
    const theme = document.documentElement.dataset.theme;
    setPaper(theme === 'light' ? 'washi' : 'darkroom');
  }, []);

  // Load default built-in artwork on mount
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setSourceLoaded(n => n + 1);
    };
    img.src = '/images/wallpapers/ink.webp';
  }, []);

  // Support global Ctrl+V / Cmd+V image paste!
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            loadFile(file, '剪贴板图片');
            event.preventDefault();
          }
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  function loadFile(file: File, fallbackName?: string) {
    if (!file.type.startsWith('image/')) {
      setStatus('请上传 PNG / JPG / WebP 格式的图片');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      imgRef.current = img;
      setSourceName(fallbackName || file.name);
      setSourceLoaded(n => n + 1);
      setStatus(`已载入：${fallbackName || file.name} (${img.naturalWidth}×${img.naturalHeight})`);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus('图片解码失败，请换一张图片重试');
    };
    img.src = url;
  }

  function loadBuiltinSample(kind: 'ink' | 'portrait') {
    if (kind === 'ink') {
      const img = new Image();
      img.onload = () => {
        imgRef.current = img;
        setSourceName('内置示例 · 黑白线稿');
        setSourceLoaded(n => n + 1);
        setStatus('已切换至内置黑白二次元示例图');
      };
      img.src = '/images/wallpapers/ink.webp';
      return;
    }
    // Procedural high-contrast studio still-life (sphere + moon + horizon) for testing gradients!
    const off = document.createElement('canvas');
    off.width = 960;
    off.height = 640;
    const g = off.getContext('2d');
    if (!g) return;
    const sky = g.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, '#161a24');
    sky.addColorStop(0.55, '#687488');
    sky.addColorStop(0.82, '#d8cab8');
    sky.addColorStop(1, '#262830');
    g.fillStyle = sky;
    g.fillRect(0, 0, 960, 640);
    // Soft sun/moon orb
    const orb = g.createRadialGradient(640, 210, 12, 640, 210, 190);
    orb.addColorStop(0, '#ffffff');
    orb.addColorStop(0.42, '#e6dccd');
    orb.addColorStop(1, 'rgba(230,220,205,0)');
    g.fillStyle = orb;
    g.fillRect(420, 0, 440, 440);
    // Architectural silhouette & sphere
    const sph = g.createRadialGradient(340, 310, 18, 380, 350, 175);
    sph.addColorStop(0, '#f4f0e8');
    sph.addColorStop(0.48, '#7b808b');
    sph.addColorStop(0.86, '#1a1d24');
    sph.addColorStop(1, '#090a0d');
    g.fillStyle = sph;
    g.beginPath();
    g.arc(380, 350, 165, 0, Math.PI * 2);
    g.fill();
    // Horizon wave band
    g.fillStyle = '#151820';
    g.fillRect(0, 515, 960, 125);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setSourceName('内置示例 · 光影球体静物');
      setSourceLoaded(n => n + 1);
      setStatus('已切换至光影静物测试图（最适合观察网点与抖动渐变）');
    };
    img.src = off.toDataURL('image/png');
  }

  // Real-time DSP render pipeline
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const maxW = 1080;
    const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
    const outW = Math.min(maxW, Math.max(480, img.naturalWidth));
    const outH = Math.max(300, Math.round(outW * ratio));
    canvas.width = outW;
    canvas.height = outH;

    if (showOriginal) {
      ctx.drawImage(img, 0, 0, outW, outH);
      return;
    }

    const activePaper = papers.find(p => p.id === paper) ?? papers[0]!;
    const bg = invert ? activePaper.fg : activePaper.bg;
    const fg = invert ? activePaper.bg : activePaper.fg;
    const hexBg = invert ? activePaper.hexFg : activePaper.hexBg;
    const hexFg = invert ? activePaper.hexBg : activePaper.hexFg;

    // Sample image into grayscale buffer
    const step = mode === 'halftone' ? 1 : Math.max(1, Math.round(scale * 0.5));
    const w = Math.max(64, Math.floor(outW / step));
    const h = Math.max(64, Math.floor(outH / step));

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) return;
    octx.drawImage(img, 0, 0, w, h);
    const src = octx.getImageData(0, 0, w, h).data;

    const gray = new Float32Array(w * h);
    const cFactor = (259 * (contrast * 2 + 255)) / (255 * (259 - contrast * 2));
    for (let i = 0; i < w * h; i++) {
      const idx = i * 4;
      const lum = 0.299 * src[idx]! + 0.587 * src[idx + 1]! + 0.114 * src[idx + 2]!;
      gray[i] = clamp255(cFactor * (lum - 128) + 128 + exposure * 1.4);
    }

    if (mode === 'halftone') {
      // Classic 45-degree Japanese manga halftone screentone
      ctx.fillStyle = hexBg;
      ctx.fillRect(0, 0, outW, outH);
      ctx.fillStyle = hexFg;
      const spacing = Math.max(4, scale * 1.45);
      const angle = Math.PI / 4; // 45 degrees
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const diag = Math.hypot(outW, outH);
      const cx = outW / 2;
      const cy = outH / 2;
      const maxR = spacing * 0.56;

      ctx.beginPath();
      for (let u = -diag / 2; u <= diag / 2; u += spacing) {
        for (let v = -diag / 2; v <= diag / 2; v += spacing) {
          const x = cx + u * cos - v * sin;
          const y = cy + u * sin + v * cos;
          if (x < -spacing || x > outW + spacing || y < -spacing || y > outH + spacing) continue;
          const sx = Math.max(0, Math.min(w - 1, Math.round(x)));
          const sy = Math.max(0, Math.min(h - 1, Math.round(y)));
          const darkness = 1 - gray[sy * w + sx]! / 255;
          if (darkness <= 0.05) continue;
          const r = Math.sqrt(darkness) * maxR;
          if (r > 0.35) {
            ctx.moveTo(x + r, y);
            ctx.arc(x, y, r, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();
    } else {
      // Pixel-buffer print modes (Atkinson, Bayer, Woodblock)
      const out = octx.createImageData(w, h);
      const dst = out.data;

      if (mode === 'atkinson') {
        const buf = new Float32Array(gray);
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const oldVal = buf[i]!;
            const newVal = oldVal < 128 ? 0 : 255;
            const err = (oldVal - newVal) / 8;
            const col = newVal === 0 ? fg : bg;
            const p = i * 4;
            dst[p] = col[0]; dst[p + 1] = col[1]; dst[p + 2] = col[2]; dst[p + 3] = 255;
            if (x + 1 < w) buf[i + 1]! += err;
            if (x + 2 < w) buf[i + 2]! += err;
            if (y + 1 < h) {
              if (x - 1 >= 0) buf[i + w - 1]! += err;
              buf[i + w]! += err;
              if (x + 1 < w) buf[i + w + 1]! += err;
            }
            if (y + 2 < h) buf[i + w * 2]! += err;
          }
        }
      } else if (mode === 'bayer') {
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const threshold = ((bayer4[y & 3]![x & 3]! + 0.5) / 16) * 255;
            const isInk = gray[i]! < threshold;
            const col = isInk ? fg : bg;
            const p = i * 4;
            dst[p] = col[0]; dst[p + 1] = col[1]; dst[p + 2] = col[2]; dst[p + 3] = 255;
          }
        }
      } else {
        // Woodblock: crisp sumi silhouette + Sobel edge ink lines
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            let edge = 0;
            if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
              const gx =
                -gray[i - w - 1]! + gray[i - w + 1]!
                - 2 * gray[i - 1]! + 2 * gray[i + 1]!
                - gray[i + w - 1]! + gray[i + w + 1]!;
              const gy =
                -gray[i - w - 1]! - 2 * gray[i - w]! - gray[i - w + 1]!
                + gray[i + w - 1]! + 2 * gray[i + w]! + gray[i + w + 1]!;
              edge = Math.hypot(gx, gy);
            }
            const isInk = gray[i]! < 118 || edge > 165;
            const col = isInk ? fg : bg;
            const p = i * 4;
            dst[p] = col[0]; dst[p + 1] = col[1]; dst[p + 2] = col[2]; dst[p + 3] = 255;
          }
        }
      }

      octx.putImageData(out, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, outW, outH);
    }

    // Optional subtle tactile paper grain baked into output
    if (grain) {
      const imgData = ctx.getImageData(0, 0, outW, outH);
      const d = imgData.data;
      let seed = 1337;
      for (let i = 0; i < d.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        const n = ((seed / 2147483647) - 0.5) * 14;
        d[i] = clamp255(d[i]! + n);
        d[i + 1] = clamp255(d[i + 1]! + n);
        d[i + 2] = clamp255(d[i + 2]! + n);
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }, [sourceLoaded, mode, paper, contrast, exposure, scale, invert, grain, showOriginal]);

  function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `buluku-${mode}-${paper}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'chime' } }));
    setStatus(`已导出高清 PNG：buluku-${mode}-${paper}.png`);
  }

  async function copyImage() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob || !('ClipboardItem' in window)) throw new Error('unavailable');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'chime' } }));
      setStatus('已复制版画到剪贴板，可直接粘贴到微信 / 笔记');
    } catch {
      exportPng();
    }
  }

  const activeModeMeta = modes.find(m => m.id === mode)!;

  return (
    <div className="halftone-lab">
      <div className="hl-workspace">
        {/* Left: Framed Print Stage */}
        <div
          className={`hl-stage${dragging ? ' hl-dragging' : ''}`}
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file) loadFile(file);
          }}
        >
          <div className="hl-stage-bar mono">
            <span>{sourceName}</span>
            <div className="hl-stage-bar-actions">
              <button type="button" onClick={() => loadBuiltinSample('ink')}>示例一 · 线稿</button>
              <button type="button" onClick={() => loadBuiltinSample('portrait')}>示例二 · 光影</button>
              <button
                type="button"
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal(v => !v)}
              >
                {showOriginal ? '返回版画' : '原图对比'}
              </button>
            </div>
          </div>

          <div className="hl-canvas-wrap">
            <canvas ref={canvasRef} className="hl-canvas" aria-label="黑白漫画网点与版画转换画布" />
            {dragging && <div className="hl-drop-veil mono">松开鼠标 · 载入图片进行制版</div>}
          </div>

          <div className="hl-stage-foot">
            <span className="hl-status mono" aria-live="polite">{status}</span>
            <div className="hl-upload-group">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) loadFile(file);
                  e.target.value = '';
                }}
              />
              <button type="button" className="hl-btn" onClick={() => fileRef.current?.click()}>上传图片 ↑</button>
              <button type="button" className="hl-btn" onClick={copyImage}>复制图片</button>
              <button type="button" className="hl-btn hl-btn-primary" onClick={exportPng}>导出 PNG ↓</button>
            </div>
          </div>
        </div>

        {/* Right: Printmaking Darkroom Controls */}
        <aside className="hl-controls" aria-label="制版参数设置">
          <div className="hl-block">
            <span className="hl-label mono">01 · 制版算法 / PROCESS</span>
            <div className="hl-mode-grid">
              {modes.map(m => (
                <button
                  key={m.id}
                  type="button"
                  className="hl-mode-btn"
                  aria-pressed={mode === m.id}
                  onClick={() => {
                    setMode(m.id);
                    window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'tap' } }));
                  }}
                >
                  <strong>{m.label}</strong>
                  <span className="mono">{m.en}</span>
                </button>
              ))}
            </div>
            <p className="hl-mode-desc">{activeModeMeta.desc}</p>
          </div>

          <div className="hl-block">
            <span className="hl-label mono">02 · 纸色与油墨 / INK &amp; PAPER</span>
            <div className="hl-paper-grid">
              {papers.map(p => (
                <button
                  key={p.id}
                  type="button"
                  className="hl-paper-btn"
                  aria-pressed={paper === p.id}
                  onClick={() => {
                    setPaper(p.id);
                    window.dispatchEvent(new CustomEvent('tactile', { detail: { kind: 'tap' } }));
                  }}
                >
                  <span className="hl-paper-chip" style={{ background: p.hexBg, borderColor: p.hexFg }}>
                    <i style={{ background: p.hexFg }} />
                  </span>
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="hl-block">
            <span className="hl-label mono">03 · 曝光与颗粒 / PARAMETERS</span>
            <div className="hl-sliders">
              <label className="hl-slider">
                <span><span>网点 / 颗粒度</span><span className="mono">{scale}px</span></span>
                <input type="range" min="2" max="14" step="1" value={scale} onChange={e => setScale(Number(e.target.value))} />
              </label>
              <label className="hl-slider">
                <span><span>反差对比度</span><span className="mono">{contrast > 0 ? `+${contrast}` : contrast}</span></span>
                <input type="range" min="-50" max="80" step="2" value={contrast} onChange={e => setContrast(Number(e.target.value))} />
              </label>
              <label className="hl-slider">
                <span><span>明暗曝光度</span><span className="mono">{exposure > 0 ? `+${exposure}` : exposure}</span></span>
                <input type="range" min="-60" max="60" step="2" value={exposure} onChange={e => setExposure(Number(e.target.value))} />
              </label>
            </div>
            <div className="hl-toggles">
              <button type="button" className="hl-toggle-btn" aria-pressed={invert} onClick={() => setInvert(v => !v)}>
                <span>油墨反相</span>
                <span className="mono">{invert ? 'ON' : 'OFF'}</span>
              </button>
              <button type="button" className="hl-toggle-btn" aria-pressed={grain} onClick={() => setGrain(v => !v)}>
                <span>纸纹胶片噪点</span>
                <span className="mono">{grain ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
