// Data yang tercetak di nametag, diturunkan seluruhnya dari spreadsheet.
import { memberDivision, memberRoles, roleStyle } from '../components/roles';
import { publicBase, profileHash, stableId } from '../data/profileUrl';
import type { Division, Member } from '../data/store';
import { formatDate } from '../utils';

export interface Card {
  name: string;
  memberId: string;
  serial: string;
  role: string;
  /** Jabatan kedua, '' kalau tidak ada */
  role2: string;
  division: string;
  divisionLogo: string;
  status: string;
  active: boolean;
  joined: string;
  photo: string;
  games: { name: string; ign: string; role: string }[];
  accent: [string, string];
  /** '' = belum ada URL publik yang valid → QR tidak digambar */
  url: string;
  website: string;
}

/** "M-001" → "JE-0001". ID otomatis (huruf/angka acak) dipakai apa adanya. */
export function memberCode(id: string): string {
  if (/^(row|local)-/.test(id)) return '';
  const body = id.replace(/^(je|m)-?/i, '').toUpperCase();
  return `JE-${/^\d+$/.test(body) ? body.padStart(4, '0') : body}`;
}

/** Nomor seri tetap per anggota (FNV-1a dari ID). */
function serialOf(id: string): string {
  let hash = 0x811c9dc5;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0;
  const hex = hash.toString(16).toUpperCase().padStart(8, '0');
  return `SN ${hex.slice(0, 4)}-${hex.slice(4)}`;
}

const STATUS: Record<string, string> = { aktif: 'ACTIVE', active: 'ACTIVE', 'tidak aktif': 'INACTIVE', inactive: 'INACTIVE', cuti: 'ON LEAVE' };

export function buildCard(member: Member, members: Member[], divisions: Division[]): Card {
  const [role, role2 = ''] = memberRoles(member);
  const division = memberDivision(member, divisions);
  const status = STATUS[member.status.toLowerCase()] ?? member.status.toUpperCase();
  const base = publicBase();
  return {
    name: member.name,
    memberId: memberCode(member.id),
    serial: serialOf(member.id),
    role,
    role2,
    division: division?.name ?? '',
    divisionLogo: division?.logo ?? '',
    status,
    active: status === 'ACTIVE',
    joined: formatDate(member.joinedAt),
    photo: member.photo,
    games: member.games.map(({ name, ign, role }) => ({ name, ign, role })),
    accent: roleStyle(role).accent,
    url: base && stableId(member, members) ? base + profileHash(member.id) : '',
    website: base.replace(/^https?:\/\//i, '').replace(/\/(index\.html)?$/, ''),
  };
}
