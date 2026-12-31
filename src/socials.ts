import { useMemo } from 'react';
import type { ComponentType, SVGProps } from 'react';
import { site } from './data/site';
import { useSiteData } from './data/store';
import { DiscordIcon, InstagramIcon, TikTokIcon } from './components/Icons';

export interface SocialLink {
  id: keyof typeof site.socials;
  label: string;
  url: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const PLATFORMS: Omit<SocialLink, 'url'>[] = [
  { id: 'discord', label: 'Discord', Icon: DiscordIcon },
  { id: 'tiktok', label: 'TikTok', Icon: TikTokIcon },
  { id: 'instagram', label: 'Instagram', Icon: InstagramIcon },
];

/** "instagram.com/jaya" → "https://instagram.com/jaya". Selain alamat web → ''. */
function webUrl(value: string): string {
  const text = value.trim();
  const full = /^[\w-]+(\.[\w-]+)+(\/|$)/.test(text) ? `https://${text}` : text;
  try {
    const url = new URL(full);
    return url.protocol === 'https:' || url.protocol === 'http:' ? full : '';
  } catch {
    return '';
  }
}

/**
 * Link dari tab SETTINGS; platform yang barisnya tidak ada memakai nilai di site.ts.
 * Baris yang ada tapi kosong menyembunyikan link itu.
 */
export function useSocials(): { socialLinks: SocialLink[]; discord: SocialLink | undefined } {
  const { data } = useSiteData();
  return useMemo(() => {
    const socialLinks = PLATFORMS.flatMap((p) => {
      const row = data?.settings.find((s) => s.key === p.id);
      const url = webUrl(row ? row.value : site.socials[p.id]);
      return url ? [{ ...p, url }] : [];
    });
    return { socialLinks, discord: socialLinks.find((l) => l.id === 'discord') };
  }, [data]);
}

/** Kata di pita berjalan: tiap baris "Kata berjalan" di SETTINGS. Tidak ada → daftar di site.ts. */
export function useTicker(): string[] {
  const { data } = useSiteData();
  return useMemo(() => {
    const words = (data?.settings ?? []).filter((s) => (s.key === 'kata berjalan' || s.key === 'ticker') && s.value).map((s) => s.value);
    if (!words.length) return site.ticker;
    // Kalau cuma sedikit, diulang supaya pitanya tetap penuh.
    return Array.from({ length: Math.ceil(site.ticker.length / words.length) }, () => words).flat();
  }, [data]);
}

/** Spread onto every external <a>. */
export const external = { target: '_blank', rel: 'noopener noreferrer' } as const;
