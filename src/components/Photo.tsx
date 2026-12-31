import { useState } from 'react';
import type { ReactNode } from 'react';
import { asset } from '../utils';

/**
 * Alamat foto dari spreadsheet: URL https, file di public/ (mis. /members/rafi.jpg),
 * atau link "Bagikan" Google Drive (file harus bisa dilihat siapa saja yang punya link).
 */
export function photoSrc(value: string, width = 600): string {
  const v = value.trim();
  if (!v) return '';
  const drive = v.match(/^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]+)/);
  if (drive) return `https://drive.google.com/thumbnail?id=${drive[1]}&sz=w${width}`;
  if (/^(https?:|data:image\/)/i.test(v)) return v;
  return /^[a-z][a-z0-9+.-]*:/i.test(v) ? '' : asset(v);
}

/** Foto yang dipotong rapi (tidak pernah gepeng). Kosong atau gagal dimuat → `fallback`. */
export function Photo({ src, alt = '', fallback }: { src: string; alt?: string; fallback: ReactNode }) {
  const url = photoSrc(src);
  const [broken, setBroken] = useState('');
  if (!url || broken === url) return <>{fallback}</>;
  return <img src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(url)} className="h-full w-full object-cover" />;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const last = parts[parts.length - 1] ?? '';
  // "Member 07" → "M07" so numbered placeholders stay distinguishable.
  if (parts.length > 1 && /^\d+$/.test(last)) return parts[0][0].toUpperCase() + last;
  return parts.length > 1 ? (parts[0][0] + last[0]).toUpperCase() : name.slice(0, 2).toUpperCase();
}
