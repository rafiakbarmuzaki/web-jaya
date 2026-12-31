// Menggambar nametag di <canvas>. Canvas yang tampil di layar adalah canvas yang diunduh,
// jadi PNG/PDF selalu sama dengan yang terlihat. Ukuran desain 638×1011 = CR80 (54 × 85,6 mm),
// digambar 2× (≈600 dpi).
import qrcode from 'qrcode-generator';
import { initials, photoSrc } from '../components/Photo';
import { site } from '../data/site';
import { asset } from '../utils';
import type { Card } from './card';

export const W = 638;
export const H = 1011;
const SCALE = 2;
const RADIUS = 36;
const DISPLAY = 'Teko, Impact, "Arial Narrow", sans-serif';
const SANS = '"Chakra Petch", system-ui, "Segoe UI", sans-serif';

export interface Images {
  logo: HTMLImageElement | null;
  photo: HTMLImageElement | null;
  division: HTMLImageElement | null;
}

export type Side = 'front' | 'back';

/** null kalau gagal atau servernya tidak mengizinkan gambar dipakai di canvas (CORS). */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    const done = (result: HTMLImageElement | null) => {
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => done(null), 15_000);
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

/** Link Google Drive → server gambar Google yang mengizinkan CORS. */
function canvasSrc(value: string): string {
  const src = photoSrc(value, 1200);
  const drive = src.match(/^https:\/\/drive\.google\.com\/thumbnail\?id=([\w-]+)/);
  return drive ? `https://lh3.googleusercontent.com/d/${drive[1]}=w1200` : src;
}

export async function loadAssets(card: Card): Promise<Images> {
  const fonts = [`600 40px Teko`, `700 40px Teko`, `400 20px "Chakra Petch"`, `600 20px "Chakra Petch"`, `700 20px "Chakra Petch"`];
  const [logo, photo, division] = await Promise.all([
    // logo.png = file asli beresolusi penuh, supaya tajam saat dicetak.
    loadImage(asset('logo.png')).then((img) => img ?? loadImage(asset(site.logo))),
    loadImage(canvasSrc(card.photo)),
    loadImage(canvasSrc(card.divisionLogo)),
    Promise.all(fonts.map((f) => document.fonts.load(f))).catch(() => null),
  ]);
  return { logo, photo, division };
}

type Ctx = CanvasRenderingContext2D;

function gradient(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: string[]) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  return g;
}

function polygon(c: Ctx, points: [number, number][]) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

/** Kotak dengan sudut kanan-atas dan kiri-bawah terpotong, seperti tombol di website. */
function cut(c: Ctx, x: number, y: number, w: number, h: number, k: number) {
  polygon(c, [[x, y], [x + w - k, y], [x + w, y + k], [x + w, y + h], [x + k, y + h], [x, y + h - k]]);
}

interface TextStyle {
  size: number;
  color?: string | CanvasGradient;
  font?: string;
  weight?: number;
  align?: CanvasTextAlign;
  spacing?: number;
  max?: number;
  /** Ukuran terkecil (bagian dari `size`) sebelum teks dipotong. */
  min?: number;
}

/** Teks satu baris; kalau melebihi `max`, huruf diperkecil, lalu dipotong dengan "…". */
function text(c: Ctx, value: string, x: number, y: number, o: TextStyle) {
  const { size, color = '#eeedfa', font = SANS, weight = 600, align = 'left', spacing = 0, max = W, min = 0.65 } = o;
  const width = (s: string) => c.measureText(s).width + spacing * Math.max(0, [...s].length - 1);
  let px = size;
  const set = () => (c.font = `${weight} ${px}px ${font}`);
  set();
  while (width(value) > max && px > size * min) {
    px -= 1;
    set();
  }
  let shown = value;
  while (width(shown) > max && shown.length > 1) shown = `${shown.replace(/…$/, '').slice(0, -1)}…`;
  const total = width(shown);
  let at = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  c.fillStyle = color;
  c.textAlign = 'left';
  if (!spacing) c.fillText(shown, at, y);
  else
    for (const ch of shown) {
      c.fillText(ch, at, y);
      at += c.measureText(ch).width + spacing;
    }
  return total;
}

/** Gambar memenuhi kotak tanpa gepeng; foto potret diambil agak ke atas supaya wajah tidak terpotong. */
function cover(c: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.25, sw, sh, x, y, w, h);
}

function logoBadge(c: Ctx, img: HTMLImageElement | null, x: number, y: number, size: number) {
  if (!img) return;
  c.save();
  cut(c, x, y, size, size, size * 0.18);
  c.clip();
  c.drawImage(img, x, y, size, size);
  c.restore();
  cut(c, x, y, size, size, size * 0.18);
  c.strokeStyle = 'rgba(143,223,255,0.55)';
  c.lineWidth = 1.5;
  c.stroke();
}

function background(c: Ctx, [a, b]: [string, string]) {
  c.fillStyle = gradient(c, 0, 0, W * 0.4, H, ['#111c42', '#0a1029', '#070a17']);
  c.fillRect(0, 0, W, H);

  const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.globalAlpha = 1;
  };
  glow(W * 0.95, H * 0.28, 430, b, 0.3);
  glow(0, H * 0.85, 380, a, 0.14);

  // Sarang lebah dari perisai logo
  const r = 30;
  const dx = Math.sqrt(3) * r;
  c.strokeStyle = 'rgba(95,130,224,0.13)';
  c.lineWidth = 1;
  for (let row = 0; row * r * 1.5 < H + r; row++)
    for (let col = 0; col * dx < W + dx; col++) {
      const cx = col * dx + (row % 2 ? dx / 2 : 0);
      const cy = row * r * 1.5;
      polygon(c, Array.from({ length: 6 }, (_, i) => [cx + r * Math.sin((i * Math.PI) / 3), cy - r * Math.cos((i * Math.PI) / 3)] as [number, number]));
      c.stroke();
    }
}

/** Sayap bergaris di kedua sisi, meniru sayap pada logo. */
function wings(c: Ctx, cy: number, inner: number, [a, b]: [string, string]) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = cy + i * 34;
      const x0 = W / 2 + side * inner;
      const x1 = W / 2 + side * (W / 2 + 4 - i * 16);
      c.globalAlpha = 0.55 - i * 0.09;
      c.fillStyle = gradient(c, x0, 0, x1, 0, [a, b]);
      polygon(c, [[x0, y + 36], [x1, y - 40], [x1, y - 24], [x0, y + 50]]);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}

function chrome(c: Ctx, y0: number, y1: number) {
  return gradient(c, 0, y0, 0, y1, ['#ffffff', '#f4f3fc', '#bdbcd3', '#efeef8']);
}

function front(c: Ctx, card: Card, images: Images) {
  const [a, b] = card.accent;
  background(c, card.accent);

  // Kepala: logo + nama organisasi
  logoBadge(c, images.logo, 40, 40, 112);
  const left = images.logo ? 172 : 40;
  text(c, site.name, left, 104, { size: 64, font: DISPLAY, weight: 700, color: chrome(c, 56, 106), max: W - left - 40, spacing: 1 });
  text(c, 'OFFICIAL MEMBER ID', left + 2, 138, { size: 18, color: a, spacing: 5, max: W - left - 40 });
  c.fillStyle = gradient(c, 40, 0, W - 40, 0, [a, b, 'rgba(0,0,0,0)']);
  c.fillRect(40, 174, W - 80, 3);

  // Foto
  const pw = 330;
  const ph = 392;
  const px = (W - pw) / 2;
  const py = 208;
  wings(c, py + 120, pw / 2 + 6, card.accent);
  c.save();
  c.shadowColor = a;
  c.shadowBlur = 36 * SCALE;
  cut(c, px - 7, py - 7, pw + 14, ph + 14, 46);
  c.fillStyle = gradient(c, px, py, px + pw, py + ph, [a, b]);
  c.fill();
  c.restore();
  c.save();
  cut(c, px, py, pw, ph, 42);
  c.clip();
  c.fillStyle = '#101a3a';
  c.fillRect(px, py, pw, ph);
  if (images.photo) cover(c, images.photo, px, py, pw, ph);
  else text(c, initials(card.name), W / 2, py + ph / 2 + 60, { size: 180, font: DISPLAY, color: a, align: 'center', max: pw - 40 });
  c.restore();

  // Nama (maks. 2 baris)
  const words = card.name.toUpperCase().split(/\s+/);
  c.font = `700 70px ${DISPLAY}`;
  let lines = [words.join(' ')];
  if (c.measureText(lines[0]).width > W - 80 && words.length > 1) {
    // Dibagi dua baris yang paling seimbang, supaya huruf tidak perlu terlalu kecil.
    const widest = (pair: string[]) => Math.max(...pair.map((line) => c.measureText(line).width));
    lines = words
      .slice(1)
      .map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
      .reduce((best, pair) => (widest(pair) < widest(best) ? pair : best));
  }
  const two = lines.length > 1;
  lines.forEach((line, i) => text(c, line, W / 2, (two ? 668 : 686) + i * 56, { size: two ? 60 : 70, font: DISPLAY, weight: 700, color: '#ffffff', align: 'center', max: W - 80, min: 0.45 }));

  // Jabatan
  const label = card.role.toUpperCase();
  c.font = `700 26px ${SANS}`;
  const bw = Math.min(W - 80, Math.max(240, c.measureText(label).width + label.length * 6 + 70));
  cut(c, (W - bw) / 2, 746, bw, 52, 14);
  c.fillStyle = gradient(c, (W - bw) / 2, 0, (W + bw) / 2, 0, [a, b]);
  c.fill();
  text(c, label, W / 2, 782, { size: 26, weight: 700, color: '#080b19', align: 'center', spacing: 6, max: bw - 40 });

  // Jabatan kedua dan/atau divisi
  const extra = [card.role2, card.division].filter(Boolean).join(' · ');
  if (extra) {
    const name = extra.toUpperCase();
    const icon = images.division ? 40 : 0;
    c.font = `600 24px ${SANS}`;
    const width = Math.min(W - 140, c.measureText(name).width + (name.length - 1) * 3);
    const x = (W - width - (icon ? icon + 12 : 0)) / 2;
    if (images.division) c.drawImage(images.division, x, 810, icon, icon);
    text(c, name, x + (icon ? icon + 12 : 0), 840, { size: 24, color: '#eeedfa', spacing: 3, max: W - 140 });
  }

  // ID & status
  c.fillStyle = 'rgba(8,11,25,0.72)';
  c.fillRect(0, 872, W, H - 872);
  c.fillStyle = '#233160';
  c.fillRect(0, 872, W, 2);
  text(c, 'MEMBER ID', 40, 912, { size: 15, color: '#7782a8', spacing: 4 });
  text(c, card.memberId || '—', 40, 958, { size: 46, font: DISPLAY, color: '#ffffff', spacing: 2, max: 330 });
  text(c, 'STATUS', W - 40, 912, { size: 15, color: '#7782a8', spacing: 4, align: 'right' });
  const sw = text(c, card.status || '—', W - 40, 954, { size: 26, weight: 700, color: card.active ? '#6ee7b7' : '#b9c0dc', align: 'right', spacing: 2, max: 210 });
  c.beginPath();
  c.arc(W - 40 - sw - 18, 945, 7, 0, Math.PI * 2);
  c.fillStyle = card.active ? '#34d399' : '#7782a8';
  c.fill();
  c.fillStyle = gradient(c, 0, 0, W, 0, [a, b]);
  c.fillRect(0, H - 14, W, 14);
}

function section(c: Ctx, title: string, y: number, accent: string) {
  c.fillStyle = accent;
  polygon(c, [[40, y - 14], [48, y - 18], [56, y - 14], [56, y - 4], [48, y], [40, y - 4]]);
  c.fill();
  const w = text(c, title, 68, y - 2, { size: 17, color: accent, spacing: 4 });
  c.fillStyle = '#233160';
  c.fillRect(68 + w + 16, y - 9, W - 40 - (68 + w + 16), 1.5);
}

function field(c: Ctx, label: string, value: string, x: number, y: number, max: number) {
  text(c, label, x, y, { size: 13, color: '#7782a8', spacing: 3, max });
  text(c, value || '—', x, y + 30, { size: 23, color: '#eeedfa', max, min: 0.55 });
}

function qr(c: Ctx, url: string, x: number, y: number, size: number) {
  const code = qrcode(0, 'M');
  code.addData(url);
  code.make();
  const n = code.getModuleCount();
  const cell = size / (n + 8); // zona tenang 4 modul di tiap sisi
  c.fillStyle = '#ffffff';
  c.fillRect(x, y, size, size);
  c.fillStyle = '#080b19';
  for (let r = 0; r < n; r++)
    for (let col = 0; col < n; col++)
      if (code.isDark(r, col)) c.fillRect(x + (col + 4) * cell, y + (r + 4) * cell, cell + 0.25, cell + 0.25);
}

function back(c: Ctx, card: Card, images: Images) {
  const [a, b] = card.accent;
  background(c, card.accent);
  c.fillStyle = gradient(c, 0, 0, W, 0, [a, b]);
  c.fillRect(0, 0, W, 14);

  logoBadge(c, images.logo, 40, 42, 72);
  const left = images.logo ? 130 : 40;
  text(c, site.name, left, 86, { size: 42, font: DISPLAY, weight: 700, color: chrome(c, 54, 88), spacing: 1, max: 320 });
  text(c, 'MEMBERSHIP RECORD', left + 1, 112, { size: 13, color: a, spacing: 4, max: 300 });
  text(c, card.serial, W - 40, 84, { size: 16, color: '#b9c0dc', align: 'right', spacing: 1 });

  section(c, 'PERSONAL INFORMATION', 166, a);
  field(c, 'NAMA LENGKAP', card.name, 40, 200, W - 80);
  field(c, 'MEMBER ID', card.memberId, 40, 268, 260);
  field(c, 'JABATAN', [card.role, card.role2].filter(Boolean).join(' & '), 340, 268, 258);
  field(c, 'DIVISI', card.division, 40, 336, 260);
  field(c, 'STATUS', card.status, 340, 336, 258);
  field(c, 'TANGGAL BERGABUNG', card.joined, 40, 404, W - 80);

  section(c, 'GAMING PROFILE', 488, a);
  if (!card.games.length) text(c, 'Belum ada data game.', 40, 532, { size: 19, weight: 400, color: '#7782a8' });
  else {
    ['GAME', 'NICKNAME / IGN', 'ROLE'].forEach((t, i) => text(c, t, [40, 274, 462][i], 518, { size: 12, color: '#7782a8', spacing: 3 }));
    const fits = card.games.length > 5 ? 4 : 5;
    card.games.slice(0, fits).forEach((game, i) => {
      const y = 552 + i * 40;
      text(c, game.name, 40, y, { size: 19, color: '#ffffff', max: 220 });
      text(c, game.ign || '—', 274, y, { size: 19, color: a, max: 176 });
      text(c, game.role || '—', 462, y, { size: 19, weight: 400, color: '#b9c0dc', max: 136 });
      c.fillStyle = 'rgba(35,49,96,0.7)';
      c.fillRect(40, y + 13, W - 80, 1);
    });
    if (card.games.length > fits) text(c, `+${card.games.length - fits} game lainnya di profil online`, 40, 552 + fits * 40, { size: 16, weight: 400, color: '#7782a8' });
  }

  section(c, 'ORGANIZATION', 774, a);
  const qrSize = 190;
  const info = card.url ? 300 : W - 80;
  text(c, site.name, 40, 822, { size: 34, font: DISPLAY, color: '#ffffff', spacing: 1, max: info });
  text(c, 'Kartu anggota resmi organisasi.', 40, 850, { size: 16, weight: 400, color: '#b9c0dc', max: info });
  if (card.website) {
    text(c, 'WEBSITE RESMI', 40, 892, { size: 12, color: '#7782a8', spacing: 3 });
    text(c, card.website, 40, 918, { size: 18, color: a, max: info });
  }
  if (card.url) {
    qr(c, card.url, W - 40 - qrSize, 794, qrSize);
    text(c, 'Scan untuk verifikasi profil', 40, 966, { size: 15, weight: 400, color: '#7782a8', max: info });
  }
  c.fillStyle = gradient(c, 0, 0, W, 0, [b, a]);
  c.fillRect(0, H - 14, W, 14);
}

/** `rounded` = sudut membulat transparan (layar & PNG). PDF cetak memakai bidang penuh. */
export function draw(canvas: HTMLCanvasElement, side: Side, card: Card, images: Images, rounded = true) {
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const c = canvas.getContext('2d')!;
  c.scale(SCALE, SCALE);
  c.imageSmoothingQuality = 'high';
  c.textBaseline = 'alphabetic';
  if (rounded) {
    c.beginPath();
    const corners: [number, number, number, number][] = [[W - RADIUS, RADIUS, -0.5, 0], [W - RADIUS, H - RADIUS, 0, 0.5], [RADIUS, H - RADIUS, 0.5, 1], [RADIUS, RADIUS, 1, 1.5]];
    corners.forEach(([x, y, from, to]) => c.arc(x, y, RADIUS, from * Math.PI, to * Math.PI));
    c.closePath();
    c.clip();
  }
  (side === 'front' ? front : back)(c, card, images);
}
