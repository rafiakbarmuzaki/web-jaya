export interface RoleStyle {
  text: string;
  frame: string;
  chip: string;
  bar: string;
  grid: string;
  featured: boolean;
}

const KNOWN: Record<string, RoleStyle> = {
  CEO: {
    text: 'text-cyan',
    frame: 'bg-gradient-to-b from-cyan to-blue',
    chip: 'bg-cyan/10 text-cyan',
    bar: 'bg-gradient-to-b from-cyan to-blue',
    grid: 'grid-cols-1 sm:grid-cols-3',
    featured: true,
  },
  Admin: {
    text: 'text-wing',
    frame: 'bg-gradient-to-b from-blue to-violet',
    chip: 'bg-blue/10 text-wing',
    bar: 'bg-gradient-to-b from-blue to-violet',
    grid: 'grid-cols-2 lg:grid-cols-4',
    featured: true,
  },
  Komisaris: {
    text: 'text-violet',
    frame: 'bg-gradient-to-b from-violet to-blue',
    chip: 'bg-violet/10 text-violet',
    bar: 'bg-gradient-to-b from-violet to-blue',
    grid: 'grid-cols-1 sm:grid-cols-3',
    featured: true,
  },
  Member: {
    text: 'text-dim',
    frame: 'bg-[#2b3768]',
    chip: 'bg-white/5 text-dim',
    bar: 'bg-[#2b3768]',
    grid: 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
    featured: false,
  },
};

/** Urutan tampil peran bawaan. Peran lain dari spreadsheet (mis. "Founder") tampil di atas "Member". */
export const KNOWN_ROLES = Object.keys(KNOWN);

/** Samakan penulisan ("ceo" → "CEO"); peran kosong dianggap "Member". */
export function roleName(raw: string): string {
  const value = raw.trim();
  return KNOWN_ROLES.find((r) => r.toLowerCase() === value.toLowerCase()) ?? (value || 'Member');
}

export const roleStyle = (role: string): RoleStyle => KNOWN[role] ?? { ...KNOWN.Admin, grid: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' };
