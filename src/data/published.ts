// Membaca spreadsheet yang di-"Publikasikan di web" (File → Bagikan → Publikasikan di web) sebagai CSV.
// Hasilnya berbentuk sama dengan respons Apps Script (apps-script/Code.gs), dengan aturan saring yang sama.

const PUBLISHED = /^(https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/[\w-]+)\/pub(?:html)?(?:[?#].*)?$/;

export const isPublishedUrl = (url: string) => PUBLISHED.test(url);

type Row = Record<string, string>;

/** CSV → baris sebagai objek dengan kunci nama header (huruf kecil). Mendukung koma & baris baru di dalam sel. */
function parseCsv(text: string): { headers: string[]; rows: Row[] } {
  const table: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === '\n') {
      table[table.length - 1].push(cell);
      cell = '';
      if (c === '\n') table.push([]);
    } else if (c !== '\r') cell += c;
  }
  table[table.length - 1].push(cell);
  const headers = table[0].map((h) => h.trim().toLowerCase());
  const rows = table.slice(1).map((values) => Object.fromEntries(headers.map((h, i) => [h, (values[i] ?? '').trim()])));
  return { headers, rows };
}

/** "2026-12-31" atau "31/12/2026", boleh diikuti jam. null = tidak terbaca. */
function readDate(value: string): { day: string; time: string } | null {
  const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?$/);
  const local = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?: (\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?$/);
  const m = iso ?? local;
  if (!m) return null;
  const [year, month, date] = iso ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const pad = (s: string) => s.padStart(2, '0');
  return { day: `${year}-${pad(month)}-${pad(date)}`, time: m[4] ? `${pad(m[4])}:${m[5]}:${m[6] ?? '00'}` : '' };
}

/** Batas tayang dalam WIB. Kosong → '' (tanpa batas); tidak terbaca → null. */
function moment(value: string, isEnd: boolean): string | null {
  if (!value) return '';
  const d = readDate(value);
  const at = d && Date.parse(`${d.day}T${d.time || (isEnd ? '23:59:59' : '00:00:00')}+07:00`);
  return at == null || Number.isNaN(at) ? null : new Date(at).toISOString();
}

const PRIORITY: Record<string, number> = { tinggi: 3, high: 3, sedang: 2, medium: 2, rendah: 1, low: 1 };

export async function loadPublished(url: string, signal: AbortSignal) {
  const base = url.match(PUBLISHED)![1];
  const get = async (address: string) => {
    // no-store: Google mengizinkan browser menyimpan CSV 5 menit, itu membuat "Muat ulang" tidak berguna.
    const response = await fetch(address, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.text();
  };

  // Halaman publikasi memuat daftar tab beserta gid-nya.
  const page = await get(`${base}/pubhtml`);
  const gids = new Map([...page.matchAll(/items\.push\(\{name: "([^"]*)"[^}]*?gid: "(\d+)"/g)].map((m) => [m[1], m[2]]));
  const sheet = async (name: string, required: string) => {
    const gid = gids.get(name);
    if (!gid) throw new Error(`Tab ${name} tidak ada di publikasi`);
    const { headers, rows } = parseCsv(await get(`${base}/pub?gid=${gid}&single=true&output=csv`));
    if (!headers.includes(required)) throw new Error(`Kolom "${required}" tidak ada di tab ${name}`);
    return rows;
  };
  const [members, games, announcements, divisions, settings] = await Promise.all([
    sheet('MEMBERS', 'nama anggota'),
    sheet('MEMBER_GAMES', 'member id'),
    sheet('ANNOUNCEMENTS', 'judul pengumuman'),
    // Belum dibuat (spreadsheet lama) → tanpa divisi, bagian lain tetap jalan.
    gids.has('DIVISIONS') ? sheet('DIVISIONS', 'division name') : Promise.resolve<Row[]>([]),
    gids.has('SETTINGS') ? sheet('SETTINGS', 'pengaturan') : Promise.resolve<Row[]>([]),
  ]);

  const now = Date.now();
  return {
    ok: true,
    members: members
      .map((r, i) => {
        const id = r['id'] || `row-${i}`;
        const order = parseFloat(r['urutan tampilan']);
        const joined = r['tanggal bergabung'] ?? '';
        return {
          id,
          name: r['nama anggota'],
          role: r['role'] || r['role / jabatan'],
          divisionId: r['division id'] ?? '',
          divisionName: r['division name'] ?? '',
          photo: r['foto profil'],
          status: r['status anggota'] ?? '',
          description: r['deskripsi singkat'],
          joinedAt: readDate(joined)?.day ?? joined,
          order: Number.isNaN(order) ? null : order,
          games: games
            .map((g, n) => ({ memberId: g['member id'], id: g['id'] || `row-${n}`, name: g['nama game'], role: g['role dalam game'], ign: g['nickname / ign'], note: g['deskripsi atau keterangan tambahan'] }))
            .filter((g) => g.memberId === id && g.name),
        };
      })
      .filter((m) => m.name && !/^(sembunyikan|hidden)$/i.test(m.status)),
    settings: settings.filter((s) => s['pengaturan']).map((s) => ({ key: s['pengaturan'], value: s['isi'] ?? '' })),
    divisions: divisions
      .filter((d) => d['division name'])
      .map((d) => {
        const order = parseFloat(d['display order']);
        return {
          id: d['division id'] || d['division name'],
          name: d['division name'],
          description: d['division description'] ?? '',
          logo: d['division logo'] ?? '',
          status: d['status'] ?? '',
          order: Number.isNaN(order) ? null : order,
        };
      }),
    announcements: announcements.flatMap((r) => {
      const title = r['judul pengumuman'];
      const created = r['tanggal dibuat'] ?? '';
      const startAt = moment(r['tanggal mulai tampil'] ?? '', false);
      const endAt = moment(r['tanggal berakhir'] ?? '', true);
      // Tanggal yang diisi tapi tidak terbaca → jangan ditampilkan (lebih aman daripada tampil selamanya).
      if (!title || !/^(active|aktif)$/i.test(r['status'] ?? '') || startAt === null || endAt === null) return [];
      if ((startAt && now < Date.parse(startAt)) || (endAt && now > Date.parse(endAt))) return [];
      const priority = (r['prioritas'] ?? '').toLowerCase();
      return {
        // Tanpa Apps Script, ID tidak terisi otomatis.
        id: r['id'] || `${title}|${created}`,
        title,
        body: r['isi pengumuman'],
        image: r['gambar'] ?? '',
        category: r['kategori'],
        createdAt: readDate(created)?.day ?? created,
        priority: PRIORITY[priority] ?? (parseFloat(priority) || 0),
        startAt,
        endAt,
      };
    }),
  };
}
