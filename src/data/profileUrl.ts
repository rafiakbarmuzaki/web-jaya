// Alamat profil publik tiap anggota (#/member/<ID>), dipakai tautan langsung dan QR Code nametag.
import type { Member } from './store';
import { site } from './site';

const PREFIX = '#/member/';

export const profileHash = (id: string) => PREFIX + encodeURIComponent(id);

export function idFromHash(hash: string): string {
  if (!hash.startsWith(PREFIX)) return '';
  try {
    return decodeURIComponent(hash.slice(PREFIX.length));
  } catch {
    return '';
  }
}

/** ID dari spreadsheet (bukan nomor baris sementara) dan tidak dipakai dua orang. */
export function stableId(member: Member, members: Member[]): boolean {
  return !/^(row|local)-/.test(member.id) && members.filter((m) => m.id === member.id).length === 1;
}

/** Alamat yang hanya bisa dibuka dari komputer/jaringan sendiri tidak boleh masuk QR. */
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[)|\.local$|^[^.]+$/i;

/** Alamat dasar website publik; '' kalau belum ada. */
export function publicBase(): string {
  const set = (import.meta.env.VITE_PUBLIC_URL || site.publicUrl).trim();
  if (set) return /^https?:\/\//i.test(set) ? set.split('#')[0] : '';
  const { protocol, hostname, origin, pathname } = window.location;
  return /^https?:$/.test(protocol) && !PRIVATE_HOST.test(hostname) ? origin + pathname : '';
}
