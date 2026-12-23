// ── Backup: lengkap atau batal ─────────────────────────────────────
// Dulu tabel yang gagal dimuat dianggap kosong, sehingga file backup tetap jadi tanpa
// isi tabel itu. Di sini setiap tabel harus terbaca penuh sesuai jumlah baris di server.
// Kalau tidak, backup dibatalkan.
// Hanya membaca, tidak pernah menulis.
// ──────────────────────────────────────────────────────────────

const UKURAN_HALAMAN = 1000;
const MAKS_COBA = 3;

// Tabel tanpa kolom id: kolom kuncinya (urutan pasti antar halaman).
const KUNCI = { broadcast_dismissals: ['broadcast_id', 'user_key'] };

// nama di file → tabel. Kata Saya sengaja tidak ikut: pesan pribadi, dan server hanya
// memperlihatkannya kepada yang berhak sehingga salinannya tidak pernah lengkap.
const TABEL = {
  wargaList: ['warga', 'Warga'],
  settings: ['settings', 'Pengaturan'],
  loans: ['loans', 'Pinjaman'],
  payments: ['payments', 'Angsuran'],
  withdrawals: ['withdrawals', 'Penarikan'],
  arisans: ['arisan', 'Arisan'],
  kataWarga: ['kata_warga', 'Kata Warga'],
  nomorPenting: ['nomor_penting', 'Nomor penting'],
  broadcasts: ['broadcasts', 'Siaran'],
  broadcastDismissals: ['broadcast_dismissals', 'Status siaran'],
  pollingList: ['polling', 'Polling'],
  familyGroups: ['family_groups', 'Keluarga'],
  adminNotifs: ['admin_notifs', 'Notifikasi'],
  transferReports: ['transfer_reports', 'Laporan transfer'],
  dawisCollections: ['dawis_collections', 'Setoran koordinator'],
  inventaris: ['inventaris', 'Inventaris'],
  barangWarga: ['barang_warga', 'Barang warga'],
  galleryAlbums: ['gallery_albums', 'Album'],
  archives: ['community_archives', 'Arsip'],
  loanUnlocks: ['loan_unlocks', 'Buka kunci pinjaman'],
};

export const TIDAK_TERMASUK = ['Pesan pribadi Kata Saya'];

async function bacaHalaman(query) {
  const { data, count, error } = await query;
  if (error) throw error;
  if (typeof count !== 'number' || !Array.isArray(data)) throw new Error('Jumlah baris tidak diketahui.');
  if (!data.length && count > 0) throw new Error('Jumlah baris tidak cocok dengan server.');
  return { data, count };
}

// Tabel ber-id: halaman berikutnya dimulai SETELAH id terakhir, bukan dari nomor urut.
// Baris yang ditambah atau dihapus di tengah jalan tidak menggeser baris lain.
async function bacaPerId(supabase, table, tenantId) {
  const rows = [];
  while (true) {
    let query = supabase.from(table).select('*', { count: 'exact' }).eq('tenant_id', tenantId);
    if (rows.length) query = query.gt('id', rows[rows.length - 1].id);
    // count = sisa baris setelah id terakhir
    const { data, count } = await bacaHalaman(query.order('id', { ascending: true }).limit(UKURAN_HALAMAN));
    rows.push(...data);
    if (data.length >= count) return rows;
  }
}

// Tabel tanpa id: per nomor urut. Null bila jumlahnya berubah di tengah pembacaan.
async function bacaPerUrutan(supabase, table, tenantId, kunci) {
  const rows = [];
  let total = null;
  while (true) {
    let query = supabase.from(table).select('*', { count: 'exact' }).eq('tenant_id', tenantId);
    kunci.forEach(kolom => { query = query.order(kolom, { ascending: true }); });
    const { data, count } = await bacaHalaman(query.range(rows.length, rows.length + UKURAN_HALAMAN - 1));
    if (total !== null && count !== total) return null;
    total = count;
    rows.push(...data);
    if (rows.length >= total) return rows;
  }
}

// Semua baris satu tabel, tanpa dobel dan tanpa terlewat.
export async function ambilSemuaBaris(supabase, table, tenantId) {
  if (!KUNCI[table]) return bacaPerId(supabase, table, tenantId);
  for (let coba = 0; coba < MAKS_COBA; coba++) {
    const rows = await bacaPerUrutan(supabase, table, tenantId, KUNCI[table]);
    if (rows) return rows;
  }
  throw new Error('Jumlah baris tidak cocok dengan server.');
}

// Seluruh data komunitas. Melempar error berisi nama data yang gagal.
export async function ambilDataBackup({ supabase, bacaKeuangan, petakan = {} }, tenantId) {
  const nama = Object.keys(TABEL);
  const [keuangan, ...hasil] = await Promise.allSettled([
    bacaKeuangan(tenantId),
    ...nama.map(key => ambilSemuaBaris(supabase, TABEL[key][0], tenantId)),
  ]);

  const gagal = [];
  const data = {};
  if (keuangan.status === 'fulfilled' && Array.isArray(keuangan.value?.funds) && Array.isArray(keuangan.value?.txns)) {
    data.funds = keuangan.value.funds;
    data.txns = keuangan.value.txns;
  } else {
    gagal.push('Dana dan transaksi');
  }
  hasil.forEach((item, i) => {
    const key = nama[i];
    if (item.status === 'rejected') gagal.push(TABEL[key][1]);
    else if (key === 'settings') data.settings = item.value[0] || null;
    else data[key] = petakan[key] ? item.value.map(petakan[key]) : item.value;
  });
  if (gagal.length) {
    throw new Error(`Backup dibatalkan karena data belum lengkap: ${gagal.join(', ')}. Periksa koneksi, lalu coba lagi.`);
  }

  // File backup tidak boleh berisi password warga.
  data.wargaList = data.wargaList.map(({ password: _password, pin: _pin, ...rest }) => {
    void _password; void _pin;
    return rest;
  });
  return data;
}

export const hitungBaris = data => Object.fromEntries(
  Object.entries(data).filter(([, isi]) => Array.isArray(isi)).map(([key, isi]) => [key, isi.length]),
);
