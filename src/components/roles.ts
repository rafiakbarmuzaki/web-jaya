import type { Division, Member } from '../data/store';

export interface RoleStyle {
  text: string;
  frame: string;
  chip: string;
  bar: string;
  grid: string;
  featured: boolean;
  /** Warna aksen untuk nametag (canvas tidak bisa memakai kelas Tailwind). */
  accent: [string, string];
}

const KNOWN: Record<string, RoleStyle> = {
  CEO: {
    text: 'text-cyan',
    frame: 'bg-gradient-to-b from-cyan to-blue',
    chip: 'bg-cyan/10 text-cyan',
    accent: ['#8fdfff', '#5f82e0'],
    bar: 'bg-gradient-to-b from-cyan to-blue',
    grid: 'grid-cols-1 sm:grid-cols-3',
    featured: true,
  },
  Admin: {
    text: 'text-wing',
    frame: 'bg-gradient-to-b from-blue to-violet',
    chip: 'bg-blue/10 text-wing ring-1 ring-inset ring-blue/40',
    accent: ['#a3b4f0', '#5f82e0'],
    bar: 'bg-gradient-to-b from-blue to-violet',
    grid: 'grid-cols-2 lg:grid-cols-4',
    featured: true,
  },
  Komisaris: {
    text: 'text-violet',
    frame: 'bg-gradient-to-b from-violet to-blue',
    chip: 'bg-violet/10 text-violet',
    accent: ['#8b6cf0', '#5f82e0'],
    bar: 'bg-gradient-to-b from-violet to-blue',
    grid: 'grid-cols-1 sm:grid-cols-3',
    featured: true,
  },
  Koordinator: {
    text: 'text-orchid',
    frame: 'bg-gradient-to-b from-orchid to-violet',
    chip: 'bg-orchid/10 text-orchid ring-1 ring-inset ring-orchid/40',
    bar: 'bg-gradient-to-b from-orchid to-violet',
    grid: 'grid-cols-2 lg:grid-cols-4',
    featured: true,
    accent: ['#e29bf5', '#8b6cf0'],
  },
  Member: {
    text: 'text-dim',
    frame: 'bg-[#2b3768]',
    chip: 'bg-white/5 text-dim',
    accent: ['#b9c0dc', '#3d4b86'],
    bar: 'bg-[#2b3768]',
    grid: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
    featured: false,
  },
};

/** Urutan tampil peran bawaan. Peran lain dari spreadsheet (mis. "Pelatih") tampil di atas "Member". */
export const KNOWN_ROLES = Object.keys(KNOWN);

const COORDINATOR = /^(koordinator|coordinator)\b/i;

export const byDisplayOrder = (a: { order: number | null }, b: { order: number | null }) => (a.order ?? Infinity) - (b.order ?? Infinity) || 0;

export const divisionActive = (d: Division) => !/^(inactive|tidak aktif|nonaktif|non-aktif|sembunyikan|hidden)$/i.test(d.status);

/** Jabatan seorang anggota: utama, lalu yang kedua kalau ada dan berbeda. */
export function memberRoles(member: Member): string[] {
  const main = roleName(member.role);
  const second = member.role2.trim() ? roleName(member.role2) : main;
  return second === main ? [main] : [main, second];
}

/**
 * Divisi seorang Koordinator: dicari lewat Division ID, lalu nama. Peran lain → null.
 * Divisi nonaktif → null. Nama yang belum terdaftar di DIVISIONS tetap ditampilkan apa adanya.
 */
export function memberDivision(member: Member, divisions: Division[]): Division | null {
  if (!memberRoles(member).includes('Koordinator')) return null;
  const source = roleName(member.role) === 'Koordinator' ? member.role : member.role2;
  const typed = member.divisionName || source.trim().replace(COORDINATOR, '').trim();
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const found =
    (member.divisionId && divisions.find((d) => same(d.id, member.divisionId))) || (typed && divisions.find((d) => same(d.name, typed)));
  if (found) return divisionActive(found) ? found : null;
  return typed ? { id: '', name: typed, description: '', logo: '', status: '', order: null } : null;
}

/** Samakan penulisan ("ceo" → "CEO"); peran kosong dianggap "Member". */
export function roleName(raw: string): string {
  const value = raw.trim();
  // "Koordinator Valorant" tetap masuk kelompok Koordinator.
  if (COORDINATOR.test(value)) return 'Koordinator';
  return KNOWN_ROLES.find((r) => r.toLowerCase() === value.toLowerCase()) ?? (value || 'Member');
}

export const roleStyle = (role: string): RoleStyle => KNOWN[role] ?? { ...KNOWN.Admin, grid: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' };
