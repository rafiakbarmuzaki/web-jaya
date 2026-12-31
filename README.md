# JAYA E-SPORT — Landing Page

A single-page site for the JAYA E-SPORT gaming circle: hero, member list, about, and socials.
Built with React + TypeScript + Vite + Tailwind CSS. Members, their games and announcements come from a Google Spreadsheet through a read-only Google Apps Script web app.

## Run it locally

Requires Node.js 18 or newer.

```bash
npm install      # first time only
npm run dev      # open http://localhost:5173 — updates live as you edit
npm run build    # creates the finished site in dist/
npm run preview  # check the built site at http://localhost:4173
```

To put it online, upload the **contents of `dist/`** to any static host (Netlify, Vercel, GitHub Pages, cPanel, …).
Opening `dist/index.html` by double-clicking it won't work: browsers block the script from `file://`. Use `npm run preview` or a host instead.

## Editing the content

Members and announcements are edited in the spreadsheet (setup below). The rest of the text lives in `src/data/site.ts`.

| What | Where |
| --- | --- |
| Members, games, announcements | Google Spreadsheet |
| Discord / TikTok / Instagram URLs | `src/data/site.ts` → `socials` |
| About paragraph, hero text, site name | `src/data/site.ts` |
| Logo | put the file at `public/logo.png` (path set in `src/data/site.ts` → `logo`) |

## Cara yang dipakai sekarang: "Publikasikan di web"

`sheetsApiUrl` di `src/data/site.ts` berisi link publikasi (`.../pubhtml`), jadi Apps Script tidak diperlukan. Website membaca tab `MEMBERS`, `MEMBER_GAMES`, `ANNOUNCEMENTS`, dan `DIVISIONS` (nama tab jangan diganti).

- Biarkan **Publikasikan ulang secara otomatis** aktif. Perubahan muncul dalam beberapa menit (jeda dari Google).
- Gambar pengumuman: tambahkan kolom berjudul `Gambar` di tab ANNOUNCEMENTS, isi dengan link gambar (lihat **Foto** di bawah).
- Kolom `ID` diisi manual (mis. `M-031`). `Member ID` di MEMBER_GAMES harus sama persis.
- Tulis tanggal `2026-12-31` atau `31/12/2026`, jam `19:00` (dianggap WIB).
- **Seluruh isi tab bisa dibaca siapa saja**, termasuk pengumuman inactive dan anggota yang disembunyikan.

## Alternatif: Apps Script (spreadsheet tetap privat)

1. Buat spreadsheet baru di Google Drive. Biarkan **privat** (tidak perlu dibagikan).
2. Buka **Extensions → Apps Script**, hapus isinya, tempel isi [`apps-script/Code.gs`](apps-script/Code.gs), lalu simpan.
3. Di Project Settings, pastikan time zone benar (mis. Asia/Jakarta). Samakan juga di spreadsheet: **File → Settings**.
4. Pilih fungsi `setup` → **Run** → izinkan akses. Sheet `MEMBERS`, `MEMBER_GAMES`, `ANNOUNCEMENTS` dibuat, dan 30 member lama dipindahkan.
5. **Deploy → New deployment → Web app**. *Execute as*: **Me**. *Who has access*: **Anyone**.
6. Salin URL yang berakhiran `/exec` ke `sheetsApiUrl` di `src/data/site.ts` (atau env var `VITE_SHEETS_API_URL` saat build).
7. `npm run build`, lalu upload isi `dist/`.

Setelah itu perubahan di spreadsheet muncul di website tanpa build ulang. Kalau **kode** `Code.gs` diubah: **Deploy → Manage deployments → Edit → New version** (URL tetap).

Selama `sheetsApiUrl` kosong, website masih memakai daftar lama di `src/data/members.ts`. Setelah diisi, file itu tidak dipakai lagi.

## Mengelola data

Baris pertama tiap sheet adalah header: jangan diganti namanya (urutan kolom boleh). Kolom `ID` terisi otomatis saat Anda mengetik baris baru.

| Sheet | Kolom | Catatan |
| --- | --- | --- |
| `MEMBERS` | ID, Nama anggota, Role / Jabatan, Foto profil, Status anggota, Deskripsi singkat, Tanggal bergabung, Urutan tampilan | Role bebas. Urutan angka kecil tampil dulu, juga menentukan urutan grup role. Status `Sembunyikan` menyembunyikan anggota. |
| `MEMBER_GAMES` | ID, Member ID, Nama game, Role dalam game, Nickname / IGN, Deskripsi atau keterangan tambahan | Satu baris per game. `Member ID` dipilih dari dropdown (ID di sheet MEMBERS). |
| `ANNOUNCEMENTS` | ID, Judul pengumuman, Isi pengumuman, Kategori, Tanggal dibuat, Status, Prioritas, Tanggal mulai tampil, Tanggal berakhir | Hanya `active` yang tampil. Prioritas: angka lebih besar tampil dulu. Tanggal kosong = tanpa batas; tanggal berakhir tanpa jam berlaku sampai akhir hari. |

- **Foto:** URL `https://`, file di `public/members/` (mis. `/members/rafi.jpg`, perlu build ulang), atau link Google Drive yang dibagikan "Anyone with the link".
- **Privasi:** semua yang ditampilkan website bisa dibaca siapa saja. Jangan menulis data pribadi (nomor HP, alamat) di kolom-kolom ini.
- **Pembaruan:** server menyimpan cache 60 detik (langsung dibuang saat sel diedit; hapus baris menunggu ≤ 60 detik, atau menu **JAYA → Segarkan data website**). Halaman yang sedang terbuka memuat ulang tiap 5 menit, saat tab dibuka lagi, atau lewat tombol "Muat ulang data".
- **Pengumuman** yang sudah ditutup tidak muncul lagi selama tab itu terbuka (per ID).

## Koordinator, divisi, dan Digital Nametag

**Tab `DIVISIONS`** (nama tab harus persis; ikut dipublikasikan):

| Division ID | Division Name | Division Description | Division Logo | Status | Display Order |
| --- | --- | --- | --- | --- | --- |

- `Division ID` diisi unik (mis. `D-01`). `Status`: `Aktif` / `Tidak Aktif` (nonaktif disembunyikan). `Display Order`: angka kecil tampil dulu.
- `Division Logo`: URL `https://`, link Google Drive publik, atau file di `public/`.

**Tab `MEMBERS`**: tambahkan kolom `Division ID` dan `Division Name` di ujung kanan.
Untuk Koordinator, isi `Role / Jabatan` dengan `Koordinator` lalu `Division ID` (atau cukup `Division Name` yang sama persis dengan nama di `DIVISIONS`).
**Dua jabatan:** buat baris kedua di `MEMBERS` dengan `ID` dan nama yang sama, isi `Role / Jabatan` kedua (dan `Division ID` kalau Koordinator).
Orangnya dihitung satu, tampil di kedua kelompok. Baris yang lebih atas jadi jabatan utama.

Kolom `Role` terpisah tidak perlu: `Role / Jabatan` sudah berfungsi sebagai Role. Peran lain mengabaikan kolom divisi.

**Nametag**: klik anggota → **Lihat Nametag**. Unduhan PNG 1276 × 2022 px; PDF 2 halaman ukuran 54 × 85,6 mm (cetak skala 100%).
Member ID di kartu diturunkan dari kolom `ID` (`M-001` → `JE-0001`), jadi **jangan ubah atau pakai ulang ID** setelah kartu dicetak.
Kartu depan/belakang digambar di `src/nametag/draw.ts`.

**QR Code** berisi `<alamat website>#/member/<ID>`. Isi `publicUrl` di `src/data/site.ts` dengan alamat website yang sudah online.
Kalau kosong, dipakai alamat halaman yang sedang dibuka; di `localhost` QR sengaja tidak ditampilkan.

## Link sosmed & kata berjalan (tab `SETTINGS`)

Dua kolom: `Pengaturan` dan `Isi`.

| Pengaturan | Isi |
| --- | --- |
| Discord | https://discord.gg/… |
| TikTok | https://www.tiktok.com/@… |
| Instagram | https://www.instagram.com/… |
| Kata berjalan | Mabar |
| Kata berjalan | Main bareng |

Satu baris `Kata berjalan` untuk satu kata, urut dari atas. `Isi` yang dikosongkan menyembunyikan link itu.
Kalau tab atau barisnya tidak ada, dipakai nilai di `src/data/site.ts`.

### Social links

```ts
socials: {
  discord: 'https://discord.gg/your-invite',
  tiktok: '',
  instagram: '',
},
```

Leave a URL as `''` and that link is hidden everywhere: header, hero, socials section, footer.
Once you fill one in (it must start with `https://`), it appears automatically.
The Discord URL also turns on the header button and the "Join Discord" button in the hero.

### Logo

Save the official logo as `public/logo.png`. It's shown in the header and hero at its original proportions, never stretched or cropped. If the file is missing, the logo is simply left out.
Keep the file reasonably small (under ~300 KB) so the page loads fast.
