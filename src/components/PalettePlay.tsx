import { useEffect, useState } from 'react';

type Palette = { name: string; colors: string[] };

const curatedPalettes: Palette[] = [
  { name: '海蓝', colors: ['#253C59', '#799BA6', '#CBD5C8', '#F2DFC3', '#D88C6E'] },
  { name: '浅紫', colors: ['#423A51', '#9480A4', '#C2A6B5', '#E7D7D4', '#AAC0A7'] },
  { name: '咖啡', colors: ['#352C2A', '#8C6551', '#BC9275', '#D8C4AF', '#ECE4D9'] },
  { name: '蓝橙', colors: ['#233D6B', '#4878A9', '#8DB6D3', '#D1E2E8', '#F0BC82'] },
  { name: '橘绿', colors: ['#234D44', '#6C8A6B', '#CAD3A6', '#EFBD65', '#E67D47'] },
];

const generatedNames = ['暮色胶片', '海风微光', '雨后青石', '秋日茶席', '晴空雾岚', '夜航灯火', '樱吹雪'];
const customAccentKey = 'buluku-custom-accent';

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

function generateCinematicPalette(seedIndex: number): Palette {
  const baseHue = Math.floor(Math.random() * 360);
  const warmShift = Math.random() > 0.5 ? 150 : 205;
  const colors = [
    hslToHex(baseHue, 32 + Math.random() * 14, 20 + Math.random() * 7),
    hslToHex(baseHue + 16, 26 + Math.random() * 14, 46 + Math.random() * 8),
    hslToHex(baseHue + 34, 18 + Math.random() * 14, 72 + Math.random() * 8),
    hslToHex(baseHue + warmShift - 18, 38 + Math.random() * 16, 82 + Math.random() * 6),
    hslToHex(baseHue + warmShift, 48 + Math.random() * 18, 58 + Math.random() * 10),
  ];
  return { name: generatedNames[seedIndex % generatedNames.length]!, colors };
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function applyCustomAccent(hex: string | null) {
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
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  root.style.setProperty('--accent', hex);
  root.style.setProperty('--accent-rgb', `${r},${g},${b}`);
  root.style.setProperty('--on-accent', luminance > 0.62 ? '#111827' : '#ffffff');
  root.dataset.customAccent = hex;
  try { sessionStorage.setItem(customAccentKey, hex); } catch {}
  window.dispatchEvent(new Event('appearancechange'));
}

export default function PalettePlay() {
  const [index, setIndex] = useState(0);
  const [genCount, setGenCount] = useState(0);
  const [palette, setPalette] = useState<Palette>(curatedPalettes[0]!);
  const [selectedColor, setSelectedColor] = useState(curatedPalettes[0]!.colors[4]!);
  const [appliedColor, setAppliedColor] = useState<string | null>(null);
  const [message, setMessage] = useState('点击色块复制 · 可试作全站强调色');

  useEffect(() => {
    const sync = () => {
      setAppliedColor(document.documentElement.dataset.customAccent ?? null);
    };
    sync();
    window.addEventListener('appearancechange', sync);
    return () => window.removeEventListener('appearancechange', sync);
  }, []);

  async function copy(color: string) {
    setSelectedColor(color);
    try {
      await navigator.clipboard.writeText(color);
      setMessage(`已复制 ${color}`);
    } catch {
      setMessage(`已选中 ${color}`);
    }
  }

  function toggleSiteAccent() {
    if (appliedColor === selectedColor) {
      applyCustomAccent(null);
      setMessage('已恢复默认主题色');
      return;
    }
    applyCustomAccent(selectedColor);
    setMessage(`已将 ${selectedColor} 试作全站强调色`);
  }

  function nextPreset() {
    const next = (index + 1) % curatedPalettes.length;
    const nextPal = curatedPalettes[next]!;
    setIndex(next);
    setPalette(nextPal);
    setSelectedColor(nextPal.colors[4]!);
    setMessage('点击色块复制 · 可试作全站强调色');
  }

  function rollNewPalette() {
    const generated = generateCinematicPalette(genCount);
    setGenCount(n => n + 1);
    setPalette(generated);
    setSelectedColor(generated.colors[4]!);
    setMessage(`已生成电影感色盘「${generated.name}」`);
  }

  const isApplied = appliedColor === selectedColor;

  return <div className="palette-play">
    <div className="palette-swatches" aria-label="当前配色">
      {palette.colors.map(color => (
        <button
          key={color}
          type="button"
          style={{ backgroundColor: color }}
          data-selected={selectedColor === color ? 'true' : undefined}
          onClick={() => copy(color)}
          aria-label={`复制颜色 ${color}`}
          title={color}
        >
          <span>{color}</span>
        </button>
      ))}
    </div>
    <div className="palette-caption">
      <span aria-live="polite">{palette.name}</span>
      <div className="palette-actions">
        <button
          type="button"
          onClick={toggleSiteAccent}
          className="palette-apply-button"
          data-active={isApplied ? 'true' : undefined}
          aria-pressed={isApplied}
          aria-label={isApplied ? '恢复默认全站主题色' : `将 ${selectedColor} 试作全站强调色`}
          title={isApplied ? '点击恢复默认主题色' : `将 ${selectedColor} 试作全站强调色`}
        >
          <span className="palette-apply-dot" style={{ backgroundColor: selectedColor }} aria-hidden="true" />
          <span>{isApplied ? '已应用' : '试作强调色'}</span>
        </button>
        <button type="button" onClick={rollNewPalette} className="icon-button" aria-label="随机生成电影感配色" title="随机生成和谐色盘">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></svg>
        </button>
        <button type="button" onClick={nextPreset} className="icon-button" aria-label="切换下一组预设配色" title="切换预设配色">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 8a8 8 0 0 0-13-2L3 9m0-5v5h5m-3 7a8 8 0 0 0 13 2l3-3m0 5v-5h-5" /></svg>
        </button>
      </div>
    </div>
    <p className="palette-feedback" aria-live="polite">{message}</p>
  </div>;
}
