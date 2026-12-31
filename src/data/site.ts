// ─────────────────────────────────────────────────────────────
//  Konten situs JAYA E-SPORT — edit teks & link di file ini.
// ─────────────────────────────────────────────────────────────

export const site = {
  name: 'JAYA E-SPORT',

  // File logo di folder public/. logo.webp = versi ringan dari logo.png (asli).
  // Ganti logo: timpa file ini, atau ubah path-nya (mis. '/logo.png').
  logo: '/logo.webp',

  // Sumber data member & pengumuman: link "Publikasikan di web" (.../pubhtml)
  // atau URL Web App Google Apps Script (.../exec).
  // Kosong '' = belum tersambung: daftar member diambil dari src/data/members.ts.
  // URL ini bukan rahasia; jangan pernah menaruh password atau private key di sini.
  sheetsApiUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vR7Ofcxw2l67iscP0fc5IXEzESh17pCWJXTnoNmuuKTvFcgk9e9feotEh_eVbELjgLANVZqbZJ3qFPu/pubhtml',

  // Alamat website yang sudah online, mis. 'https://jaya-esport.vercel.app/'. Dipakai QR Code nametag.
  // Kosong = dipakai alamat halaman yang sedang dibuka, asalkan alamat publik (bukan localhost).
  publicUrl: '',

  // Label kecil di atas judul utama.
  label: 'Gaming Circle',

  // Teks pendek di bawah judul utama.
  heroText: 'Circle mabar, teman ngobrol, satu tempat buat main bareng.',

  // Kata-kata di pita berjalan di bawah hero.
  ticker: ['JAYA E-SPORT', 'Mabar', 'Ngobrol', 'Main bareng', 'Gaming Circle', 'Fathan Anjing'],

  // Paragraf bagian "About". Kalimat pertama otomatis ditebalkan.
  // Pisahkan paragraf dengan baris kosong (\n\n).
  about:
    'JAYA E-SPORT adalah circle gaming tempat kami main bareng, ngobrol, dan seru-seruan. ' +
    'Halaman ini jadi tempat buat kenalan sama anggota dan menemukan akun resmi kami.',

  // Isi URL lengkap (diawali https://). Biarkan kosong '' kalau belum ada —
  // link yang kosong otomatis disembunyikan.
  socials: {
    discord: 'https://discord.gg/QZuBFW5q3',
    tiktok: 'https://www.tiktok.com/@jaya.esport72?lang=id-ID',
    instagram: 'https://www.instagram.com/jayaesport___/',
  },
};
