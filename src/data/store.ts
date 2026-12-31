// Data anggota & pengumuman dari Google Spreadsheet (lewat Apps Script, lihat apps-script/Code.gs).
// Satu penyimpanan bersama: tampil dulu dari salinan terakhir, lalu diperbarui di latar belakang.
import { useSyncExternalStore } from 'react';
import { members as localMembers } from './members';
import { isPublishedUrl, loadPublished } from './published';
import { site } from './site';

export interface Game {
  id: string;
  name: string;
  role: string;
  ign: string;
  note: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  /** Jabatan kedua (baris kedua dengan ID yang sama); kosong = hanya satu. */
  role2: string;
  photo: string;
  /** Foto dari baris kedua, dipakai di kelompok jabatan kedua. */
  photo2: string;
  status: string;
  description: string;
  joinedAt: string;
  order: number | null;
  /** Hanya berarti untuk Koordinator; kosong untuk peran lain. */
  divisionId: string;
  divisionName: string;
  games: Game[];
}

export interface Division {
  id: string;
  name: string;
  description: string;
  logo: string;
  status: string;
  order: number | null;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  image: string;
  category: string;
  createdAt: string;
  priority: number;
  startAt: string;
  endAt: string;
}

/** Baris tab SETTINGS: link sosial media dan kata berjalan. */
export interface Setting {
  key: string;
  value: string;
}

export interface SiteData {
  settings: Setting[];
  members: Member[];
  divisions: Division[];
  announcements: Announcement[];
}

export interface State {
  /** null = belum pernah berhasil memuat */
  data: SiteData | null;
  /** true hanya kalau data berasal dari request yang berhasil di kunjungan ini (bukan salinan lama) */
  live: boolean;
  loading: boolean;
  failed: boolean;
}

const API_URL: string = (import.meta.env.VITE_SHEETS_API_URL || site.sheetsApiUrl).trim();
/** false = URL belum diisi: website memakai daftar lama di members.ts. */
export const sheetsConnected = API_URL !== '';

const CACHE_KEY = 'jaya-sheet-data';
const STALE_MS = 60_000; // kembali ke tab setelah selama ini → muat ulang
const POLL_MS = 5 * 60_000; // selama tab terlihat
const TIMEOUT_MS = 20_000; // Apps Script bisa lambat saat "dingin"

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

/**
 * Dua baris dengan ID dan nama yang sama = satu orang dengan dua jabatan. Baris pertama jadi jabatan utama;
 * kolom yang kosong di situ diisi dari baris kedua. ID sama tapi nama beda dianggap dua orang (salah salin).
 */
function mergeRoles(rows: Member[]): Member[] {
  const byKey = new Map<string, Member>();
  return rows.flatMap((row) => {
    const key = `${row.id}|${row.name.toLowerCase()}`;
    const first = byKey.get(key);
    if (!first) {
      byKey.set(key, row);
      return [row];
    }
    if (!first.role2 && row.role.toLowerCase() !== first.role.toLowerCase()) {
      first.role2 = row.role;
      first.photo2 = row.photo;
    }
    first.photo ||= row.photo;
    first.description ||= row.description;
    first.joinedAt ||= row.joinedAt;
    first.divisionId ||= row.divisionId;
    first.divisionName ||= row.divisionName;
    return [];
  });
}

/** Jangan percaya bentuk respons begitu saja: field yang hilang tidak boleh membuat halaman crash. */
function parse(raw: unknown): SiteData {
  const body = raw as { ok?: unknown; members?: unknown; divisions?: unknown; announcements?: unknown; settings?: unknown } | null;
  if (!body || body.ok !== true || !Array.isArray(body.members)) throw new Error('Respons spreadsheet tidak valid');
  return {
    members: mergeRoles(list(body.members).map((m) => ({
      id: str(m.id),
      name: str(m.name),
      role: str(m.role),
      role2: '',
      photo: str(m.photo),
      photo2: '',
      status: str(m.status),
      description: str(m.description),
      joinedAt: str(m.joinedAt),
      order: typeof m.order === 'number' ? m.order : null,
      divisionId: str(m.divisionId),
      divisionName: str(m.divisionName),
      games: list(m.games).map((g) => ({ id: str(g.id), name: str(g.name), role: str(g.role), ign: str(g.ign), note: str(g.note) })),
    }))),
    settings: list(body.settings).map((s) => ({ key: str(s.key).trim().toLowerCase(), value: str(s.value).trim() })),
    divisions: list(body.divisions).map((d) => ({
      id: str(d.id),
      name: str(d.name),
      description: str(d.description),
      logo: str(d.logo),
      status: str(d.status),
      order: typeof d.order === 'number' ? d.order : null,
    })),
    announcements: list(body.announcements).map((a) => ({
      id: str(a.id),
      title: str(a.title),
      body: str(a.body),
      image: str(a.image),
      category: str(a.category),
      createdAt: str(a.createdAt),
      priority: Number(a.priority) || 0,
      startAt: str(a.startAt),
      endAt: str(a.endAt),
    })),
  };
}

function readCache(): SiteData | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
    // Salinan dari URL lain (spreadsheet diganti) diabaikan.
    return saved && saved.url === API_URL ? parse(saved.body) : null;
  } catch {
    return null;
  }
}

function localData(): SiteData {
  return {
    announcements: [],
    divisions: [],
    settings: [],
    members: localMembers.map((m, i) => ({
      id: `local-${i}`,
      name: m.name,
      role: m.role,
      role2: '',
      photo: m.photo ?? '',
      photo2: '',
      status: '',
      description: '',
      joinedAt: '',
      order: null,
      divisionId: '',
      divisionName: '',
      games: [],
    })),
  };
}

let state: State = sheetsConnected
  ? { data: readCache(), live: false, loading: true, failed: false }
  : { data: localData(), live: false, loading: false, failed: false };

const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((notify) => notify());
}

let lastAttempt = 0;
let inFlight = false;

export async function refresh(): Promise<void> {
  if (!sheetsConnected || inFlight) return;
  inFlight = true;
  lastAttempt = Date.now();
  set({ loading: true });
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    let body: unknown;
    if (isPublishedUrl(API_URL)) {
      body = await loadPublished(API_URL, abort.signal);
    } else {
      // Tanpa header tambahan: Apps Script tidak melayani preflight CORS.
      const response = await fetch(API_URL, { signal: abort.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      body = await response.json();
    }
    const data = parse(body);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ url: API_URL, body }));
    } catch {
      // Penyimpanan diblokir / penuh: tidak apa-apa, hanya tanpa salinan.
    }
    set({ data, live: true, loading: false, failed: false });
  } catch (error) {
    console.warn('Gagal memuat data spreadsheet:', error);
    set({ loading: false, failed: true });
  } finally {
    clearTimeout(timer);
    inFlight = false;
  }
}

if (sheetsConnected) {
  void refresh();
  const refreshIfOlder = (ms: number) => {
    if (document.visibilityState === 'visible' && Date.now() - lastAttempt >= ms) void refresh();
  };
  document.addEventListener('visibilitychange', () => refreshIfOlder(STALE_MS));
  window.setInterval(() => refreshIfOlder(POLL_MS), 30_000);
}

export function useSiteData(): State {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    () => state,
  );
}
