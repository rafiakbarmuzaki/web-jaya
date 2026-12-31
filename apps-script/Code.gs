/**
 * JAYA E-SPORT — penghubung Google Spreadsheet ↔ website.
 *
 * Pasang di spreadsheet: Extensions → Apps Script → tempel file ini → jalankan `setup` sekali
 * → Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 *
 * Web app ini HANYA MEMBACA (tidak ada doPost), dan hanya mengirim kolom yang ditampilkan website.
 * Spreadsheet-nya sendiri tetap privat. Pengumuman inactive / belum mulai / sudah berakhir
 * tidak pernah dikirim ke browser.
 */

var SHEETS = {
  MEMBERS: ['ID', 'Nama anggota', 'Role / Jabatan', 'Foto profil', 'Status anggota', 'Deskripsi singkat', 'Tanggal bergabung', 'Urutan tampilan', 'Role', 'Division ID', 'Division Name'],
  SETTINGS: ['Pengaturan', 'Isi'],
  DIVISIONS: ['Division ID', 'Division Name', 'Division Description', 'Division Logo', 'Status', 'Display Order'],
  MEMBER_GAMES: ['ID', 'Member ID', 'Nama game', 'Role dalam game', 'Nickname / IGN', 'Deskripsi atau keterangan tambahan'],
  ANNOUNCEMENTS: ['ID', 'Judul pengumuman', 'Isi pengumuman', 'Kategori', 'Tanggal dibuat', 'Status', 'Prioritas', 'Tanggal mulai tampil', 'Tanggal berakhir', 'Gambar'],
};

// Boleh tidak ada (spreadsheet lama).
// "Role" boleh dipakai sebagai pengganti "Role / Jabatan" (kalau terisi, ia yang dipakai).
var OPTIONAL_COLUMNS = ['Gambar', 'Role', 'Division ID', 'Division Name'];

// Pilihan di kolom "Nama game". Game lain tetap boleh diketik manual.
var GAME_OPTIONS = ['Mobile Legends', 'Valorant', 'PUBG Mobile', 'Free Fire', 'Honor of Kings', 'eFootball', 'EA Sports FC Mobile', 'Roblox', 'Minecraft', 'Genshin Impact', 'Call of Duty Mobile', 'Counter-Strike 2', 'Dota 2'];

var ID_PREFIX = { MEMBERS: 'M', MEMBER_GAMES: 'G', ANNOUNCEMENTS: 'A', DIVISIONS: 'D' };
var ROLE_OPTIONS = ['CEO', 'Admin', 'Komisaris', 'Koordinator', 'Member'];
var CACHE_KEY = 'jaya-site-data';
var CACHE_SECONDS = 60;

// Anggota yang sudah ada di website, dipindahkan ke sheet MEMBERS saat `setup` (hanya jika sheet masih kosong).
var EXISTING_MEMBERS = {
  CEO: ['Bagas', 'Jovan', 'Rafi'],
  Admin: ['Rafli', 'Fabian', 'Theresia', 'Linggar'],
  Komisaris: ['Rama'],
  Member: ['Rangga', 'Raihan', 'Fathir', 'Haryo', 'Rafi', 'Akbarudin', 'Fathan', 'Rendi', 'Elisabeth', 'Azka', 'Tristan', 'Gibran', 'Razan', 'Arya', 'Adjil', 'Wisnu', 'Bimo', 'Rayhan', 'Gregory', 'Fawwaz', 'Farel', 'Sabila'],
};

/* ── Website API ─────────────────────────────────────────── */

function doGet() {
  var body;
  try {
    var cache = CacheService.getScriptCache();
    body = cache.get(CACHE_KEY);
    if (!body) {
      body = JSON.stringify(buildData_(new Date()));
      // Cache menolak nilai di atas 100 KB; kalau terlalu besar, baca langsung saja tiap kali.
      try { cache.put(CACHE_KEY, body, CACHE_SECONDS); } catch (ignored) {}
    }
  } catch (err) {
    console.error(err);
    body = JSON.stringify({ ok: false, error: 'Data spreadsheet tidak bisa dibaca. Jalankan fungsi setup dan cek nama sheet.' });
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function buildData_(now) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var zone = ss.getSpreadsheetTimeZone();

  var gamesByMember = {};
  readSheet_(ss, 'MEMBER_GAMES').forEach(function (r, i) {
    var memberId = text_(r['Member ID']);
    var name = text_(r['Nama game']);
    if (!memberId || !name) return;
    (gamesByMember[memberId] = gamesByMember[memberId] || []).push({
      id: text_(r['ID']) || 'row-' + i,
      name: name,
      role: text_(r['Role dalam game']),
      ign: text_(r['Nickname / IGN']),
      note: text_(r['Deskripsi atau keterangan tambahan']),
    });
  });

  var members = readSheet_(ss, 'MEMBERS')
    .map(function (r, i) {
      var id = text_(r['ID']) || 'row-' + i;
      var order = parseFloat(r['Urutan tampilan']);
      return {
        id: id,
        name: text_(r['Nama anggota']),
        role: text_(r['Role']) || text_(r['Role / Jabatan']),
        divisionId: text_(r['Division ID']),
        divisionName: text_(r['Division Name']),
        photo: text_(r['Foto profil']),
        status: text_(r['Status anggota']),
        description: text_(r['Deskripsi singkat']),
        joinedAt: day_(r['Tanggal bergabung'], zone),
        order: isNaN(order) ? null : order,
        games: gamesByMember[id] || [],
      };
    })
    // Baris tanpa nama dilewati; status "Sembunyikan" menyembunyikan anggota tanpa menghapus barisnya.
    .filter(function (m) { return m.name && !/^(sembunyikan|hidden)$/i.test(m.status); });

  // Sheet DIVISIONS boleh belum ada (spreadsheet lama).
  var divisions = (ss.getSheetByName('DIVISIONS') ? readSheet_(ss, 'DIVISIONS') : [])
    .filter(function (r) { return text_(r['Division Name']); })
    .map(function (r) {
      var order = parseFloat(r['Display Order']);
      return {
        id: text_(r['Division ID']) || text_(r['Division Name']),
        name: text_(r['Division Name']),
        description: text_(r['Division Description']),
        logo: text_(r['Division Logo']),
        status: text_(r['Status']),
        order: isNaN(order) ? null : order,
      };
    });

  // Sheet SETTINGS boleh belum ada.
  var settings = (ss.getSheetByName('SETTINGS') ? readSheet_(ss, 'SETTINGS') : [])
    .filter(function (r) { return text_(r['Pengaturan']); })
    .map(function (r) { return { key: text_(r['Pengaturan']), value: text_(r['Isi']) }; });

  var announcements = readSheet_(ss, 'ANNOUNCEMENTS')
    .map(function (r, i) {
      return {
        id: text_(r['ID']) || 'row-' + i,
        title: text_(r['Judul pengumuman']),
        body: text_(r['Isi pengumuman']),
        image: text_(r['Gambar']),
        category: text_(r['Kategori']),
        status: text_(r['Status']).toLowerCase(),
        priority: priority_(r['Prioritas']),
        createdAt: day_(r['Tanggal dibuat'], zone),
        startAt: moment_(r['Tanggal mulai tampil'], zone, false),
        endAt: moment_(r['Tanggal berakhir'], zone, true),
      };
    })
    .filter(function (a) {
      if (!a.title || (a.status !== 'active' && a.status !== 'aktif')) return false;
      // Tanggal yang diisi tapi tidak terbaca → jangan ditampilkan (lebih aman daripada tampil selamanya).
      if (a.startAt === false || a.endAt === false) return false;
      if (a.startAt && now.getTime() < Date.parse(a.startAt)) return false;
      if (a.endAt && now.getTime() > Date.parse(a.endAt)) return false;
      return true;
    })
    .map(function (a) {
      delete a.status;
      return a;
    });

  return { ok: true, generatedAt: now.toISOString(), members: members, divisions: divisions, settings: settings, announcements: announcements };
}

/** Baris sheet sebagai objek berdasarkan nama header, jadi urutan kolom boleh diubah. */
function readSheet_(ss, name) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('Sheet tidak ditemukan: ' + name);
  var values = sheet.getDataRange().getValues();
  var headers = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var columns = SHEETS[name].map(function (h) {
    var at = headers.indexOf(h.toLowerCase());
    if (at < 0 && OPTIONAL_COLUMNS.indexOf(h) < 0) throw new Error('Kolom "' + h + '" tidak ada di sheet ' + name);
    return at;
  });
  return values.slice(1).map(function (row) {
    var out = {};
    SHEETS[name].forEach(function (h, i) { out[h] = row[columns[i]]; });
    return out;
  });
}

function text_(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function isDate_(value) {
  return Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime());
}

/** Tanggal → "yyyy-MM-dd". Teks bebas dibiarkan apa adanya. */
function day_(value, zone) {
  return isDate_(value) ? Utilities.formatDate(value, zone, 'yyyy-MM-dd') : text_(value);
}

/**
 * Batas tayang → ISO. Kosong → '' (tanpa batas); tidak terbaca → false.
 * Tanggal tanpa jam: mulai dihitung 00:00, berakhir dihitung sampai 23:59 hari itu.
 */
function moment_(value, zone, isEnd) {
  if (text_(value) === '') return '';
  if (!isDate_(value)) return false;
  var date = value;
  if (isEnd && Utilities.formatDate(value, zone, 'HH:mm:ss') === '00:00:00') date = new Date(value.getTime() + 86400000 - 1);
  return date.toISOString();
}

/** Angka (makin besar makin penting) atau kata Tinggi / Sedang / Rendah. */
function priority_(value) {
  var words = { tinggi: 3, high: 3, sedang: 2, medium: 2, rendah: 1, low: 1 };
  var key = text_(value).toLowerCase();
  if (words[key]) return words[key];
  var n = parseFloat(key);
  return isNaN(n) ? 0 : n;
}

/* ── Spreadsheet: setup, menu, dan otomatisasi ───────────── */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('JAYA')
    .addItem('Segarkan data website', 'clearCache')
    .addItem('Siapkan / periksa sheet', 'setup')
    .addToUi();
}

/** Setiap sel diedit: isi ID baris baru secara otomatis dan buang cache. */
function onEdit(e) {
  if (e && e.range) fillIds_(e.range.getSheet(), e.range.getRow(), e.range.getNumRows());
  clearCache();
}

function clearCache() {
  CacheService.getScriptCache().remove(CACHE_KEY);
}

function fillIds_(sheet, firstRow, rows) {
  var name = sheet.getName();
  if (!SHEETS[name]) return;
  var width = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(function (h) { return String(h).trim(); });
  var idCol = headers.indexOf(name === 'DIVISIONS' ? 'Division ID' : 'ID');
  if (idCol < 0) return;
  for (var row = Math.max(2, firstRow); row < firstRow + rows; row++) {
    var values = sheet.getRange(row, 1, 1, width).getValues()[0];
    var hasContent = values.some(function (v, i) { return i !== idCol && text_(v) !== ''; });
    if (!hasContent || text_(values[idCol]) !== '') continue;
    sheet.getRange(row, idCol + 1).setValue(ID_PREFIX[name] + '-' + Utilities.getUuid().slice(0, 8).toUpperCase());
  }
}

/** Membuat sheet, header, dan pilihan dropdown. Aman dijalankan ulang: data yang ada tidak ditimpa. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEETS).forEach(function (name) {
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]).setFontWeight('bold').setBackground('#101a3a').setFontColor('#8fdfff');
      sheet.setFrozenRows(1);
      sheet.setColumnWidths(1, SHEETS[name].length, 160);
    }
  });

  var notices = ss.getSheetByName('ANNOUNCEMENTS');
  var titles = notices.getRange(1, 1, 1, notices.getLastColumn()).getValues()[0];
  if (titles.indexOf('Gambar') < 0) notices.getRange(1, titles.length + 1).setValue('Gambar').setFontWeight('bold');

  var members = ss.getSheetByName('MEMBERS');
  if (members.getLastRow() === 1) {
    var rows = [];
    Object.keys(EXISTING_MEMBERS).forEach(function (role) {
      EXISTING_MEMBERS[role].forEach(function (name) {
        var n = rows.length + 1;
        rows.push(['M-' + ('00' + n).slice(-3), name, role, '', 'Aktif', '', '', n]);
      });
    });
    members.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }

  setupDivisions_(ss, members);

  dropdown_(members, 5, ['Aktif', 'Tidak Aktif', 'Cuti', 'Sembunyikan']);
  dropdown_(ss.getSheetByName('ANNOUNCEMENTS'), 6, ['active', 'inactive']);
  ss.getSheetByName('MEMBER_GAMES').getRange('B2:B').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(members.getRange('A2:A'), true).setAllowInvalid(false).build()
  );
  var games = ss.getSheetByName('MEMBER_GAMES');
  games.getRange('C2:C').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(GAME_OPTIONS, true).setAllowInvalid(true).build()
  );
  // Kolom bantu: menampilkan nama pemilik Member ID. Tidak dibaca website.
  if (games.getRange('G1').getValue() === '') {
    games.getRange('G1').setValue('Nama anggota (otomatis)').setFontWeight('bold');
    games.getRange('G2').setFormula('=ARRAYFORMULA(IF(B2:B="","",IFERROR(VLOOKUP(B2:B,MEMBERS!A:B,2,FALSE),"ID tidak ditemukan")))');
    games.setColumnWidth(7, 220);
  }
  members.getRange('G2:G').setNumberFormat('yyyy-mm-dd');
  ss.getSheetByName('ANNOUNCEMENTS').getRange('E2:E').setNumberFormat('yyyy-mm-dd');
  ss.getSheetByName('ANNOUNCEMENTS').getRange('H2:I').setNumberFormat('yyyy-mm-dd hh:mm');
  clearCache();
}

/** Menambah kolom divisi di MEMBERS (tanpa menyentuh data lama) dan dropdown-nya. */
function setupDivisions_(ss, members) {
  function headers() {
    return members.getRange(1, 1, 1, members.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
  }
  var added = ['Division ID', 'Division Name'].filter(function (title) {
    if (headers().indexOf(title) >= 0) return false;
    members.getRange(1, members.getLastColumn() + 1).setValue(title).setFontWeight('bold');
    return true;
  });
  var titles = headers();
  var idCol = titles.indexOf('Division ID') + 1;
  var nameCol = titles.indexOf('Division Name') + 1;
  var divisions = ss.getSheetByName('DIVISIONS');
  var rows = members.getMaxRows() - 1;

  members.getRange(2, idCol, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInRange(divisions.getRange('A2:A'), true).setAllowInvalid(false).build()
  );
  // Nama divisi terisi otomatis dari Division ID. Hanya dipasang saat kolomnya baru dibuat.
  if (added.indexOf('Division Name') >= 0) {
    var letter = members.getRange(1, idCol).getA1Notation().replace(/\d+/g, '');
    var ids = letter + '2:' + letter;
    members.getRange(2, nameCol).setFormula('=ARRAYFORMULA(IF(' + ids + '="","",IFERROR(VLOOKUP(' + ids + ',DIVISIONS!A:B,2,FALSE),"")))');
  }

  var roleCol = titles.indexOf('Role') >= 0 ? titles.indexOf('Role') + 1 : titles.indexOf('Role / Jabatan') + 1;
  members.getRange(2, roleCol, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(ROLE_OPTIONS, true).setAllowInvalid(true).build()
  );
  divisions.getRange('E2:E').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Aktif', 'Tidak Aktif'], true).build()
  );
}

function dropdown_(sheet, column, options) {
  sheet.getRange(2, column, sheet.getMaxRows() - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(options, true).build()
  );
}
